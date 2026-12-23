import importlib.util
import json
import unittest
from pathlib import Path

PATH = Path(__file__).parents[2] / "ansible/playbooks/bedrock/files/bedrock_travel.py"
spec = importlib.util.spec_from_file_location("bedrock_travel", PATH)
travel = importlib.util.module_from_spec(spec)
spec.loader.exec_module(travel)

WORLDS = {
    "a": {"container": "world-a", "host": "192.0.2.1", "port": 1001},
    "b": {"container": "world-b", "host": "192.0.2.1", "port": 1002},
}


def line(body):
    text = body if isinstance(body, str) else json.dumps(body)
    return f"[2026-12-23 20:00:00:000 WARN] [Scripting] [travel] {text}\r\n"


class TravelTest(unittest.TestCase):
    def go(self, text, up=True):
        sent, asked = [], []
        travel.handle(
            text, "world-a", WORLDS,
            send=lambda container, command: sent.append((container, command)),
            is_up=lambda port: asked.append(port) or up,
        )
        return sent, asked

    def test_moves_the_player_from_the_world_they_are_in(self):
        sent, asked = self.go(line({"player": "Some One", "to": "b"}))
        self.assertEqual(sent, [("world-a", 'transfer "Some One" 192.0.2.1 1002')])
        self.assertEqual(asked, [1002])

    def test_a_world_that_is_down_keeps_the_player_where_they_are(self):
        sent, _ = self.go(line({"player": "Some One", "to": "b"}), up=False)
        self.assertEqual(len(sent), 1)
        self.assertTrue(sent[0][1].startswith('tellraw "Some One" {'))

    def test_only_known_worlds_and_plain_names(self):
        for body in (
            {"player": "Some One", "to": "elsewhere"}, {"player": 'x" 1.2.3.4 5', "to": "b"},
            {"player": "x\nstop", "to": "b"}, {"player": "x\n", "to": "b"}, {"player": "@a", "to": "b"},
            {"player": "", "to": "b"}, {"player": 5, "to": "b"}, {"player": "x", "to": ["b"]}, {"to": "b"}, [], "{broken",
        ):
            with self.subTest(body=body):
                self.assertEqual(self.go(line(body)), ([], []))

    def test_other_log_lines_are_ignored(self):
        for text in ("Player connected: x", '[INFO] chat [travel] {"player": "x", "to": "b"}', ""):
            self.assertEqual(self.go(text), ([], []))


if __name__ == "__main__":
    unittest.main()
