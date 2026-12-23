# Immich on Kubernetes

Production runs on `k8s-w-2` at the tailnet-only URL
`https://immich.tail.davegallant.ca`, through the shared tailnet Gateway to the
`immich` Service on port 2283.
Homepage and Gatus use the original hostname.

One Recreate pod contains Immich server, CPU machine learning, Valkey, and
Postgres. The server requests the worker's Intel GPU, and the restored
production configuration uses QSV. This is a single failure domain; Postgres
is in-pod and server/ML cannot scale independently. Jellyfin uses a different
host GPU. Machine learning reuses the local model-cache claim from the test.
The server has a read-only root filesystem with explicit `/tmp` and library
mounts. Keep PostgreSQL's root filesystem writable: its pinned image entrypoint
copies configuration into `/etc/postgresql/postgresql.conf` during startup.

`production-storage.yaml` defines a retained NFS PV for the existing TrueNAS
library and an annotated local-path PostgreSQL PVC. The NAS export allows the
original client and `k8s-w-2`; its mapall identity owns the library files.
The original library path inside the server container is retained. Postgres
is local to `k8s-w-2`, not NFS; losing that node requires database recovery.
`ansible/playbooks/talos-cluster/app-secrets.yml` provisions the production
database credentials from Ansible Vault as the `immich-production-external` Secret.

For backup scope and timing, inspect the production chart and central
[Schedule inventory](../velero-schedules/). Verify a successful PostgreSQL dump
hook and completed nonzero PodVolumeBackup, then rehearse restore. A one-off
backup does not prove scheduled or off-site coverage. Verify NAS library
snapshots, off-site copies and cloud-sync success separately; library data is
excluded from Velero.

Never start a second PostgreSQL on the production claim; use an isolated claim
for restore rehearsals.
