# Anki Dashboard

[Anki Dashboard](https://github.com/davegallant/anki-dashboard) is Anki in the
browser: a deck list, Anki-style review, a settings page, and optional daily
Gotify reminders. Every account is an Anki sync account on the in-cluster
[Anki sync server](../anki/values.production.yaml). The app signs in with
those credentials and syncs each account's collection and media through it, so
a review here shows up in desktop Anki and AnkiDroid after their next sync.

It replaced `ed` (namespace `ed`, `ed.davegallant.ca`), the same app before
its rename. Kids' courses, dashboards and bundled decks are gone. Collections
were not changed.

## Exposure

`https://anki.davegallant.ca` is shared with the sync server. Anki clients
keep `https://anki.davegallant.ca/` as their sync URL.

| Path | Backend |
|---|---|
| `/sync/…`, `/msync/…`, `/health` | sync server, `anki` Service `:8080` |
| everything else (`/`, `/login`, `/settings`, `/study/…`, `/api/…`, `/static/…`, `/media/…`, `/healthz`) | Anki Dashboard, `anki-dashboard` Service `:8000` |

These are the only routes the sync server registers (`/sync` and `/msync`
nests plus `/health` in upstream `rslib/src/sync/http_server`), so nothing
collides.

- **Pangolin** (by hand in the UI): the `anki.davegallant.ca` resource has
  targets on two Newt sites. On site `anki`, `127.0.0.1:8080` with paths
  `/sync/` (prefix), `/msync/` (prefix) and `/health` (exact; a prefix would also catch the dashboard's `/healthz`). On site
  `anki-dashboard`, `127.0.0.1:8000` with no path, as the catch-all. Each Newt
  sidecar reaches only its own pod over localhost, so no cross-namespace
  policy is involved. Pangolin authentication stays off because Anki clients
  cannot pass it. The app's own sign-in, against the sync server, is the gate.
- **LAN gateway**: the `anki` entry in
  `kubernetes/apps/lan-gateway/chart/values.yaml` carries the same `paths`.
  The `anki-dashboard` entry shares its hostname and takes the rest. Keep the
  two path lists in step.
- **Gatus**: `anki` checks `/health` (sync server). `anki-dashboard` checks
  `/healthz` and requires the body `ok`.
- `ed.davegallant.ca` is a 301 to the same path on `anki.davegallant.ca`. A
  Traefik router in `ansible/playbooks/vps/dynamic_config.yml.j2` handles it,
  not a Pangolin resource. Remove the router and the `ed` A record in dave/dns
  (`dnsconfig.js`) when the old name is no longer needed.

## Dependencies and network policy

- `ANKI_DASHBOARD_SYNC_ENDPOINT` is the `anki` Service
  (`anki.anki.svc.cluster.local:8080`, trailing slash required). The default-deny
  policy here allows egress to the anki pods on 8080. anki's default-deny
  accepts ingress from these pods on 8080.
- Reminders (through Apprise) POST to `https://gotify.davegallant.ca/message`. The policy allows
  `gotify.davegallant.ca` on 443 by FQDN. Cluster DNS answers with Gotify's LAN
  address, `192.168.1.100`, which is excepted from the LAN deny.
- The only other egress is DNS and the Newt tunnel to the Pangolin VPS.

## Secrets

Created from Vault by
`just run talos-cluster/app-secrets -e app_secrets_only=anki-dashboard`:

| Secret | Vault variables |
|---|---|
| `anki-dashboard-app` | `anki_dashboard_secret_key` (`ANKI_DASHBOARD_SECRET_KEY`, a Fernet key), `anki_dashboard_gotify_token` (`ANKI_DASHBOARD_GOTIFY_TOKEN`) |
| `anki-dashboard-newt-external` | `pangolin_endpoint`, `anki_dashboard_newt_id`, `anki_dashboard_newt_secret` |

`ANKI_DASHBOARD_SECRET_KEY` encrypts the stored sync keys and signs sessions.
Changing it signs everyone out and they must sign in again, so keep it stable.
It carries the value ed used. No pull secret: the image is public.

Sync accounts are `anki_sync_user<n>` in the `anki-sync-users` Secret
(`SYNC_USER<n>=<user>:<pbkdf2-sha256 PHC hash>`). After changing that Secret,
restart the sync server: `kubectl -n anki rollout restart deploy/anki`.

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
- `/data` holds `profiles/<user>/` (collection, media, stored sync key) on a
  5Gi `local-path` PVC annotated `volumeType: local`.
- Velero `anki-dashboard-daily` backs up the namespace at 05:25 UTC (336h
  retention, Secrets excluded). The data can also be rebuilt by signing in
  again, because the sync server holds every collection. Sign-in is a full
  download, so a copy with unsynced reviews must sync before it is discarded.

## Deploy

1. `kubectl apply -f kubernetes/apps/anki-dashboard/namespace.yaml`;
   `kubectl apply -f kubernetes/apps/argocd/project.yaml -f kubernetes/apps/argocd/project-lan-gateway.yaml`.
2. Create the Newt site `anki-dashboard` in Pangolin, then add the Vault
   variables above.
3. `just run talos-cluster/app-secrets -e app_secrets_only=anki-dashboard`.
4. Push, sync `argocd`, then review and sync `anki` (policy),
   `anki-dashboard` and `velero-schedules`.
5. Add the Pangolin targets (above), then sync `lan-gateway`.
6. Run the Gatus playbook.
7. Verify `/healthz`, a sign-in that lists the account's decks, and a desktop
   Anki sync against `https://anki.davegallant.ca/` from both the LAN and
   outside it. Then confirm an `anki-dashboard-daily` backup completed with a
   nonzero data PodVolumeBackup.
