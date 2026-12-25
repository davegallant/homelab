"""Add new Gmail messages to a Got Your Back folder that lives on NFS.

gyb expects its SQLite database beside the mail, but SQLite is not safe on
NFS. gyb therefore runs in a scratch folder where the year folders are links
to the NFS share and the database is a local copy, which replaces the shared
one only after it passes its checks.

gyb sends requests faster than Gmail allows new Google projects to, then skips
whatever was refused and reports success. It is run again, a minute apart,
until nothing is missing.
"""

import datetime
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import time

DATABASE = "msg-db.sqlite"
NEEDED = re.compile(r"GYB needs to backup (\d+) messages")
# gyb redraws these thousands of times.
PROGRESS = re.compile(r"((backed up|refreshed) \d+ of \d+ messages|Got \d+ Message IDs)")
# Gmail's limit is per minute.
PAUSE_SECONDS = 60
# Give up after this many passes in a row that save nothing.
MAX_STALLED = 2


def message_count(path: Path) -> int:
    """Count distinct messages, raising sqlite3.Error if the database is damaged.

    gyb can leave several rows in `messages` for one message after an error.
    """
    database = sqlite3.connect(path)
    try:
        result = database.execute("PRAGMA integrity_check").fetchone()[0]
        if result != "ok":
            raise sqlite3.DatabaseError(result)
        return database.execute("SELECT count(*) FROM uids").fetchone()[0]
    finally:
        database.close()


def prepare_config(config: Path, credentials: Path, email: str) -> None:
    config.mkdir(mode=0o700)
    for source, name in (("client_secrets.json", "client_secrets.json"), ("token.json", f"{email}.cfg")):
        target = config / name
        target.touch(mode=0o600)
        target.write_bytes((credentials / source).read_bytes())
    # A recent check time stops gyb from asking GitHub for updates.
    (config / "lastcheck.txt").write_text(str(int(time.time())))


def link_years(mail: Path, scratch: Path) -> None:
    year = datetime.datetime.now(datetime.timezone.utc).year
    for name in (year, year + 1):
        (mail / str(name)).mkdir(exist_ok=True)
    for folder in mail.iterdir():
        if folder.is_dir() and folder.name.isdigit():
            (scratch / folder.name).symlink_to(folder)


def run_gyb(command: list[str]) -> tuple[int, int | None]:
    """Run gyb and return its exit code and how many messages it had to back up."""
    needed, refused = None, 0
    with subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT, text=True, errors="replace") as process:
        for line in process.stdout:
            line = line.strip()
            if match := NEEDED.search(line):
                needed = int(match[1])
            if line.startswith("<HttpError"):
                refused += 1
                if refused > 1:
                    continue
            if line and not PROGRESS.fullmatch(line):
                print(line, flush=True)
    if refused:
        print(f"Gmail refused {refused} requests (first one above)", flush=True)
    return process.returncode, needed


def publish(source: Path, mail: Path) -> None:
    temporary = mail / f".{DATABASE}.tmp"
    with source.open("rb") as reader, temporary.open("wb") as writer:
        shutil.copyfileobj(reader, writer)
        writer.flush()
        os.fsync(writer.fileno())
    os.replace(temporary, mail / DATABASE)


def fail(message: str) -> int:
    print(f"ERROR: {message}", file=sys.stderr, flush=True)
    return 1


def collect(database: Path, scratch: Path, mail: Path, before: int) -> int:
    """Save one pass's results to the share and return the new message count."""
    # Mail dated in a year that had no folder yet is still in the scratch space.
    for folder in scratch.iterdir():
        if folder.is_dir() and not folder.is_symlink():
            shutil.copytree(folder, mail / folder.name, dirs_exist_ok=True, copy_function=shutil.copyfile)
    after = message_count(database)
    if after < before:
        raise sqlite3.DatabaseError(f"it lost messages ({before} to {after})")
    publish(database, mail)
    print(f"Messages: {before} before, {after} now", flush=True)
    return after


def run(email: str, mail: Path, work: Path, credentials: Path, gyb: str, pause: int = PAUSE_SECONDS) -> int:
    if not (mail / DATABASE).is_file():
        return fail(f"{mail / DATABASE} is missing: wrong or empty share, not starting a new backup")
    scratch, config = work / "backup", work / "config"
    for leftover in (scratch, config):
        if leftover.exists():
            shutil.rmtree(leftover)
    scratch.mkdir()
    prepare_config(config, credentials, email)
    database = scratch / DATABASE
    shutil.copyfile(mail / DATABASE, database)
    count = message_count(database)
    link_years(mail, scratch)

    # --fast-incremental: refreshing the labels of every saved message would
    # take hours at Gmail's limit.
    command = [gyb, "--email", email, "--action", "backup", "--local-folder", str(scratch),
               "--config-folder", str(config), "--fast-incremental"]
    stalled = 0
    while True:
        code, needed = run_gyb(command)
        try:
            before, count = count, collect(database, scratch, mail, count)
        except sqlite3.Error as error:
            return fail(f"the new database was not saved: {error}")
        if code:
            return fail(f"gyb exited with {code}")
        if needed is None:
            return fail("gyb did not report how many messages it needed to back up")
        missing = needed - (count - before)
        if missing <= 0:
            return 0
        stalled = 0 if count > before else stalled + 1
        if stalled == MAX_STALLED:
            return fail(f"gyb keeps skipping {missing} messages")
        print(f"{missing} messages were skipped; trying again in {pause} seconds", flush=True)
        time.sleep(pause)


def main() -> int:
    return run(
        os.environ["GYB_EMAIL"],
        Path(os.environ.get("GYB_MAIL", "/mail")),
        Path(os.environ.get("GYB_WORK", "/work")),
        Path(os.environ.get("GYB_CREDENTIALS", "/credentials")),
        os.environ.get("GYB_BIN", "/opt/gyb/gyb"),
    )


if __name__ == "__main__":
    sys.exit(main())
