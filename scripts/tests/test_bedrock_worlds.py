from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
import importlib.util
import json
from pathlib import Path
import signal
import subprocess
import sys
import tarfile
import tempfile
import threading
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "ansible/playbooks/bedrock/files/bedrock_worlds.py"
SPEC = importlib.util.spec_from_file_location("bedrock_worlds", SCRIPT)
bw = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(bw)

NOW = datetime(2026, 12, 23, 6, 30, tzinfo=timezone.utc)
STAMP = "20261223T063000Z"

# Log format of server 1.26.71.1.
READY = (
    "[2026-12-23 17:48:00:316 INFO] Data saved. Files are now ready to be copied.\r\n"
    "Bedrock level/db/MANIFEST-000002:50, Bedrock level/db/CURRENT:16, "
    "Bedrock level/level.dat:3048\r\n"
)


def ready(files):
    listing = ", ".join(f"{name}:{size}" for name, size in files)
    return f"[INFO] Data saved. Files are now ready to be copied.\r\n{listing}\r\n"


class FakeDocker:
    """Records Docker calls; console commands are recorded as (container, command)."""

    def __init__(self, logs, health="healthy"):
        self.logs = logs
        self.health = health
        self.calls = []
        self.console = []

    def __call__(self, *args):
        self.calls.append(args)
        if args[0] == "exec":
            self.console.append((args[1], " ".join(args[3:])))
        if args[0] == "logs":
            return self.logs[args[-1]]
        if args[0] == "inspect":
            return self.health + "\n"
        return ""

    def lifecycle(self):
        return [call[0] for call in self.calls if call[0] in ("stop", "start", "restart")]


class ParsingTest(unittest.TestCase):
    def test_parse_save_query_handles_spaces(self):
        self.assertEqual(bw.parse_save_query(READY), [
            ("Bedrock level/db/MANIFEST-000002", 50),
            ("Bedrock level/db/CURRENT", 16),
            ("Bedrock level/level.dat", 3048),
        ])

    def test_parse_save_query_not_ready(self):
        self.assertIsNone(bw.parse_save_query("[... INFO] Saving...\r\n"))

    def test_parse_save_query_waits_for_the_whole_list(self):
        self.assertIsNone(bw.parse_save_query(READY[:-10]))

    def test_expired_daily_after_14_days_and_snapshots_beyond_10(self):
        daily = ["20261208T063000Z-daily.tar.gz", "20261210T063000Z-daily.tar.gz"]
        snaps = [f"202601{d:02d}T000000Z-pre-build.tar.gz" for d in range(1, 13)]
        self.assertEqual(sorted(bw.expired(daily + snaps, NOW)),
                         sorted(["20261208T063000Z-daily.tar.gz", snaps[0], snaps[1]]))

    def test_expired_ignores_other_files(self):
        self.assertEqual(bw.expired(["notes.txt", "20200101T000000Z-daily.tar.gz.partial"], NOW), [])


class PlayersTest(unittest.TestCase):
    def ask(self, body):
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200 if self.path == "/v1/join" else 404)
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args):
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return bw.players(server.server_port)

    def test_players_reads_count(self):
        self.assertEqual(self.ask(b'{"players":2}'), 2)

    def test_players_invalid_answer_is_unknown(self):
        for body in (b"oops", b"[]", b"{}", b'{"players":"0"}'):
            with self.subTest(body=body):
                self.assertIsNone(self.ask(body))

    def test_players_no_server_is_unknown(self):
        with HTTPServer(("127.0.0.1", 0), BaseHTTPRequestHandler) as server:
            port = server.server_port
        self.assertIsNone(bw.players(port))


class WorldCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.backups = self.tmp / "backups"
        self.sleep = mock.Mock()
        self.patch(bw, "BACKUPS", self.backups)
        self.patch(bw, "LOCK", self.tmp / "lock")
        self.patch(bw, "log", mock.Mock())
        self.patch(bw.time, "sleep", self.sleep)

    def patch(self, target, name, value):
        patcher = mock.patch.object(target, name, value)
        patcher.start()
        self.addCleanup(patcher.stop)

    def make_world(self, container="bedrock", level="Bedrock level", port=19132):
        data = self.tmp / container
        folder = data / "worlds" / level
        (folder / "db").mkdir(parents=True)
        (folder / "level.dat").write_bytes(b"level")
        (folder / "db/CURRENT").write_bytes(b"MANIFEST-1")
        (folder / "world_behavior_packs.json").write_text("[]")
        return bw.World(container, data, level, port)

    def files(self, world):
        return [(f"{world.level}/level.dat", 5), (f"{world.level}/db/CURRENT", 10)]

    def use_docker(self, logs, **kwargs):
        docker = FakeDocker(logs, **kwargs)
        self.patch(bw, "docker", docker)
        return docker

    def archives(self):
        return sorted(p.name for p in self.backups.rglob("*.tar.gz"))


class BackupTest(WorldCase):
    def test_backup_truncates_to_reported_length(self):
        world = self.make_world()
        (self.tmp / "bedrock/worlds/Bedrock level/db/CURRENT").write_bytes(b"MANIFEST-1-and-newer")
        self.use_docker({"bedrock": ready(self.files(world))})
        archive = bw.backup(world, "daily", NOW)
        self.assertEqual(archive, self.backups / "bedrock" / f"{STAMP}-daily.tar.gz")
        with tarfile.open(archive) as tar:
            self.assertEqual(tar.extractfile("Bedrock level/db/CURRENT").read(), b"MANIFEST-1")

    def test_backup_includes_pack_lists(self):
        world = self.make_world()
        self.use_docker({"bedrock": ready(self.files(world))})
        with tarfile.open(bw.backup(world, "daily", NOW)) as tar:
            self.assertIn("Bedrock level/world_behavior_packs.json", tar.getnames())

    def test_backup_rejects_paths_outside_level(self):
        world = self.make_world()
        (self.tmp / "bedrock/worlds/x").write_text("x")
        for path in ("../x", "Bedrock level/../x", "x", "/etc/hostname"):
            with self.subTest(path=path):
                docker = self.use_docker({"bedrock": ready([(path, 1)])})
                with self.assertRaisesRegex(bw.WorldError, "outside"):
                    bw.backup(world, "daily", NOW)
                self.assertEqual(docker.console[-1], ("bedrock", "save resume"))

    def test_backup_failure_resumes_and_leaves_no_archive(self):
        world = self.make_world()
        docker = self.use_docker({"bedrock": ready([("Bedrock level/missing", 1)])})
        with self.assertRaises(FileNotFoundError):
            bw.backup(world, "daily", NOW)
        self.assertEqual(docker.console[-1], ("bedrock", "save resume"))
        self.assertEqual(self.archives(), [])

    def test_backup_file_shorter_than_reported_fails(self):
        world = self.make_world()
        self.use_docker({"bedrock": ready([("Bedrock level/level.dat", 6)])})
        with self.assertRaisesRegex(bw.WorldError, "shorter"):
            bw.backup(world, "daily", NOW)
        self.assertEqual(self.archives(), [])

    def test_backup_times_out(self):
        world = self.make_world()
        docker = self.use_docker({"bedrock": "[INFO] Saving...\r\n"})
        with self.assertRaisesRegex(bw.WorldError, "not ready"):
            bw.backup(world, "daily", NOW)
        self.assertEqual(docker.console[-1], ("bedrock", "save resume"))

    def test_backup_rejects_bad_label(self):
        world = self.make_world()
        docker = self.use_docker({})
        with self.assertRaisesRegex(bw.WorldError, "label"):
            bw.backup(world, "../x", NOW)
        self.assertEqual(docker.calls, [])

    def test_backup_prunes_only_after_success(self):
        world = self.make_world()
        old = self.backups / "bedrock/20260101T000000Z-daily.tar.gz"
        old.parent.mkdir(parents=True)
        old.touch()
        self.use_docker({"bedrock": "[INFO] Saving...\r\n"})
        with self.assertRaises(bw.WorldError):
            bw.backup(world, "daily", NOW)
        self.assertTrue(old.exists())
        self.use_docker({"bedrock": ready(self.files(world))})
        bw.backup(world, "daily", NOW)
        self.assertEqual(self.archives(), [f"{STAMP}-daily.tar.gz"])

    def test_backup_all_continues_after_one_failure(self):
        first = self.make_world()
        second = self.make_world("bedrock-kid1", "kid1", 19133)
        self.use_docker({"bedrock": "", "bedrock-kid1": ready(self.files(second))})
        self.assertEqual(bw.backup_all([first, second], "daily", NOW), 1)
        self.assertEqual([p.parent.name for p in self.backups.rglob("*.tar.gz")], ["bedrock-kid1"])


class RestoreTest(WorldCase):
    def archive(self, world):
        self.use_docker({world.container: ready(self.files(world))})
        return bw.backup(world, "test", NOW)

    def test_restore_wrong_level_refused_before_stop(self):
        archive = self.archive(self.make_world("bedrock-kid2", "kid2", 19134))
        world = self.make_world("bedrock-kid1", "kid1", 19133)
        docker = self.use_docker({})
        with self.assertRaisesRegex(bw.WorldError, "kid1"):
            bw.restore(world, archive, NOW)
        self.assertEqual(docker.calls, [])

    def test_restore_damaged_archive_refused_before_stop(self):
        world = self.make_world()
        archive = self.archive(world)
        archive.write_bytes(archive.read_bytes()[:-40])
        docker = self.use_docker({})
        with self.assertRaisesRegex(bw.WorldError, "damaged"):
            bw.restore(world, archive, NOW)
        self.assertEqual(docker.calls, [])

    def test_restore_checksum_mismatch_refused_before_stop(self):
        world = self.make_world()
        archive = self.archive(world)
        content = bytearray(archive.read_bytes())
        content[-8] ^= 1  # First byte of the gzip checksum.
        archive.write_bytes(content)
        docker = self.use_docker({})
        with self.assertRaisesRegex(bw.WorldError, "damaged"):
            bw.restore(world, archive, NOW)
        self.assertEqual(docker.calls, [])

    def test_restore_interrupted_stop_brings_the_world_back(self):
        world = self.make_world()
        archive = self.archive(world)
        calls = []

        def docker(*args):
            calls.append(args[0])
            if args[0] == "stop":
                raise KeyboardInterrupt
            return ""

        self.patch(bw, "docker", docker)
        with self.assertRaises(KeyboardInterrupt):
            bw.restore(world, archive, NOW)
        self.assertEqual(calls, ["stop", "restart"])
        self.assertEqual((world.folder / "level.dat").read_bytes(), b"level")

    def test_restore_keeps_old_world(self):
        world = self.make_world()
        archive = self.archive(world)
        folder = world.data / "worlds" / world.level
        (folder / "level.dat").write_bytes(b"newer")
        docker = self.use_docker({})
        aside = bw.restore(world, archive, NOW)
        self.assertEqual(aside, folder.with_name(f"Bedrock level.before-restore-{STAMP}"))
        self.assertEqual((aside / "level.dat").read_bytes(), b"newer")
        self.assertEqual((folder / "level.dat").read_bytes(), b"level")
        self.assertEqual(docker.lifecycle(), ["stop", "start"])
        self.assertEqual(sorted(p.name for p in folder.parent.iterdir()), [folder.name, aside.name])

    def test_restore_failed_swap_puts_old_world_back(self):
        world = self.make_world()
        archive = self.archive(world)
        docker = self.use_docker({})
        folder = world.data / "worlds" / world.level
        (folder / "level.dat").write_bytes(b"newer")
        rename = Path.rename

        def fail_for_new(path, target):
            if path.parent.name.startswith(".restore-"):
                raise OSError("no space")
            return rename(path, target)

        with mock.patch.object(Path, "rename", fail_for_new):
            with self.assertRaisesRegex(OSError, "no space"):
                bw.restore(world, archive, NOW)
        self.assertEqual((folder / "level.dat").read_bytes(), b"newer")
        self.assertEqual(docker.lifecycle(), ["stop", "start"])


class UpdateTest(WorldCase):
    def setUp(self):
        super().setUp()
        self.worlds = [self.make_world(), self.make_world("bedrock-kid1", "kid1", 19133)]

    def counts(self, *values):
        self.patch(bw, "players", mock.Mock(side_effect=values))

    def restarted(self, docker):
        return sorted(name for call in docker.calls if call[0] == "restart"
                      for name in call if name.startswith("bedrock"))

    def test_update_restarts_all_when_empty(self):
        docker = self.use_docker({})
        self.counts(0, 0)
        self.assertTrue(bw.update(self.worlds))
        self.assertEqual(self.restarted(docker), ["bedrock", "bedrock-kid1"])

    def test_update_waits_then_gives_up(self):
        docker = self.use_docker({})
        self.counts(0, 1, 0, 1, 0, 1)
        self.assertFalse(bw.update(self.worlds))
        self.assertEqual(docker.calls, [])
        self.assertEqual(self.sleep.mock_calls, [mock.call(900), mock.call(900)])

    def test_update_unknown_count_blocks_restart(self):
        docker = self.use_docker({})
        self.counts(None, 0, None, 0, None, 0)
        with self.assertRaisesRegex(bw.WorldError, "no answer from bedrock$"):
            bw.update(self.worlds)
        self.assertEqual(docker.calls, [])

    def test_update_recovered_world_is_not_a_failure(self):
        self.use_docker({})
        self.counts(None, 0, 1, 0, 1, 0)
        self.assertFalse(bw.update(self.worlds))

    def test_update_retries_until_empty(self):
        docker = self.use_docker({})
        self.counts(1, 0, 0, 0)
        self.assertTrue(bw.update(self.worlds))
        self.assertEqual(self.restarted(docker), ["bedrock", "bedrock-kid1"])

    def test_update_fails_when_a_world_stays_unhealthy(self):
        self.use_docker({}, health="starting")
        self.counts(0, 0)
        with self.assertRaisesRegex(bw.WorldError, "bedrock, bedrock-kid1"):
            bw.update(self.worlds)


class SignalTest(unittest.TestCase):
    # Runs the script for real, with a stand-in docker that never finishes the save.
    RUNNER = """
import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location("bw", sys.argv[1])
bw = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bw)
tmp = pathlib.Path(sys.argv[2])
bw.BACKUPS, bw.LOCK = tmp / "backups", tmp / "lock"
bw.load_world = lambda name: bw.World(name, tmp, "level", 1)
def docker(*args):
    print(*args, flush=True)
    return ""
bw.docker = docker
bw.handle_signals()
sys.exit(bw.main(["backup", "bedrock"]))
"""

    def test_stop_and_hangup_still_resume_saves(self):
        for number in (signal.SIGTERM, signal.SIGHUP):
            with self.subTest(signal=number.name), tempfile.TemporaryDirectory() as tmp:
                process = subprocess.Popen(
                    [sys.executable, "-c", self.RUNNER, str(SCRIPT), tmp],
                    stdout=subprocess.PIPE, text=True,
                )
                for line in process.stdout:
                    if "save query" in line:
                        break
                process.send_signal(number)
                output, _ = process.communicate(timeout=20)
                self.assertIn("exec bedrock send-command save resume", output)
                self.assertNotEqual(process.returncode, 0)
                self.assertEqual(list(Path(tmp).rglob("*.tar.gz")), [])


class CommandTest(WorldCase):
    def setUp(self):
        super().setUp()
        self.config = self.tmp / "worlds.json"
        self.config.write_text('["gone", "bedrock"]')
        self.patch(bw, "CONFIG", self.config)
        self.world = self.make_world()

        def docker(*args):
            if args[0] == "inspect":
                if args[1] == "gone":
                    raise bw.WorldError("no such container")
                return json.dumps([{
                    "Config": {"Env": ["LEVEL_NAME=Bedrock level", "SERVER_PORT=19140"]},
                    "Mounts": [{"Destination": "/data", "Source": str(self.world.data)}],
                }])
            return ready(self.files(self.world)) if args[0] == "logs" else ""

        self.patch(bw, "docker", docker)

    def test_world_is_read_from_docker(self):
        self.assertEqual(bw.load_world("bedrock"),
                         bw.World("bedrock", self.world.data, "Bedrock level", 19140))

    def test_backup_covers_other_worlds_when_a_container_is_missing(self):
        self.assertEqual(bw.main(["backup"]), 1)
        self.assertEqual(len(self.archives()), 1)

    def test_backup_of_a_named_container_needs_no_config(self):
        self.config.unlink()
        self.assertEqual(bw.main(["backup", "bedrock", "--label", "pre-build"]), 0)
        self.assertTrue(self.archives()[0].endswith("-pre-build.tar.gz"))

    def test_update_restarts_nothing_when_a_container_is_missing(self):
        with mock.patch.object(bw, "update") as update:
            self.assertEqual(bw.main(["update"]), 1)
        update.assert_not_called()


if __name__ == "__main__":
    unittest.main()
