# Forgejo production

Public Forgejo runs on Kubernetes following the successful 2026-10-25
cutover. Forgejo runs one pod, with Newt as a sidecar container in that pod. The LXC
Forgejo server and Newt connector are stopped; their data is retained.
Resolve service failures in Kubernetes. Do not restart the LXC services or
reverse the cutover without Dave's explicit authorization.

## Runtime

- Official Forgejo chart (version pinned in the Argo CD Application), Forgejo 17.0.1 rootless image pinned by digest.
- Forgejo and its init containers run as UID/GID 1000 with privilege escalation
  disabled, all capabilities dropped, RuntimeDefault seccomp, and a read-only
  root filesystem. The namespace enforces Restricted Pod Security.
- SQLite: `/data/gitea/gitea.db`; PostgreSQL HA and Redis Cluster disabled.
- Repository root: `/data/git/repositories`.
- `FORGEJO_WORK_DIR=/data/gitea` matches the copied configuration's
  `WORK_PATH` and is supplied to the application and chart init containers.
- `/data` uses the 5 GiB `forgejo-data-local` PVC on `k8s-w-1`.
  It was created with `volumeType: local`; the provisioned PV is type
  `local`, with a `Retain` reclaim policy. SQLite remains on local storage.
- [Public Forgejo](https://forgejo.davegallant.ca) uses the existing
  Pangolin Newt identity. The Newt sidecar in the Forgejo pod connects to the
  same-namespace `forgejo:3000` Service; the Cilium egress policy covers the pod.
- Git operations use HTTPS publicly; Git-over-SSH is tailnet-only (2026-11-04).
- The embedded SSH server listens on 2222 (rootless, UID 1000). It is reached
  only via the tailnet-gateway fronting node on 2222, which forwards directly
  to forgejo-ssh. It is NOT exposed via Pangolin. On a tailnet Mac, use an
  SSH config entry mapping forgejo.davegallant.ca to
  tailnet-gateway.tail.davegallant.ca:2222, then clone as
  git@forgejo.davegallant.ca:user/repo.git.
- The Forgejo server egress policy allows repository mirror traffic only to
  `github.com`, `git.ryujinx.app`, and `codeberg.org` (including GitHub
  subdomains) over TCP 443. Add a host only when a failed mirror and Hubble
  event establish the dependency.
- `forgejo-external` and `forgejo-newt-external` are provisioned outside
  Argo CD from Vault. Keep secret values out of Git and command output.
- The Forgejo admin credential is stored in Ansible Vault and provisioned by
  `ansible/playbooks/talos-cluster/app-secrets.yml` as
  `forgejo-admin-external`. The chart applies that value to the admin account
  on pod recreation; retrieve it through the Vault workflow when needed.
- Host and Docker runners remain on the LXC; migrating the Forgejo server
  did not migrate its runners. Ansible workflows use the `tailscale` label
  and Docker workflows use `docker`.

## Storage and recovery

Read [the storage rules](../../STORAGE.md) and
[backup recovery guidance](../../BACKUPS.md) before changing volumes.
Verify a fresh backup includes a completed data PodVolumeBackup with nonzero
bytes. Inspect active claims and retained migration objects before cleanup;
never overwrite newer Kubernetes writes with a historical source copy.
Do not restart a source service without explicit authorization.
