# Gmail backup (gyb)

[Got Your Back](https://github.com/GAM-team/got-your-back) copies new Gmail to
TrueNAS every Saturday at 22:00 Toronto time. It replaced a manual LXC in
December 2026. Mail deleted in Gmail stays in the backup. Chats are not
included.

## Storage

Mail lives on TrueNAS in `/mnt/tank/dave/Gmail`: one `.eml` file per message in
`year/month/day` folders, and `msg-db.sqlite`, which maps messages to labels.
The NFS export admits only the two workers and maps every write to `dave`.
Velero does not cover it. TrueNAS snapshots do, and the nightly `dave` restic
job sends it off-site ([restic](../../../truenas/restic/README.md)).

SQLite is unsafe on NFS, so the image's wrapper
(`docker/gyb/gyb_backup.py`) runs gyb against a local copy of the database and
replaces the one on the NAS only after checking it. A run that is killed midway
leaves the old database in place, and the next run fetches those messages
again.

A run fails when gyb fails, when any message was skipped (gyb itself reports
success then), or when `msg-db.sqlite` is missing. That last check stops a
wrong or empty share from starting a new full backup. The Job retries once.

## Alert

Grafana's `gyb_backup_stale` rule notifies through Gotify when the last success
is older than 7 days 6 hours, or the CronJob is suspended or gone. A failed or
missed Saturday run therefore alerts early on Sunday. Start with the last Job:

```sh
kubectl -n gyb get jobs
kubectl -n gyb logs job/<job>
```

Run a backup now:

```sh
kubectl -n gyb create job --from=cronjob/gyb gyb-manual-$(date +%s)
```

## Google login

The `gyb-credentials` Secret comes from Vault (`gyb_email`,
`gyb_client_secrets`, `gyb_token`). The login can only read Gmail
(`gmail.readonly`). Its Google Cloud app must be "In production": in "Testing",
Google expires logins after 7 days, and every weekly run would fail. Google
also expires a login that goes unused for 6 months, or when it is revoked at
<https://myaccount.google.com/connections>.

To make a new login, put `client_secrets.json` in an empty directory and run
gyb there. Choose only option 1, "Gmail Backup Only":

```sh
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD:/config" \
  --tmpfs /tmp --entrypoint /opt/gyb/gyb \
  ghcr.io/davegallant/homelab-gyb:1.97-1 \
  --email <address> --action count --config-folder /config
```

Save the resulting `<address>.cfg` as `gyb_token` with `just vault` ("Read it
from a file"), delete the directory, then apply it:

```sh
just run talos-cluster/app-secrets -e app_secrets_only=gyb
```

## Reading and restoring mail

Any mail client opens the `.eml` files. To put mail back into Gmail, copy the
folder off the NAS and run gyb with `--action restore --local-folder <copy>`.
That needs a separate login with write access (option 0), because the backup
login is read-only.

## Setup and updates

`storage.yaml` and `namespace.yaml` are applied by hand, so an Argo CD change
can never remove the volume:

```sh
kubectl apply -f kubernetes/apps/gyb/namespace.yaml -f kubernetes/apps/gyb/storage.yaml
```

To update gyb, change its version and checksum in `docker/gyb/Dockerfile` and
the tag in the `publish-gyb` recipe, run `just publish-gyb`, then set the new
tag and digest in `values.production.yaml` and `chart/values.yaml` and sync the
`gyb` Application. Increase the `-1` suffix when only the wrapper changes.
