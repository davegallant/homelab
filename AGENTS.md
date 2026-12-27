# AGENTS.md

Docker-based homelab managed with Ansible. Most self-hosted services run in
Proxmox LXC containers on Debian 13 with Docker Compose. Homepage also
has a Talos Kubernetes cluster. Networking is via Tailscale. LXC logging is
centralized via Grafana Alloy to Loki.

## Build / Run Commands

Run recipes from the repository root using [just](https://github.com/casey/just):

```sh
just setup                              # Install Ansible Galaxy collections
just run                                # Run the all-host playbook
just run talos-cluster/gitops-secrets     # Provision Kubernetes external resources
just edit-secrets                       # ansible-vault edit group_vars/all/secrets.yaml
```

From the **repo root**:

```sh
just lint                               # yamllint + ansible-lint + shellcheck
```

### Validation

This checkout has no CI workflows or Git hooks. Run `just lint` locally to
check YAML, Ansible, shell scripts, Kubernetes pod security, backup coverage,
and Renovate configuration.

**Pushing to `main` deploys**: every night at 05:30 Semaphore applies `main` to
`semaphore_managed_hosts` (`group_vars/all/vars.yaml`), unattended. Finish and
check a change to those hosts, or to shared `tasks/` and `roles/`, before pushing
it. Deploy every other host explicitly with `just run`. To change, pause or debug
the nightly run, read `ansible/playbooks/semaphore/README.md`.

Keep all repository work on local `main`: edit, review, and commit there. Create
another branch or worktree only when Dave explicitly asks. Push only on explicit
request.

## Ansible Playbook Conventions

### Playbook structure (canonical form)

Every service playbook follows this exact pattern:

```yaml
---
- name: Install <service-name>
  hosts: <service-name>
  tasks:
    - ansible.builtin.include_tasks:
        file: ../../tasks/install-docker.yml

    - ansible.builtin.include_tasks:
        file: ../../tasks/install-common-packages.yml

    - ansible.builtin.include_tasks:
        file: ../../tasks/install-alloy.yml

    - ansible.builtin.include_tasks:
        file: ../../tasks/install-beszel-agent.yml

    - name: Copy docker-compose.yml
      ansible.builtin.template:
        src: docker-compose.yml
        dest: "~/docker-compose.yml"
        mode: "0640"

    - name: Enable UFW
      community.general.ufw:
        state: enabled
        policy: deny

    - ansible.builtin.include_tasks:
        file: ../../tasks/docker-compose-up.yml
```

### Style rules

- **Indentation**: 2 spaces, always
- **Document start**: playbook `main.yml` files begin with `---`; shared task files and
  docker-compose files do not
- **Play naming**: `Install <lowercase-service-name>` (sentence case, service name lowercase)
- **Task naming**: sentence case, action-oriented (e.g., `Copy docker-compose.yml`,
  `Enable UFW`, `Allow bedrock port`)
- **Module names**: always use Fully Qualified Collection Names (FQCNs):
  `ansible.builtin.template`, `community.general.ufw`, `community.docker.docker_compose_v2`
- **Booleans**: use `true`/`false`, never `yes`/`no`
- **File mode**: always a quoted string: `"0640"`, `"0644"`, `"0755"`. Required
  on `ansible.builtin.file` with `state: directory` too (ansible-lint
  `risky-file-permissions`)
- **Variable references**: `{{ var }}` with spaces inside braces
- **Privilege escalation**: not specified (hosts are accessed as root via Tailscale SSH)
- **Edge hosts** (e.g. `vps`): reached over plain SSH via the operator's
  `~/.ssh/config`, not the tailnet — set `ansible_user: root` in the play,
  allow SSH and required agent ports before enabling UFW, and skip Alloy
  without a Loki route. The VPS runs Beszel in SSH
  mode; the hub reaches its agent port only over the `wg-beszel` WireGuard
  tunnel. Never open that port on the public interface.
- **Task directive order**: `name:` first, then module with parameters, then conditionals
- **Hosts value**: must match the playbook directory name and the inventory hostname
- **Use `ansible.builtin.template`** for copying compose files (even if no variables),
  not `ansible.builtin.copy`

### Task ordering within a playbook

1. Include `install-docker.yml`
2. Include `install-common-packages.yml`
3. Include `install-alloy.yml`
4. Include `install-beszel-agent.yml`
5. Copy compose file(s) and any extra config files
6. UFW allow rules for specific ports (if needed)
7. Enable UFW with deny-all policy
8. Include `docker-compose-up.yml` (always last)

Hosts without Docker (e.g. `cinema`) skip `install-docker.yml` and set
`alloy_docker_discovery: false` in the play's `vars:` so Alloy ships journal
logs only. The `vps` play skips `install-alloy.yml` because it has no route to
Loki. It includes `install-beszel-agent.yml` in SSH mode and
`install-wireguard-beszel.yml`, and allows the agent port only on the `wg-beszel`
interface.

## Docker Compose Conventions

- **No `version:` key** (it is deprecated)
- **Image registry**: always fully qualified -- `docker.io/`, `ghcr.io/`, `quay.io/`
  - Official images: `docker.io/library/postgres:15-alpine`
  - Third-party: `docker.io/grafana/grafana:12.4.1`
- **Image tags**: always pinned to a specific version, never `latest`
- **`container_name`**: always specified explicitly
- **`restart`**: `always` for primary services, `unless-stopped` for sidecars/helpers
- **Volumes**: short string syntax (`./data:/data`), read-only with `:ro` suffix
- **Environment variables**: prefer list form (`- KEY=value`); map form (`KEY: value`)
  is acceptable but less common. In map form, **quote** Jinja values:
  `APP_SECRET: "{{ umami_app_secret }}"`. Bare `KEY: {{ var }}` is a YAML flow
  mapping, so the file does not parse and the rendered value breaks on a secret
  containing `:` or `#`
- **Networks**: named networks matching the service name, used when a Newt reverse proxy
  sidecar is present
- **Newt sidecar pattern** (for Pangolin reverse proxy tunneling):
  ```yaml
  newt:
    image: docker.io/fosrl/newt:<version>
    container_name: newt-<service-name>
    restart: unless-stopped
    networks:
      - <service-name>
    environment:
      - PANGOLIN_ENDPOINT={{ pangolin_endpoint }}
      - NEWT_ID={{ service_newt_id }}
      - NEWT_SECRET={{ service_newt_secret }}
  ```

## Bash Script Conventions

- Shebang: `#!/usr/bin/env bash`; strict mode: `set -euo pipefail`
- Variables: `UPPER_SNAKE_CASE`, always double-quoted (`"$VAR"`)
- Temp file cleanup: use `trap ... EXIT`

## Dependency Management

- **Renovate** opens PRs as soon as updates are available (`renovate.json`). Foreman
  (`ansible/playbooks/foreman/`) reviews every PR, and merges and syncs only low-risk Renovate PRs
  inside its limits; every other PR is reviewed and merged by hand. The limits live in two places
  that must change together: the `foreman_*` vars in its `main.yml` and the `role:foreman` RBAC in
  `kubernetes/apps/argocd/values.yaml`
- Container image versions are pinned in each `docker-compose.yml`
- Ansible Galaxy collections: `ansible.posix`, `community.docker`, `community.general`

### Publishing the custom tailnet Caddy image

For `just publish-tailnet-caddy`, read the Caddy base version from
`docker/tailnet-caddy/Dockerfile` and keep the recipe tag's version aligned with
it. After publishing, inspect the exact registry tag and digest; verify the
image's `caddy version` and its `dns.providers.desec` module; then update every
`homelab-caddy-desec` reference (the `tailnet_caddy` role and the `gotify`
compose file) to the same `tag@sha256:digest`. Publishing changes the registry
only; deploy the `tailnet_caddy` hosts and `gotify` explicitly. Confirm the
running container image IDs after each deployment before calling the update
live.

## Adding a New Service

1. Add host to `ansible/inventory` under `[homelab]` (alphabetical order)
2. Create `ansible/playbooks/<service>/main.yml` following the canonical structure above
3. Create `ansible/playbooks/<service>/docker-compose.yml` following compose conventions
4. Add an import line in `ansible/playbooks/main.yml`
5. If using secrets, reference via `{{ variable }}`, define in `group_vars/all/secrets.yaml`,
   and describe them in its `secret_inventory` list.
   Non-secret shared values go in `group_vars/all/vars.yaml` (unencrypted)
6. Run `just lint` from the repo root before opening a PR
7. If the service runs a Newt sidecar (public through Pangolin), add it to
   `kubernetes/apps/lan-gateway/chart/values.yaml` `apps` (Kubernetes) or
   `excluded` with a reason. `just lint` fails otherwise. Deploy order: sync
   `lan-gateway`, prove the route, then run the `adguard-home` playbook with
   `--tags adguard_lan_gateway` and the `gatus` playbook for the secondary
   resolver. Rerun both after registering a new personal tailnet device. See
   `kubernetes/apps/lan-gateway/README.md`. Its public A record (to the VPS)
   goes in dave/dns `dnsconfig.js`, which owns the deSEC zone.

## Shared Variables

- `group_vars/all/secrets.yaml` -- ansible-vault encrypted; edit with `just edit-secrets`
- `secret_inventory` (inside `secrets.yaml`) -- what each Vault variable
  grants and how to rotate it; `just secret-ages` reports when each value last
  changed, from Git history. `just lint` fails on unlisted,
  stale, or unreferenced Vault variables, and runs gitleaks over all history
- `group_vars/all/vars.yaml` -- plaintext, non-secret values shared by every host
- `alloy_docker_discovery` -- set `false` in a play's `vars:` for hosts without
  Docker, so `tasks/config.alloy.j2` renders a journal-only Alloy config
- `beszel_version` -- host agent `.deb` version in
  `tasks/install-beszel-agent.yml`. The hub image is pinned in
  `kubernetes/apps/beszel/values.production.yaml`; Renovate groups both updates
- `host_reboot_windows` -- when each host reboots itself if an update needs it
  (`roles/host_maintenance`). A new host needs an entry here and a higher host
  count in Grafana's `host-health.yaml`; `just test` fails otherwise
- `ufw_docker_allowed_sources` -- sources allowed to reach published container
  ports, defaulting to the tailnet only. Override in a play's `vars:` for a
  service that must be reachable from the LAN (see `bedrock`)
- `ufw_docker_public_ports` -- list of `{port, proto}` published container ports
  reachable from anywhere (default `[]`). For edge hosts like `vps` whose
  ports are intentionally public; narrower than widening
  `ufw_docker_allowed_sources`, which would open every published port on the host
- `homelab_lan_subnet` -- the LAN range, for UFW rules
- `homelab_wifi_subnet` -- the Wi-Fi VLAN range (routed, not NATed), for UFW rules

## Firewalling Published Container Ports

`community.general.ufw` with `policy: deny` does **not** cover ports published
by Docker. Docker DNATs in `nat/PREROUTING` and jumps to `DOCKER-USER` at the
top of `FORWARD`, both before ufw's `ufw-user-forward` chain is consulted.

`tasks/install-docker.yml` therefore manages a `DOCKER-USER` block in
`/etc/ufw/after.rules` that allows Docker's own bridge networks plus
`ufw_docker_allowed_sources`, and drops everything else headed for a container
network. Services using `network_mode: host` (adguard-home) are
unaffected -- their traffic hits `INPUT`, where the ufw rules do apply.

A `ufw: rule: allow` task on its own only opens a *host* port. If a service
needs to be reachable from the LAN, it also needs `ufw_docker_allowed_sources`
widened in its play. If a service's ports must be reachable from the public
internet (the `vps` VPS), list them in `ufw_docker_public_ports` instead --
specific ports, any source, without opening every published port on the host.
For a trusted source that needs just one published port, use
`ufw_docker_allowed_source_ports` with `{port, sources}`; widening
`ufw_docker_allowed_sources` opens every published container port.

## Talos Kubernetes Pilot

For Talos VM, Kubernetes workload, Homepage cutover, or backup work, first read
`kubernetes/README.md` and `kubernetes/cluster/README.md`. Manage
infrastructure through `ansible/playbooks/talos-cluster/`; these manual
playbooks are separate from the all-host playbook and CI flows. Pin Kubernetes
container images to both a version and SHA digest.

Use kubectl's default kubeconfig and current context when they resolve to the
intended cluster. Before a cluster mutation, verify the API server and expected
node names; specify `--context` only when selecting a real alternate context.
Get Dave's explicit approval in the current conversation before rebooting any
Kubernetes worker or control-plane node. A runbook step that says a reboot is
required is not approval; explain the target, reason, expected workload impact,
and recovery checks, then wait for approval.
For gated multi-step work, verify each gate against live state. A failed gate
freezes that step: retain evidence, report the result, and leave completed steps
in place unless Dave explicitly authorizes a state reversal in the moment, or
the frozen state is actively harming workloads or data.

The Talos playbooks load Vault variables during syntax checking, so `just lint`
and `just run` need the Vault password. `ansible/vault-password.sh` (the
default `ANSIBLE_VAULT_PASSWORD_FILE`) reads it from the login keyring (macOS
Keychain, or KWallet on Linux), so it normally does not prompt. With no saved
copy it reads Bitwarden and needs Dave to unlock it on a terminal or start the session
with `BW_SESSION` set. Without a terminal (a background session) it opens a
password dialog on Dave's desktop (osascript on macOS, zenity on Linux): run
the command, then tell Dave the dialog is waiting. No prompt does not mean
approval: deploy only what Dave asked for. Wrap multi-step Vault work in one
`vault-password.sh --run` so he unlocks once. If it fails, ask Dave; never read
the password, the keyring, `bw`, or the vault contents some other way. Pass
`--vault-password-file` to manual playbooks too: encrypted group variables load
even when the play does not reference a secret.

- For Kubernetes behavior, use source charts, values, and policy YAML; check
  live resources for deployed state. Keep this file to non-obvious constraints
  instead of repeating configuration.
- When changing Homepage networking, verify a real widget/API call and the
  TrueNAS WebSocket; a dashboard-root request alone does not cover them.
- Talos enforces the cluster-wide Pod Security baseline. A sidecar needing
  `NET_ADMIN`, `NET_RAW`, or `/dev/net/tun` requires a separately reviewed
  policy exception.
- Renovate manages Talos patch pins in `kubernetes/cluster/vars.yaml` within
  the current minor, updating the version, ISO filename, and ISO SHA256
  together. This changes rebuild inputs only; it does not upgrade live nodes.
  For an OS upgrade, follow the Talos runbook, upgrade workers before the
  control plane, verify each node, then reconcile the pins and regenerate
  configs as directed there. Minor upgrades remain manual and must step through
  each minor.
- Headscale's `given_name` controls the MagicDNS label.
- Homepage's local PVCs and Pod are pinned to `k8s-w-1`. Proxmox VM backups
  cover those disks; an off-host etcd snapshot covers cluster state. Read the
  recovery constraints in the cluster README before restoring a VM.
- Before any Talos VM resize, update the node's desired `vcpu`, `memory_mib`,
  or `disk_gib` in `kubernetes/cluster/vars.yaml`; keep `allowed_memory_mib`
  aligned with the current and target memory sizes. Use the guarded resize
  playbook for the resource being changed. Proxmox sizing is not part of the
  generated Talos machine config. Control-plane memory changes require the
  dedicated playbook, its health/backup gates, and explicit reboot approval.
- cert-manager issues and renews the gateway wildcard certificates
  (`kubernetes/apps/cert-manager/README.md`); do not reissue them by hand.
- Render Kubernetes Secrets from Ansible Vault into protected temporary files
  through the apply playbook. Keep secret values out of Git and command output.
- A new application Secret from Vault is one entry in `app_secrets` in
  `ansible/playbooks/talos-cluster/app-secrets.yml`, not a new playbook.
- Alloy's Talos DaemonSet reads pod logs through the Kubernetes API with a
  node-local pod selector. It cannot read Talos node service logs.
- Loki's tailnet listener accepts only pushes and `/ready`; query Loki through
  Grafana or the in-cluster Service.
