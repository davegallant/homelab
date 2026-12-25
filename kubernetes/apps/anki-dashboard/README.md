# Anki Dashboard

[Anki Dashboard](https://github.com/davegallant/anki-dashboard) is Anki in the
browser: a deck list, Anki-style review, a settings page, and optional daily
Gotify reminders. The same container runs Anki's official sync server, which
desktop Anki and AnkiDroid use. Every website account is a sync account: the app
signs in and syncs through its own server, so a review here shows up on the
devices after their next sync.

> **TODO, on or after 2027-01-07:** delete the old, stopped `anki` app. See
> [CUTOVER.md](CUTOVER.md).

It replaced `ed` (namespace `ed`, `ed.davegallant.ca`), the same app before
its rename. Kids' courses, dashboards and bundled decks are gone. Collections
were not changed.

## Exposure

One pod serves everything on `https://anki.davegallant.ca`, port 8000. Anki
clients use `https://anki.davegallant.ca/` as their sync URL; the app passes
`/sync/…` and `/msync/…` to the sync server, which listens only on localhost.

- **Pangolin** (by hand in the UI): the `anki.davegallant.ca` resource has one
  target, `127.0.0.1:8000` on Newt site `anki-dashboard`, with no path.
  Pangolin authentication stays off because Anki clients cannot pass it. The
  app's own sign-in is the gate. Five wrong passwords block new device
  sign-ins for five minutes; devices already signed in keep syncing.
- **LAN gateway**: the `anki-dashboard` entry in
  `kubernetes/apps/lan-gateway/chart/values.yaml`.
- **Gatus**: `anki-dashboard` checks `/healthz` and requires the body `ok`. It
  answers 503 when the sync server keeps crashing. The sync server's own
  `/health` is not served.

## Network policy

- Reminders (through Apprise) POST to `https://gotify.davegallant.ca/message`. The policy allows
  `gotify.davegallant.ca` on 443 by FQDN. Cluster DNS answers with Gotify's LAN
  address, `192.168.1.100`, which is excepted from the LAN deny.
- The only other egress is DNS and the Newt tunnel to the Pangolin VPS.

## Secrets

Created from Vault by
`just run talos-cluster/app-secrets -e app_secrets_only=anki-dashboard`:

| Secret | Vault variables |
|---|---|
| `anki-dashboard-app` | `anki_dashboard_secret_key` (`ANKI_DASHBOARD_SECRET_KEY`, a Fernet key), `anki_dashboard_gotify_token` (`ANKI_DASHBOARD_GOTIFY_TOKEN`), `anki_sync_user1` to `anki_sync_user3` (joined into `ANKI_DASHBOARD_SYNC_USERS`) |
| `anki-dashboard-newt-external` | `pangolin_endpoint`, `anki_dashboard_newt_id`, `anki_dashboard_newt_secret` |

`ANKI_DASHBOARD_SECRET_KEY` encrypts the stored sync keys and signs sessions.
Changing it signs everyone out and they must sign in again, so keep it stable.
It carries the value ed used. No pull secret: the image is public.

Sync accounts are `anki_sync_user<n>`, each `<user>:<pbkdf2-sha256 PHC hash>`
(make a hash with `python -m server.hashpw` in the image). Device sign-in keys
are derived from the username and the hash, so changing either signs that
account out on every device, even if the password is the same. After a change,
rerun the playbook and restart the Deployment.

Any account can add a shared Anki deck on the Settings page (`/settings`),
either from a direct `.apkg` link or as a file upload
(`ANKI_DASHBOARD_IMPORT_MAX_MB`, default 500; temp files go under
`/data/imports`).

## Reminders

A daily Gotify notification lists the waiting reviews for each account in
`ANKI_DASHBOARD_REMIND_USERS` (only `dave`, who must have signed in here). It
is sent at `ANKI_DASHBOARD_REMIND_AT` (`18:00`; comma-separated times are
allowed) in `ANKI_DASHBOARD_TZ` (`America/Toronto`; the app defaults to UTC).
Nothing is sent when no reviews are waiting. The message text ends with a link
to the dashboard, `ANKI_DASHBOARD_PUBLIC_URL` (`https://anki.davegallant.ca/`);
tapping the notification itself no longer opens it.

Reminders go through [Apprise](https://github.com/caronc/apprise) and stay off
unless `ANKI_DASHBOARD_NOTIFY_URLS` and `ANKI_DASHBOARD_REMIND_USERS` are both
set. The address is
`gotifys://gotify.davegallant.ca/$(ANKI_DASHBOARD_GOTIFY_TOKEN)`: the app no
longer reads `ANKI_DASHBOARD_GOTIFY_TOKEN` itself, but Kubernetes expands it
from the `anki-dashboard-app` Secret into the address. On start the pod logs
`reminders for dave at 18:00 America/Toronto`. The token is a Gotify
application token (Gotify UI → Apps). After rotating it, rerun the app-secrets
playbook for `anki-dashboard` and restart the Deployment.

## Image

`ghcr.io/davegallant/anki-dashboard` is public, built for amd64 and arm64 by
the app repo's CI. Every push to main publishes `latest` and the short commit
SHA. Pin the SHA tag plus the index digest. Renovate ignores the image (SHA
tags have no order), so bump the tag and digest by hand:
`docker buildx imagetools inspect ghcr.io/davegallant/anki-dashboard:<sha>`.

## Runtime and storage

- One replica with `Recreate`: collections stay open in-process, so never run
  two.
- UID/GID 1000, read-only root filesystem, all capabilities dropped,
  `RuntimeDefault` seccomp. `/tmp` is an emptyDir (`HOME=/tmp`).
- `/data` is a 5Gi `local-path` PVC annotated `volumeType: local`. local-path
  does not enforce the size.
  - `sync/<user>/`: the sync server's collection and media (upstream's
    `SYNC_BASE` layout).
  - `profiles/<user>/`: the website's own copy, and its stored sync key.
- Velero `anki-dashboard-daily` backs up the namespace at 05:25 UTC (336h
  retention, Secrets excluded). **It is the only server-side backup of
  everyone's collections**: `sync/` cannot be rebuilt from anything else here.
  `profiles/` can be, by signing in again, but that is a full download, so a
  copy with unsynced reviews must sync first.
- The `anki` version in the image is also the sync server's version. Keep it at
  or above the clients' version, and take a backup before upgrading: an older
  version may not open newer data.
- If a device is offered a full sync (upload or download) after a change here,
  stop and investigate before choosing: one side is about to be overwritten.

## Deploy

1. `kubectl apply -f kubernetes/apps/anki-dashboard/namespace.yaml`;
   `kubectl apply -f kubernetes/apps/argocd/project.yaml -f kubernetes/apps/argocd/project-lan-gateway.yaml`.
2. Create the Newt site `anki-dashboard` in Pangolin, then add the Vault
   variables above.
3. `just run talos-cluster/app-secrets -e app_secrets_only=anki-dashboard`.
4. Push, sync `argocd`, then review and sync `anki-dashboard` and
   `velero-schedules`.
5. Add the Pangolin target (above), then sync `lan-gateway`.
6. Run the Gatus playbook.
7. Verify `/healthz`, a sign-in that lists the account's decks, and a desktop
   Anki sync against `https://anki.davegallant.ca/` from both the LAN and
   outside it. Then confirm an `anki-dashboard-daily` backup completed with a
   nonzero data PodVolumeBackup.
