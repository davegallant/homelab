#!/usr/bin/env python3
"""Move players between the Bedrock worlds when they use a portal.

Only the server console may run /transfer; add-ons may not. The add-on logs a
request and this service, which follows each world's log, runs the command.
Never print log lines or names: they identify children.
"""

import json
import re
import subprocess
import sys
import threading
import time
import urllib.request

CONFIG = "/etc/bedrock-travel.json"
REQUEST = re.compile(r"\[[^\]]* WARN\] \[Scripting\] \[travel\] (\{.*\})\s*")
# Goes into a console command: no quotes, line breaks or leading @.
NAME = re.compile(r"[\w#()'.-][\w #()'.-]{0,31}")


def send_command(container, command):
    subprocess.run(
        ["docker", "exec", container, "send-command", command],
        check=True, timeout=15, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def answers(port):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/v1/join", timeout=3) as reply:
            return reply.status == 200
    except OSError:
        return False


def handle(line, container, worlds, send=send_command, is_up=answers):
    match = REQUEST.fullmatch(line)
    if not match:
        return
    try:
        request = json.loads(match[1])
    except ValueError:
        return
    player, to = request.get("player"), request.get("to")
    if not isinstance(player, str) or not NAME.fullmatch(player):
        return
    world = worlds.get(to) if isinstance(to, str) else None
    if world is None:
        return
    # A transfer to a world that is down would throw the player out of the game.
    if is_up(world["port"]):
        send(container, f'transfer "{player}" {world["host"]} {world["port"]}')
    else:
        text = {"rawtext": [{"text": "§d[Portal]§r That world is asleep. Try again in a few minutes."}]}
        send(container, f'tellraw "{player}" {json.dumps(text, ensure_ascii=False)}')


def follow(container, worlds):
    while True:
        # Starts at "now", so a request is never run twice after a reconnect.
        log = subprocess.Popen(
            ["docker", "logs", "--follow", "--tail", "0", container],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            encoding="utf-8", errors="replace", bufsize=1,
        )
        for line in log.stdout:
            try:
                handle(line, container, worlds)
            except (OSError, subprocess.SubprocessError) as error:
                print(f"{container}: could not move a player: {type(error).__name__}", flush=True)
        log.wait()
        time.sleep(2)  # The world is restarting.


def main():
    with open(sys.argv[1] if len(sys.argv) > 1 else CONFIG, encoding="utf-8") as file:
        worlds = json.load(file)
    threads = [
        threading.Thread(target=follow, args=(world["container"], worlds)) for world in worlds.values()
    ]
    for thread in threads:
        thread.start()


if __name__ == "__main__":
    main()
