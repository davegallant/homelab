"""Every Bedrock world must be published, on TCP and UDP, all the way through the VPS."""

from pathlib import Path
import re
import unittest

import yaml

ROOT = Path(__file__).resolve().parents[2]
PLAYBOOKS = ROOT / "ansible/playbooks"
BOTH = ("tcp", "udp")


def is_world_port(port):
    return re.fullmatch(r"1913\d", str(port)) is not None


class BedrockPortsTests(unittest.TestCase):
    def setUp(self):
        play = yaml.safe_load((PLAYBOOKS / "bedrock/main.yml").read_text())[0]["vars"]
        ports = [w["port"] for w in [play["bedrock_shared"], *play["bedrock_kids"]]]
        self.assertEqual(len(ports), len(set(ports)))
        self.expected = {(port, proto) for port in ports for proto in BOTH}

    def test_vps_firewall_admits_every_world(self):
        play = yaml.safe_load((PLAYBOOKS / "vps/main.yml").read_text())[0]["vars"]
        actual = {(r["port"], r["proto"]) for r in play["ufw_docker_public_ports"] if is_world_port(r["port"])}
        self.assertEqual(actual, self.expected)

    def test_gerbil_publishes_every_world(self):
        compose = yaml.safe_load((PLAYBOOKS / "vps/docker-compose.yml").read_text())
        actual = set()
        for mapping in compose["services"]["gerbil"]["ports"]:
            ports, _, proto = str(mapping).partition("/")
            outside, inside = ports.split(":")
            if is_world_port(outside):
                self.assertEqual(outside, inside)
                actual.add((outside, proto or "tcp"))
        self.assertEqual(actual, self.expected)

    def test_traefik_listens_for_every_world(self):
        # Pangolin finds a raw resource's entrypoint by the name <proto>-<port>.
        text = (PLAYBOOKS / "vps/traefik_config.yml.j2").read_text()
        actual = set()
        for proto, port, address in re.findall(r'^  (tcp|udp)-(\d+):\n    address: "([^"]+)"$', text, re.M):
            self.assertEqual(address, f":{port}/{proto}")
            actual.add((port, proto))
        self.assertEqual(actual, self.expected)


if __name__ == "__main__":
    unittest.main()
