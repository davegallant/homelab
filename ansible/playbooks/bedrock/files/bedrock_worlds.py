#!/usr/bin/env python3
"""Back up, restore and update the Bedrock worlds on this host. See README.md."""

import argparse
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import fcntl
import gzip
import http.client
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
import time
from typing import NamedTuple
import urllib.request
import zlib

CONFIG = Path("/etc/bedrock-worlds.json")
BACKUPS = Path("/root/world-backups")
LOCK = Path("/run/bedrock-worlds.lock")

STAMP = "%Y%m%dT%H%M%SZ"
ARCHIVE_NAME = re.compile(r"(\d{8}T\d{6}Z)-([a-z0-9-]+)\.tar\.gz")
DAILY_KEEP = timedelta(days=14)
SNAPSHOTS_KEEP = 10

SAVE_READY = "Data saved. Files are now ready to be copied."
SAVE_ATTEMPTS = 60
HEALTH_ATTEMPTS = 60
HEALTH_WAIT_SECONDS = 5


class WorldError(Exception):
    pass


class World(NamedTuple):
    container: str
    data: Path
    level: str
    port: int

    @property
    def folder(self) -> Path:
        return self.data / "worlds" / self.level


def log(message: str) -> None:
    print(message, flush=True)


def docker(*args: str) -> str:
    """Run Docker. Everything that touches a container goes through here."""
    try:
        result = subprocess.run(
            ["docker", *args], capture_output=True, encoding="utf-8", errors="replace", timeout=600
        )
    except subprocess.TimeoutExpired as error:
        raise WorldError(f"docker {args[0]} timed out") from error
    if result.returncode:
        raise WorldError(f"docker {args[0]} failed: {result.stderr.strip()}")
    return result.stdout


@contextmanager
def locked():
    with LOCK.open("w") as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        yield


def load_world(container: str) -> World:
    details = json.loads(docker("inspect", container))[0]
    env = dict(item.split("=", 1) for item in details["Config"]["Env"] if "=" in item)
    data = next((m["Source"] for m in details["Mounts"] if m["Destination"] == "/data"), None)
    if data is None:
        raise WorldError(f"{container} has no /data mount")
    level = env.get("LEVEL_NAME", "Bedrock level")
    return World(container, Path(data), level, int(env.get("SERVER_PORT", "19132")))


def console(world: World, *command: str) -> None:
    docker("exec", world.container, "send-command", *command)


def parse_save_query(log_text: str) -> list[tuple[str, int]] | None:
    """Return the (path, length) pairs from "save query", or None if not ready."""
    lines = log_text.splitlines(keepends=True)
    for index in range(len(lines) - 2, -1, -1):
        if SAVE_READY not in lines[index]:
            continue
        listing = lines[index + 1]
        if not listing.endswith("\n"):
            return None  # Still being written.
        files = []
        for entry in listing.strip().split(", "):
            path, _, length = entry.rpartition(":")
            if not path or not length.isdecimal():
                return None
            files.append((path, int(length)))
        return files
    return None


def expired(names: list[str], now: datetime) -> list[str]:
    """Daily archives over 14 days old, and snapshots beyond the newest 10."""
    daily, snapshots = [], []
    for name in names:
        if match := ARCHIVE_NAME.fullmatch(name):
            (daily if match[2] == "daily" else snapshots).append(name)
    cutoff = (now - DAILY_KEEP).strftime(STAMP)
    return [n for n in daily if n[: len(cutoff)] < cutoff] + sorted(snapshots)[:-SNAPSHOTS_KEEP]


def players(port: int) -> int | None:
    """Return the player count, or None without a valid answer."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/v1/join", timeout=5) as response:
            count = json.load(response)["players"]
    except (OSError, http.client.HTTPException, ValueError, KeyError, TypeError):
        return None
    return count if isinstance(count, int) else None


def wait_for_save(world: World, since: str) -> list[tuple[str, int]]:
    for _ in range(SAVE_ATTEMPTS):
        console(world, "save", "query")
        time.sleep(1)
        files = parse_save_query(docker("logs", "--since", since, world.container))
        if files is not None:
            return files
    raise WorldError(f"{world.container}: save not ready after {SAVE_ATTEMPTS} attempts")


def copy_save(world: World, files: list[tuple[str, int]], target: Path) -> None:
    """Copy each file at its reported length; the server may have appended more."""
    for name, length in files:
        path = PurePosixPath(name)
        if path.is_absolute() or ".." in path.parts or path.parts[0] != world.level:
            raise WorldError(f"{world.container}: reported file is outside the world: {name}")
        source = world.data / "worlds" / path
        copy = target / path
        copy.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, copy)
        if copy.stat().st_size < length:
            raise WorldError(f"{world.container}: file is shorter than reported: {name}")
        with copy.open("r+b") as handle:
            handle.truncate(length)
    # "save query" does not list the pack lists.
    for source in world.folder.glob("*.json"):
        shutil.copyfile(source, target / world.level / source.name)


def backup(world: World, label: str, now: datetime) -> Path:
    name = f"{now.strftime(STAMP)}-{label}.tar.gz"
    if not ARCHIVE_NAME.fullmatch(name):
        raise WorldError(f"invalid label: {label}")
    BACKUPS.mkdir(mode=0o700, exist_ok=True)
    folder = BACKUPS / world.container
    folder.mkdir(mode=0o700, exist_ok=True)
    archive = folder / name
    if archive.exists():
        raise WorldError(f"archive already exists: {archive}")
    for leftover in folder.glob(".tmp-*"):  # From a killed run.
        shutil.rmtree(leftover)

    with tempfile.TemporaryDirectory(prefix=".tmp-", dir=folder) as tmp:
        copy = Path(tmp) / "copy"
        since = f"{time.time():.6f}"
        try:
            console(world, "save", "hold")
            copy_save(world, wait_for_save(world, since), copy)
        except BaseException:
            try:
                console(world, "save", "resume")
            except WorldError as error:
                log(f"{world.container}: save resume failed: {error}")
            raise
        console(world, "save", "resume")

        partial = Path(tmp) / f"{name}.partial"
        with tarfile.open(partial, "w:gz") as tar:
            tar.add(copy / world.level, arcname=world.level)
        partial.rename(archive)

    for old in expired([path.name for path in folder.iterdir()], now):
        (folder / old).unlink()
    log(f"{world.container}: saved {archive}")
    return archive


def backup_all(worlds: list[World], label: str, now: datetime) -> int:
    failed = False
    with locked():
        for world in worlds:
            try:
                backup(world, label, now)
            except (WorldError, OSError, tarfile.TarError) as error:
                log(f"{world.container}: backup failed: {error}")
                failed = True
    return int(failed)


def check_archive(archive: Path) -> None:
    """Read to the end: tarfile stops before the gzip checksum."""
    try:
        with gzip.open(archive) as stream:
            while stream.read(1 << 20):
                pass
    except (EOFError, gzip.BadGzipFile, zlib.error) as error:
        raise WorldError(f"{archive} is damaged: {error}") from error


def restore(world: World, archive: Path, now: datetime) -> Path:
    """Swap in an archived world and return where the current one was set aside."""
    aside = world.folder.with_name(f"{world.level}.before-restore-{now.strftime(STAMP)}")
    check_archive(archive)
    with locked(), tarfile.open(archive, "r:gz") as tar:
        names = [PurePosixPath(name) for name in tar.getnames()]
        wrong = any(name.parts[:1] != (world.level,) for name in names)
        if wrong or PurePosixPath(world.level, "level.dat") not in names:
            raise WorldError(f"{archive} is not an archive of the world {world.level}")

        # Unpack before stopping, so a damaged archive changes nothing.
        with tempfile.TemporaryDirectory(prefix=".restore-", dir=world.folder.parent) as tmp:
            tar.extractall(tmp, filter="data")
            try:
                docker("stop", "-t", "60", world.container)
            except BaseException:
                # The stop may still be in progress, which "start" would ignore.
                docker("restart", "-t", "60", world.container)
                raise
            try:
                had_world = world.folder.exists()
                if had_world:
                    world.folder.rename(aside)
                try:
                    (Path(tmp) / world.level).rename(world.folder)
                except BaseException:
                    if had_world:
                        aside.rename(world.folder)
                    raise
            finally:
                docker("start", world.container)
    log(f"{world.container}: restored {archive}; the previous world is in {aside}")
    return aside


def wait_until_healthy(worlds: list[World]) -> None:
    waiting = [world.container for world in worlds]
    for _ in range(HEALTH_ATTEMPTS):
        waiting = [
            name for name in waiting
            if docker("inspect", "--format", "{{.State.Health.Status}}", name).strip() != "healthy"
        ]
        if not waiting:
            return
        time.sleep(HEALTH_WAIT_SECONDS)
    raise WorldError(f"not healthy after the restart: {', '.join(waiting)}")


def update(worlds: list[World], attempts: int = 3, wait_seconds: int = 900) -> bool:
    """Restart every world, which fetches the latest game version, if all are empty.

    Return False if someone kept playing. A world that still gives no answer on
    the last attempt is an error, so the failed unit gets reported.
    """
    silent = []
    for attempt in range(attempts):
        if attempt:
            time.sleep(wait_seconds)
        with locked():
            counts = {world.container: players(world.port) for world in worlds}
            if all(count == 0 for count in counts.values()):
                docker("restart", "-t", "60", *counts)
                wait_until_healthy(worlds)
                log("all worlds restarted")
                return True
        busy = ", ".join(
            f"{name}: {'no answer' if count is None else count}" for name, count in counts.items()
        )
        log(f"not restarting, players online: {busy}")
        silent = [name for name, count in counts.items() if count is None]
    if silent:
        raise WorldError(f"no answer from {', '.join(silent)}")
    return False


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    command = commands.add_parser("backup", help="archive one world, or all of them")
    command.add_argument("container", nargs="?")
    command.add_argument("--label", default="daily")
    command = commands.add_parser("restore", help="replace a world with an archive")
    command.add_argument("container")
    command.add_argument("archive", type=Path)
    commands.add_parser("update", help="restart all worlds if nobody is playing")
    args = parser.parse_args(argv)
    now = datetime.now(timezone.utc)

    try:
        if args.command == "restore":
            restore(load_world(args.container), args.archive, now)
            return 0

        named = getattr(args, "container", None)
        worlds, missing = [], False
        for container in [named] if named else json.loads(CONFIG.read_text()):
            try:
                worlds.append(load_world(container))
            except WorldError as error:
                log(f"{container}: {error}")
                missing = True

        if args.command == "backup":
            return max(backup_all(worlds, args.label, now), int(missing))
        if missing:
            log("not restarting: a world is missing")
            return 1
        update(worlds)
        return 0
    except (WorldError, OSError, tarfile.TarError) as error:
        log(f"{args.command} failed: {error}")
        return 1


def handle_signals() -> None:
    """Turn a systemd stop or a closed terminal into an exception, so cleanup runs."""
    for number in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(number, lambda received, _: sys.exit(128 + received))


if __name__ == "__main__":
    handle_signals()
    sys.exit(main())
