# Gmail backup (gyb)

[Got Your Back](https://github.com/GAM-team/got-your-back) copies new Gmail to
TrueNAS every Saturday at 22:00 Toronto time. It replaced a manual LXC in
December 2026. Mail deleted in Gmail stays in the backup. Chats, Spam
and Trash are not included.

## Storage

Mail lives on TrueNAS in `/mnt/tank/dave/Gmail`: one `.eml` file per message in
`year/month/day` folders, and `msg-db.sqlite`, which maps messages to labels.
The NFS export admits only the two workers and maps every write to `dave`.
Velero does not cover it. TrueNAS snapshots do, and the nightly `dave` restic
job sends it off-site ([restic](../../../truenas/restic/README.md)).

SQLite is unsafe on NFS, so the image's wrapper
(`docker/gyb/gyb_backup.py`) runs gyb against a local copy of the database and
replaces the one on the NAS only after checking it, after each pass. A run that
is killed midway leaves the last checked database in place, and the next run
fetches the rest.

Gmail allows this project about 150 downloads a minute. gyb goes faster and
skips what Gmail refuses, so the wrapper runs it again each minute until nothing
is missing. To stay within the limit it does not refresh labels: each message
keeps the labels it had when it was first saved.

A run fails when gyb fails, when messages are still skipped after two passes
that save nothing, or when `msg-db.sqlite` is missing. That last check stops a
wrong or empty share from starting a new full backup. The Job retries once.

## Alert

Grafana's `gyb_backup_stale` rule notifies through Gotify when the last success
is older than 7 days 6 hours, or the CronJob is suspended or gone. A failed or
missed Saturday run therefore alerts early on Sunday, unless a manual run
succeeded since the previous Saturday. Start with the last Job:

```sh
kubectl -n gyb get jobs
kubectl -n gyb logs job/<job>
```

Run a backup now, but only when no other gyb Job is active: `Forbid` does not
cover manual Jobs, and two runs would write the same database.

```sh
kubectl -n gyb create job --from=cronjob/gyb gyb-manual-$(date +%s)
```

## Google login

The `gyb-credentials` Secret comes from Vault (`gyb_email`,
`gyb_client_secrets`, `gyb_token`). The login can only read Gmail
(`gmail.readonly`). Its client belongs to Google Cloud project
`gyb-project-7wk-xio-1vi` (number 18591996550); the `project_id` inside the
client file is wrong. Deleting that project ends the backups. Its app must be "In production": in "Testing",
Google expires logins after 7 days, and every weekly run would fail. Google
also expires a login that goes unused for 6 months, or when it is revoked at
<https://myaccount.google.com/connections>.

To make a new login, put `client_secrets.json` in an empty directory and work
there. gyb 1.97 cannot complete a login on Linux
([upstream issue](https://github.com/GAM-team/got-your-back/issues/558)), so
unpack the 1.95 release beside it. Backups are not affected.

```sh
curl -LO https://github.com/GAM-team/got-your-back/releases/download/v1.95/gyb-1.95-linux-x86_64-glibc2.35.tar.xz
echo "e38d6fbf875d6775e4335dbe6a60744ecffe0c1c97a04c59c31c5f52b52eaff4  gyb-1.95-linux-x86_64-glibc2.35.tar.xz" | sha256sum -c
tar xf gyb-1.95-linux-x86_64-glibc2.35.tar.xz
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD:/config" \
  --tmpfs /tmp:exec --entrypoint /config/gyb/gyb \
  ghcr.io/davegallant/homelab-gyb:1.97-4 \
  --email <address> --action count --config-folder /config
```

In the menu enter `1`, `5`, `6`, then `7`, so that only "Gmail Backup Only" is
selected. On Google's page tick the box for viewing email; it starts unticked.
The browser then fails to load a `127.0.0.1` page: paste its address into the
terminal.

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
`gyb` Application. Increase the `-4` suffix when only the wrapper or base image changes.

Renovate ignores `docker/gyb/Dockerfile`, because a new Python alone is not worth
a rebuild. Update the `python` tag and digest there whenever you rebuild.
