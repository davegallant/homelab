import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import check_lan_gateway_coverage as coverage  # noqa: E402


VALUES = """
clientCidrs:
  - 192.168.1.0/24
  - 192.168.20.0/24
lanDnsClients:
  - 192.168.1.0/25
  - 192.168.1.128/26
  - 192.168.1.192/28
  - 192.168.1.208/31
  - 192.168.1.211/32
  - 192.168.1.212/30
  - 192.168.1.216/29
  - 192.168.1.224/27
  - 192.168.20.0/24
apps:
  - name: alpha
    port: 80
    selectorLabels: {app.kubernetes.io/name: alpha}
excluded:
  - name: beta
    reason: LXC without a published port.
"""

PROJECT = """
spec:
  destinations:
    - namespace: lan-gateway
    - namespace: alpha
"""


class LanGatewayCoverageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.write("kubernetes/apps/lan-gateway/chart/values.yaml", VALUES)
        self.write("kubernetes/apps/argocd/project-lan-gateway.yaml", PROJECT)
        self.write("kubernetes/cluster/vars.yaml", "talos_nodes:\n  - name: n1\n    address: 192.168.1.210\n")
        self.write("kubernetes/apps/alpha/values.production.yaml", "image: docker.io/fosrl/newt:1.0\n")
        self.write("ansible/playbooks/beta/docker-compose.yml", "image: docker.io/fosrl/newt:1.0\n")

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, rel, text):
        path = self.root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)

    def test_covered_repository_passes(self):
        self.assertEqual(coverage.check(self.root), [])

    def test_new_newt_app_fails(self):
        self.write("kubernetes/apps/gamma/chart/values.yaml", "repository: docker.io/fosrl/newt\n")
        errors = coverage.check(self.root)
        self.assertEqual(len(errors), 1)
        self.assertIn("gamma runs Newt", errors[0])

    def test_entry_without_newt_fails(self):
        self.write("kubernetes/apps/alpha/values.production.yaml", "image: docker.io/other:1\n")
        errors = coverage.check(self.root)
        self.assertTrue(any("alpha has no Newt workload" in e for e in errors))

    def test_exclusion_needs_reason(self):
        self.write("kubernetes/apps/lan-gateway/chart/values.yaml",
                   VALUES.replace("reason: LXC without a published port.", "reason: ''"))
        self.assertTrue(any("needs a reason" in e for e in coverage.check(self.root)))

    def test_missing_project_destination_fails(self):
        self.write("kubernetes/apps/argocd/project-lan-gateway.yaml", "spec: {destinations: []}\n")
        self.assertTrue(any("destination namespace alpha" in e for e in coverage.check(self.root)))

    def test_new_node_not_exempt_fails(self):
        self.write("kubernetes/cluster/vars.yaml",
                   "talos_nodes:\n  - {name: n1, address: 192.168.1.210}\n  - {name: n2, address: 192.168.1.5}\n")
        self.assertTrue(any("lanDnsClients must be" in e for e in coverage.check(self.root)))

    def test_client_cidr_missing_from_dns_clients_fails(self):
        self.write("kubernetes/apps/lan-gateway/chart/values.yaml",
                   VALUES.replace("  - 192.168.20.0/24\napps:", "apps:"))
        self.assertTrue(any("lanDnsClients must be" in e for e in coverage.check(self.root)))

    def test_missing_client_cidrs_fails(self):
        self.write("kubernetes/apps/lan-gateway/chart/values.yaml",
                   VALUES.replace("clientCidrs:\n  - 192.168.1.0/24\n  - 192.168.20.0/24\n", ""))
        self.assertTrue(any("clientCidrs must list" in e for e in coverage.check(self.root)))

    def add_private(self, reason="TV without Tailscale."):
        self.write("kubernetes/apps/lan-gateway/chart/values.yaml", VALUES + f"""
privateApps:
  - name: delta
    port: 8080
    selectorLabels: {{app.kubernetes.io/name: delta}}
    reason: '{reason}'
""")
        self.write("kubernetes/apps/argocd/project-lan-gateway.yaml",
                   PROJECT + "    - namespace: delta\n")

    def test_private_app_without_newt_passes(self):
        self.add_private()
        self.assertEqual(coverage.check(self.root), [])

    def test_private_app_needs_reason(self):
        self.add_private(reason="")
        self.assertTrue(any("privateApps entry delta needs a reason" in e for e in coverage.check(self.root)))

    def test_private_app_with_newt_fails(self):
        self.add_private()
        self.write("kubernetes/apps/delta/values.production.yaml", "image: docker.io/fosrl/newt:1.0\n")
        self.assertTrue(any("privateApps entry delta runs Newt" in e for e in coverage.check(self.root)))

    def test_private_app_needs_project_destination(self):
        self.add_private()
        self.write("kubernetes/apps/argocd/project-lan-gateway.yaml", PROJECT)
        self.assertTrue(any("destination namespace delta" in e for e in coverage.check(self.root)))

    def test_pangolin_publishing_private_app_fails(self):
        self.add_private()
        errors = coverage.check_pangolin(
            self.root, [("alpha.davegallant.ca", "alpha"), ("delta.davegallant.ca", "delta")])
        self.assertEqual(len(errors), 1)
        self.assertIn("privateApps hostname", errors[0])

    def test_pangolin_domain_not_covered_fails(self):
        errors = coverage.check_pangolin(
            self.root,
            [("alpha.davegallant.ca", "alpha"), ("beta.davegallant.ca", "beta"), ("delta.davegallant.ca", "delta")])
        self.assertEqual(len(errors), 1)
        self.assertIn("delta.davegallant.ca", errors[0])

    def test_pangolin_excluded_resource_matches_by_name(self):
        # An excluded app whose hostname is kept out of Git is matched by
        # its Pangolin resource name instead.
        errors = coverage.check_pangolin(self.root, [("hidden.davegallant.ca", "beta")])
        self.assertEqual(errors, [])

    def test_pangolin_routed_app_does_not_match_by_name(self):
        # A routed app must be published under the hostname the LAN gateway serves.
        errors = coverage.check_pangolin(self.root, [("other.davegallant.ca", "alpha")])
        self.assertEqual(len(errors), 1)
        self.assertIn("other.davegallant.ca", errors[0])


if __name__ == "__main__":
    unittest.main()
