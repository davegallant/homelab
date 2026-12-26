import datetime
import importlib.util
import sqlite3
import stat
import sys
import tempfile
import textwrap
import unittest
from contextlib import closing
from pathlib import Path


REPO = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("gyb_backup", REPO / "docker/gyb/gyb_backup.py")
GYB_BACKUP = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GYB_BACKUP)

EMAIL = "someone@example.com"
# What every fake gyb can use: its folder, and a way to save one message.
PRELUDE = f"""#!{sys.executable}
import pathlib, sqlite3, sys
arguments = dict(zip(sys.argv[1::2], sys.argv[2::2]))
folder = pathlib.Path(arguments["--local-folder"])
config = pathlib.Path(arguments["--config-folder"])
(config.parent / "ran").touch()
def add(name):
    path = folder / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("Subject: new")
    with sqlite3.connect(folder / "msg-db.sqlite") as database:
        row = database.execute("INSERT INTO messages (message_filename) VALUES (?)", (name,)).lastrowid
        database.execute("REPLACE INTO uids (message_num, uid) VALUES (?, ?)", (row, path.stem))
"""


class GybBackupTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.mail, self.work, self.credentials = (
            self.root / name for name in ("mail", "work", "credentials"))
        for directory in (self.mail, self.work, self.credentials):
            directory.mkdir()
        (self.credentials / "client_secrets.json").write_text("client")
        (self.credentials / "token.json").write_text("token")

    def seed(self):
        (self.mail / "2020/1/1").mkdir(parents=True)
        (self.mail / "2020/1/1/old.eml").write_text("Subject: old")
        with closing(sqlite3.connect(self.mail / "msg-db.sqlite")) as database, database:
            database.execute("CREATE TABLE messages (message_num INTEGER PRIMARY KEY, message_filename TEXT)")
            database.execute("CREATE TABLE uids (message_num INTEGER, uid TEXT PRIMARY KEY)")
            database.execute("INSERT INTO messages (message_filename) VALUES ('2020/1/1/old.eml')")
            database.execute("INSERT INTO uids VALUES (1, 'old')")

    def run_with(self, body):
        gyb = self.root / "gyb"
        gyb.write_text(PRELUDE + textwrap.dedent(body))
        gyb.chmod(gyb.stat().st_mode | stat.S_IXUSR)
        return GYB_BACKUP.run(EMAIL, self.mail, self.work, self.credentials, str(gyb), pause=0)

    def published(self, query="SELECT count(*) FROM messages"):
        database = sqlite3.connect(self.mail / "msg-db.sqlite")
        try:
            return database.execute(query).fetchone()[0]
        finally:
            database.close()

    def test_adds_new_mail_and_publishes_database(self):
        self.seed()
        self.assertEqual(self.run_with("""
            assert arguments["--email"] == "someone@example.com"
            assert arguments["--action"] == "backup"
            assert (folder / "2020/1/1/old.eml").is_file()
            assert (config / "client_secrets.json").read_text() == "client"
            assert (config / "someone@example.com.cfg").read_text() == "token"
            assert (config / "lastcheck.txt").read_text().isdigit()
            year = str(__import__("datetime").datetime.now(__import__("datetime").timezone.utc).year)
            assert (folder / year).is_symlink()
            print("GYB needs to backup 1 messages")
            add(f"{year}/7/4/new.eml")
        """), 0)
        year = datetime.datetime.now(datetime.timezone.utc).year
        self.assertTrue((self.mail / f"{year}/7/4/new.eml").is_file())
        self.assertEqual(self.published(), 2)

    def test_refuses_when_database_is_missing(self):
        self.assertEqual(self.run_with('print("GYB needs to backup 0 messages")'), 1)
        self.assertFalse((self.work / "ran").exists())
        self.assertEqual(list(self.mail.iterdir()), [])

    def test_skipped_message_fails_but_keeps_progress(self):
        self.seed()
        self.assertEqual(self.run_with("""
            saved = (folder / "2026/7/4/new.eml").exists()
            print(f"GYB needs to backup {1 if saved else 2} messages")
            if not saved:
                add("2026/7/4/new.eml")
        """), 1)
        self.assertEqual(self.published(), 2)

    def test_repeats_until_rate_limited_messages_are_saved(self):
        self.seed()
        self.assertEqual(self.run_with("""
            assert "--fast-incremental" in sys.argv
            with sqlite3.connect(folder / "msg-db.sqlite") as database:
                saved = database.execute("SELECT count(*) FROM messages").fetchone()[0] - 1
            print(f"GYB needs to backup {3 - saved} messages")
            if saved < 3:
                add(f"2026/7/4/new{saved}.eml")
        """), 0)
        self.assertEqual(self.published(), 4)

    def test_duplicate_rows_do_not_hide_a_missing_message(self):
        # gyb repeats a whole batch when one message cannot be written.
        self.seed()
        self.assertEqual(self.run_with("""
            print("GYB needs to backup 2 messages")
            for _ in range(10):
                add("2026/7/4/new.eml")
        """), 1)

    def test_stops_when_a_pass_saves_nothing(self):
        self.seed()
        self.assertEqual(self.run_with("""
            with open(config.parent / "passes", "a") as log:
                log.write("x")
            print("GYB needs to backup 1 messages")
        """), 1)
        self.assertEqual((self.work / "passes").read_text(), "xx")

    def test_missing_summary_line_fails(self):
        self.seed()
        self.assertEqual(self.run_with('print("something else")'), 1)

    def test_unexpected_year_reaches_mail(self):
        self.seed()
        self.assertEqual(self.run_with("""
            print("GYB needs to backup 1 messages")
            add("1970/1/1/x.eml")
        """), 0)
        self.assertTrue((self.mail / "1970/1/1/x.eml").is_file())

    def test_gyb_failure_leaves_database_usable(self):
        self.seed()
        self.assertEqual(self.run_with("sys.exit(3)"), 1)
        self.assertEqual(self.published("PRAGMA integrity_check"), "ok")
        self.assertEqual(self.published(), 1)

    def test_corrupt_result_is_not_published(self):
        self.seed()
        before = (self.mail / "msg-db.sqlite").read_bytes()
        self.assertEqual(self.run_with("""
            print("GYB needs to backup 0 messages")
            (folder / "msg-db.sqlite").write_bytes(b"junk" * 4096)
        """), 1)
        self.assertEqual((self.mail / "msg-db.sqlite").read_bytes(), before)

    def test_fewer_messages_is_not_published(self):
        self.seed()
        before = (self.mail / "msg-db.sqlite").read_bytes()
        self.assertEqual(self.run_with("""
            print("GYB needs to backup 0 messages")
            with sqlite3.connect(folder / "msg-db.sqlite") as database:
                database.execute("DELETE FROM uids")
        """), 1)
        self.assertEqual((self.mail / "msg-db.sqlite").read_bytes(), before)

    def test_gyb_gets_no_stdin(self):
        self.seed()
        self.assertEqual(self.run_with("""
            print("GYB needs to backup 0 messages")
            sys.exit(1 if sys.stdin.read() else 0)
        """), 0)

    def test_retry_in_the_same_work_directory(self):
        self.seed()
        body = 'print("GYB needs to backup 0 messages")'
        self.assertEqual(self.run_with(body), 0)
        self.assertEqual(self.run_with(body), 0)


if __name__ == "__main__":
    unittest.main()
