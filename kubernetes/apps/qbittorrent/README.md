# qBittorrent

The production workload runs on `k8s-w-1`, using app-template and
LinuxServer qBittorrent 5.3.0. It currently has zero torrents. Torrent start
remains gated on peer ingress and the network safety review recorded in
[`qbittorrent-egress/README.md`](../qbittorrent-egress/README.md).
UPnP/NAT-PMP, DHT, PeX and LSD are disabled.

## Exposure and credentials

URL: `https://qbittorrent.tail.davegallant.ca`. Userspace Tailscale
forwards HTTPS to loopback Caddy, then WebUI port 8080. The Kubernetes
identity uses `tag:monitored`; Headscale member devices, including the
member-owned *arr identities, can reach it.

`provision.yml` materializes external Secrets with `no_log: true` and stdin,
using Ansible Vault. `qbittorrent_webui_password` is the PBKDF2 hash;
`qbittorrent_webui_login_password` is used only for login verification.
Neither credential is committed. The bootstrap Secret is copied only when
the config file is absent. The notification script is projected from a
Secret at mode 0644, and the repository malware script is projected at 0750.
The app runs as UID/GID 1000 with all capabilities dropped and a read-only
root filesystem. `/config`, `/mnt`, `/run`, and `/tmp` are explicit
writable mounts; `/scripts` is read-only.

Dracula is downloaded from pinned revision
`9020f6eb457087270179beb86d45914d434adb6b` during bootstrap. A marker prevents
re-downloading it on every restart.

## Storage and backups

Config uses a 1 GiB local-path PVC annotated `volumeType: local`. One NFS
RWX PV/PVC mounts the pool root `192.168.1.83:/mnt/pool` writable at `/mnt`,
like the *arr apps; downloads go to `/mnt/torrents`. Do not nest a separate
mount (or `subPath`) at `/mnt/torrents`: a cinema reboot makes its NFS handle
stale and downloads then fail with "Read-only file system". The tradeoff is
that qBittorrent can write to the media folders. NAS snapshots and offsite
protection cover downloads. Config and Caddy state are opted into Velero; NFS
and Tailscale identities are excluded. The tracked daily schedule runs at
04:40 UTC with a 336-hour TTL and excludes Secrets.

Namespace and NFS PV/PVC in `storage.yaml` are hand-applied external
resources, not Argo-owned. The chart resources use manual Argo sync without
prune or force.

## Provisioning

From the repository root, with the intended default kubeconfig:

```sh
ansible-playbook kubernetes/apps/qbittorrent/provision.yml \
  -i localhost, --vault-password-file ansible/.vault_pass
kubectl --context homelab apply -f kubernetes/apps/argocd/applications/qbittorrent.yaml
```

Keep the workload
pinned to w-1 unless local-volume recovery and relocation are explicitly
approved.

The gateway policy, deletion protections, monitor, packet evidence, and
remaining network risks are documented in
[`../qbittorrent-egress/README.md`](../qbittorrent-egress/README.md).
