# ed

ed is the family learning web app from
[anki-dashboard](https://github.com/davegallant/anki-dashboard): a WaniKani
dashboard for parents, and School Kanji and Times Tables study for the kids.
Every account is an Anki sync account on the in-cluster
[Anki sync server](../anki/values.production.yaml); ed signs in with those
credentials and syncs each account's collection and media through it.

## Exposure

`https://ed.davegallant.ca` is public through Pangolin via the Newt sidecar.
Gatus checks `/healthz` and requires the body `ok`.

ed is `excluded` from the LAN gateway. The Cloudflare A record is in
`pangolin_public_dns_records` in `ansible/playbooks/vps/main.yml`.

Pangolin setup (by hand in the Pangolin UI): a Newt site `ed`, and an HTTP
resource `ed.davegallant.ca` on that site targeting `127.0.0.1:8000`, with
a rule `Path /healthz → Bypass Auth`.

## Dependencies and network policy

- `KK_SYNC_ENDPOINT` is the `anki` Service (`anki.anki.svc.cluster.local:8080`,
  trailing slash required). The ed default-deny policy allows egress to the
  anki pods on 8080; anki's default-deny accepts ingress from ed pods on 8080.
- Reminders POST to `https://gotify.davegallant.ca/message`. The policy allows
  `gotify.davegallant.ca` on 443 by FQDN (cluster DNS answers with Gotify's
  LAN address, `192.168.1.100`, excepted from the LAN deny).
- No other egress besides DNS and the Newt tunnel to the Pangolin VPS.

## Secrets

Created from Vault by `just run talos-cluster/app-secrets -e app_secrets_only=ed`:

| Secret | Vault variables |
|---|---|
| `ed-app` | `ed_secret_key` (`KK_SECRET_KEY`, a Fernet key), `ed_gotify_token` (`KK_GOTIFY_TOKEN`) |
| `ed-newt-external` | `pangolin_endpoint`, `ed_newt_id`, `ed_newt_secret` |
| `ed-registry-external` | `arca_registry_read_token` (account-wide Forgejo `read:package`) |

`KK_SECRET_KEY` encrypts the stored sync keys and signs sessions; changing it
signs everyone out and they must sign in again. Keep it stable.

Accounts: any account may remove courses and delete decks, and add a shared
Anki deck on the Settings page (`/settings`) from a direct `.apkg` link or a
file upload (`KK_IMPORT_MAX_MB`, default 500; temp files under
`/data/imports`). The kids'
sync accounts `hannah` and `emily` are `anki_sync_user2`/`anki_sync_user3` in
the `anki-sync-users` Secret (`SYNC_USER<n>=<user>:<pbkdf2-sha256 PHC hash>`).
After changing that Secret, restart the sync server:
`kubectl -n anki rollout restart deploy/anki`.

## Reminders

A daily Gotify notification listing waiting reviews and lessons for each
account in `KK_REMIND_USERS` (only `dave`; it must have signed in to ed), at `KK_REMIND_AT` (`18:00`, comma-separated
allowed) in `KK_TZ` (`America/Toronto`). Nothing is sent when nothing is waiting. Tapping it opens `KK_PUBLIC_URL`.
Reminders stay off unless `KK_GOTIFY_URL`, `KK_GOTIFY_TOKEN` and
`KK_REMIND_USERS` are all set; on start the pod logs
`reminders for dave at 18:00 America/Toronto`. `ed_gotify_token` is ed's own
Gotify application (Gotify UI → Apps → `ed`). After rotating it, rerun the
app-secrets playbook for `ed` and restart the Deployment.

## Image

`forgejo.davegallant.ca/dave/ed`, private, built and pushed by
`tools/publish-image.sh` in anki-dashboard and tagged with its commit SHA.
Renovate ignores it; bump the tag and digest by hand.

## Runtime and storage

- One replica, `Recreate`: collections stay open in-process; never run two.
- UID/GID 1000, read-only root filesystem, all capabilities dropped,
  `RuntimeDefault` seccomp; `/tmp` is an emptyDir (`HOME=/tmp`).
- `/data` (profiles, collections, synced media) is a 5Gi `local-path` PVC
  annotated `volumeType: local`. The parent's media is about 200 MB.
- Velero `ed-daily` backs up the namespace at 05:20 UTC (336h retention,
  Secrets excluded). The data can also be rebuilt by signing in again, since
  the sync server holds every collection.

## Deploy

1. `kubectl apply -f kubernetes/apps/ed/namespace.yaml`;
   `kubectl apply -f kubernetes/apps/argocd/project.yaml`.
2. Create the Pangolin site and resource (above); add the Vault variables.
3. `just run talos-cluster/app-secrets -e app_secrets_only=ed,anki`, then
   restart the anki Deployment.
4. Push, sync `argocd`, review and sync `anki` (policy) and `ed`, then
   `velero-schedules`.
5. Run the VPS playbook for the DNS record and the Gatus playbook.
6. Verify `/healthz`, a parent sign-in (WaniKani dashboard), a kid sign-in
   (School Kanji and Times Tables tabs), and a completed `ed-daily` backup with
   a nonzero data PodVolumeBackup.
