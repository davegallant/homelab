#!/usr/bin/env python3
"""Check the deployed Headscale policy and its managed node tags."""

import json
import subprocess
import sys
from pathlib import Path

import jinja2
import yaml


ROOT = Path(__file__).resolve().parents[1]
PLAYBOOK = ROOT / "ansible/playbooks/vps/main.yml"
POLICY = ROOT / "ansible/playbooks/vps/policy.headscale.hujson.j2"
VARS = ROOT / "ansible/group_vars/all/vars.yaml"
SSH = ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", "vps"]


def headscale(*args: str, input_text: str | None = None) -> str:
    command = SSH + ["docker", "exec"]
    if input_text is not None:
        command.append("-i")
    command += ["headscale", "headscale", *args]
    result = subprocess.run(
        command,
        input=input_text,
        capture_output=True,
        check=False,
        text=True,
        timeout=30,
    )
    if result.returncode != 0:
        detail = result.stderr.strip() or result.stdout.strip()
        raise RuntimeError(f"{' '.join(args)} failed: {detail}")
    return result.stdout


def render_policy(expected_tags: dict, node_names: set[str]) -> str:
    """Render the policy template as the VPS playbook does.

    The playbook derives these flags from the live node list (see the
    headscale_policy tasks in ansible/playbooks/vps/main.yml). Ansible renders
    templates with trim_blocks enabled.
    """
    shared_vars = yaml.safe_load(VARS.read_text())
    context = {
        "headscale_primary_dns_ip": shared_vars["headscale_primary_dns_ip"],
        "headscale_include_beszel_agent_tests": any(
            name in node_names
            for name, tags in expected_tags.items()
            if "tag:beszel-agent" in tags
        ),
        "headscale_include_foreman_tests": "foreman" in node_names,
        "headscale_include_semaphore_tests": "semaphore" in node_names,
    }
    env = jinja2.Environment(
        undefined=jinja2.StrictUndefined,
        trim_blocks=True,
        keep_trailing_newline=True,
    )
    return env.from_string(POLICY.read_text()).render(context)


def main() -> int:
    try:
        playbook = yaml.safe_load(PLAYBOOK.read_text())[0]
        expected_tags = playbook["vars"]["headscale_node_tags"]
        nodes = json.loads(headscale("nodes", "list", "-o", "json"))
        nodes_by_name = {node["name"]: node for node in nodes}
        if len(nodes_by_name) != len(nodes):
            raise RuntimeError("Headscale returned duplicate node names")

        policy = render_policy(expected_tags, set(nodes_by_name))
        headscale("policy", "check", "--file", "/dev/stdin", input_text=policy)
        active_policy = headscale("policy", "get")
        if active_policy.rstrip() != policy.rstrip():
            raise RuntimeError("deployed policy differs from the repository policy")

        errors = []
        for name, tags in expected_tags.items():
            node = nodes_by_name.get(name)
            if node is None:
                errors.append(f"{name}: missing from Headscale")
            elif sorted(node.get("tags", [])) != sorted(tags):
                errors.append(
                    f"{name}: expected {sorted(tags)}, got {sorted(node.get('tags', []))}"
                )

        managed_tags = {tag for tags in expected_tags.values() for tag in tags}
        for name, node in nodes_by_name.items():
            if name not in expected_tags and managed_tags.intersection(
                node.get("tags", [])
            ):
                errors.append(f"{name}: has an unmanaged policy tag")

        if errors:
            raise RuntimeError("node tag mismatch:\n  " + "\n  ".join(errors))

        print(
            f"Headscale policy is valid and matches the repository; "
            f"{len(expected_tags)} managed nodes have the expected tags."
        )
        return 0
    except (OSError, KeyError, IndexError, TypeError, ValueError, RuntimeError, jinja2.TemplateError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
