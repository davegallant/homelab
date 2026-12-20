# Vaultwarden

Shared password manager for Dave and Saori: one vault, built-in TOTP, and
organization collections, at $0 recurring. Bitwarden clients sync through
Pangolin from anywhere. They keep an encrypted offline copy, so the vault still
unlocks when the server is unreachable.

The public hostname is deliberately absent from Git. It lives in Ansible Vault
as `vaultwarden_domain`; `just edit-secrets` shows it. Everything below calls
it `$DOMAIN`. Pangolin's per-host Let's Encrypt certificates are published in
Certificate Transparency logs, so the name is discoverable there anyway: this
keeps it out of the repository, not secret.

## Architecture

```mermaid
flowchart LR
    client["Bitwarden clients<br/>(phones, browser, desktop)"]
    vps["VPS: Traefik + Pangolin<br/>TLS, HTTP->HTTPS"]
    subgraph pod["Pod vaultwarden (k8s-w-1)"]
        newt["newt"]
        proxy["proxy (Caddy) :8080<br/>/admin -> 403, HSTS,<br/>X-Real-IP from trusted XFF"]
        vw["vaultwarden 127.0.0.1:8000"]
        snap["db-snapshot<br/>hourly SQLite backup"]
    end
    pvc[("PVC vaultwarden-data<br/>local-path, volumeType: local")]
    guardian["guardian CronJob (10 min)<br/>+ PostSync verify Job"]
    velero["Velero 03:05 UTC<br/>Kopia (encrypted) -> Garage"]
    drive["restic (encrypted)<br/>-> Google Drive"]

    client -->|HTTPS| vps -->|WireGuard tunnel| newt -->|loopback| proxy --> vw
    vw --- pvc
    snap --- pvc
    guardian -->|health checks| proxy
    guardian -->|rollback patch| pod
    pvc --> velero --> drive
```

- **One listener.** Vaultwarden binds loopback only. The proxy container is
  the pod's only network listener. Newt, the guardian and the drill all go
  through it; `/admin` is answered with 403 there, whatever the source.
- **Client IPs.** Pangolin's Traefik replaces any client-supplied
  `X-Forwarded-For` (it trusts no upstream). The proxy trusts that header only
  on loopback connections (Newt), then sets `X-Real-IP`, which Vaultwarden
  reads (`IP_HEADER`). A spoofed header from any other source is ignored.
- **Containment.** CiliumNetworkPolicy `vaultwarden` allows ingress only from
  the guardian. Egress is limited to cluster DNS and the Pangolin VPS address
  (Newt), and RFC 1918, CGNAT/tailnet, link-local/metadata, loopback and IPv6
  ULA/link-local are explicitly denied. Icon downloads are disabled
  (`DISABLE_ICON_DOWNLOAD`, `ICON_CACHE_TTL=0`), and
  `HTTP_REQUEST_BLOCK_NON_GLOBAL_IPS` stays on. The guardian (not the
  Vaultwarden pod) may also reach Gotify's LAN address on 443, because cluster
  DNS answers `gotify.davegallant.ca` with it. `ICON_BLACKLIST_NON_GLOBAL_IPS`
  no longer exists in 1.37.x. No SMTP or push relay is configured. If the VPS
  address changes, update `newt.pangolinCidr`.
- **Pod hardening.** Every container is non-root (uid 1000), with a read-only
  root filesystem, all capabilities dropped and no privilege escalation, under
  `restricted` Pod Security. The pod mounts no service-account token, and each
  container has resource limits. The pod sees only its own Secrets:
  `DOMAIN`, the bootstrap admin hash and the Newt credentials.

## Placement

Vaultwarden runs on the Talos cluster rather than in an LXC. That is where
this repository's whole public-app pattern lives: Argo CD apps with an in-pod
Newt sidecar, `local-path` volumes with `volumeType: local`, Velero to Garage
with an off-site restic copy, backup-watchdog proof, Renovate digest pins and
Foreman's merge-and-sync. Running it inside the cluster's blast radius is
acceptable for a vault because the clients carry an encrypted offline copy.
A cluster outage blocks sync and new logins, not unlock or autofill. A total
loss restores from Velero, or from the Proxmox VM backup of the k8s-w-1 disk.
An LXC would have needed a new backup path, new update tooling and new
monitoring, to protect a small, rarely written SQLite file.

## Configuration

Configuration is environment-only: the `vaultwarden-env` ConfigMap plus
`DOMAIN` from `vaultwarden-runtime-external`. Every name was checked against
the 1.37.x `.env.template`.

**The `config.json` trap.** Settings saved on the admin page are written to
`/data/config.json` and override environment variables. A stale file could
silently re-open signups. The initContainer therefore moves any `config.json`
into `/data/backups/quarantine/` on every start and logs a warning. Never save
settings in the admin page: change Git instead.

| Setting | Value | Why |
|---|---|---|
| `SIGNUPS_ALLOWED` | `false` from the first start | Accounts come only from invitations |
| `INVITATIONS_ALLOWED` | `true` during bootstrap, then `false` | See "After bootstrap" |
| `ADMIN_TOKEN` | Argon2id PHC hash, bootstrap only | From Vault (`vaultwarden_admin_token`) |
| `PASSWORD_HINTS_ALLOWED` | `false` | No hints stored |
| `LOGIN_RATELIMIT_*` | 5 attempts burst, 1 per 60 s | Default burst is 10 |
| `ADMIN_RATELIMIT_*` | 3 burst, 1 per 300 s | Defaults, set explicitly |
| `ORG_EVENTS_ENABLED` | `true` | Organization audit log |

## Updates: Git is the source of truth

The image is pinned by tag and digest in `chart/values.yaml`; Renovate opens a
PR as soon as a release is published. Foreman reviews it, merges low-risk
updates during its merge window, syncs this app, and waits for Synced/Healthy.
Nothing pulls images outside Git. The guardrails around that path:

1. **Backup first.** The Deployment uses the Recreate strategy, so the old pod
   has exited before the new one starts. The `prepare` initContainer then
   copies `db.sqlite3` (+WAL/SHM) and `rsa_key.pem` to
   `/data/backups/pre-start/<UTC time>/`, tagged with the image about to run
   (10 kept).
2. **Health gate.** The PostSync Job `vaultwarden-verify` must pass every
   check within 5 minutes, or the sync fails. Foreman then labels the PR
   deploy-failed and sends a Gotify alert. The checks: web vault HTML,
   `/api/version` matching the pinned tag, `/api/config` vault URL matching
   `DOMAIN`, the login endpoint (`prelogin`), `/api/sync` answering 401,
   `/admin` answering 403 through the proxy, and the signup probe rejected.
   A crash-looping update turns the Deployment Degraded (300 s progress
   deadline), which also fails the sync.
3. **Rollback.** The guardian CronJob runs the same checks every 10 minutes
   and records the last image that passed (`vaultwarden-guardian-state`).
   If a new image fails two runs in a row, the guardian patches the live
   Deployment back to the last good image. It also tells the initContainer to
   restore the pre-start snapshot that the failing version started from.
   Schema migrations are forward-only, so the old binary needs the old
   database. The failed version's database is moved to
   `/data/backups/rolled-back/`, never deleted. The guardian rolls back once
   per image; a second failure only alerts.
4. **Alerts (Gotify, `vaultwarden_gotify_token`).**

   | Event | Priority |
   |---|---|
   | Update passed checks | 5 |
   | Rolled back | 8 |
   | Last good image failing for 30 minutes | 8, repeats at most every 6 h |
   | Newer release older than 7 days | 5, daily |
   | Release mentioning security/CVE/GHSA not applied within 24 h | 8, every 12 h |

After a rollback, Argo CD shows `vaultwarden` OutOfSync. Foreman then refuses
to merge further Vaultwarden PRs, which acts as the freeze. Revert or pin the
version in Git, sync, and confirm the guardian records the image as good. To
reproduce a rollback by hand, inspect the snapshots first:

```bash
kubectl -n vaultwarden exec deploy/vaultwarden -c vaultwarden -- ls -l /data/backups/pre-start /data/backups/rolled-back
kubectl -n vaultwarden get configmap vaultwarden-guardian-state -o yaml
kubectl -n vaultwarden create job --from=cronjob/vaultwarden-guardian guardian-manual
```

## Backups and restore

| Layer | What | Where | Encrypted |
|---|---|---|---|
| Pre-start snapshot | DB + RSA key before each start | PVC `backups/pre-start` | Vault data is client-encrypted |
| Hourly snapshot | `vaultwarden backup` (consistent SQLite copy), 48 kept | PVC `backups/hourly` | same |
| Velero `vaultwarden-daily` | Whole PVC (DB, `rsa_key.pem`, attachments, sends, snapshots), 14 days | Garage on TrueNAS | Kopia repository encryption, before data leaves the node |
| Off-site | Garage bucket | Google Drive via TrueNAS restic | restic |

The pod holds no backup credentials: Velero's node agent reads the volume, and
the Garage keys live only in the `velero` namespace. A compromised Vaultwarden
can neither read nor delete backups. Velero excludes Secrets: recreate them
with `just run talos-cluster/app-secrets -e app_secrets_only=vaultwarden`. backup-watchdog alerts if the
daily backup is missing, stale, or has no non-zero PodVolumeBackup.

**Restore drill** (non-destructive, into `vaultwarden-drill`):

```bash
kubernetes/apps/vaultwarden/restore-drill.sh            # backup, restore, compare, health-check
kubernetes/apps/vaultwarden/restore-drill.sh --cleanup  # remove the drill namespace and its PV
```

The drill writes a random canary file and records sha256 of every file under
`/data` before and after an on-demand Velero backup. It then restores into the
scratch namespace without the Newt container or admin token and compares every
file. The DB is compared through the scratch pod's pre-start copy, taken before
Vaultwarden opened it. Finally it checks `/alive`, `/api/version` and
`/api/config` on the scratch instance.

**Production restore from Velero:** scale `vaultwarden` to 0, then restore the
namespace from a `vaultwarden-daily` backup as in
[BACKUPS.md](../../BACKUPS.md). Recreate Secrets, sync, and run the verify
checks. **In-place DB restore** (bad upgrade the guardian missed): scale to 0,
copy a `backups/hourly/db_*.sqlite3` or `backups/pre-start/<dir>/db.sqlite3`
over `/data/db.sqlite3` from a debug pod pinned to k8s-w-1, and delete the
stale `-wal`/`-shm`. Keep the replaced file.

## Monitoring

- Guardian: functional health, update, rollback and lag alerts (above).
- Gatus: public-path uptime once live (`vaultwarden_domain` from Vault; see Go live).
- backup-watchdog: daily backup proof.
- Logs: Vaultwarden (`EXTENDED_LOGGING`) and proxy JSON access logs go to Loki
  through Alloy. Failed logins appear as `Username or password is incorrect`
  with the real client IP.

## Edge bans

fail2ban on the VPS (`ansible/playbooks/vps/edge-bans.yml`) bans repeat
offenders before they reach Traefik. Traefik writes a JSON access log of 400,
403 and 429 responses (headers dropped). The `vaultwarden-edge` jail counts,
for `$DOMAIN` only, `POST /identity/connect/token` answered 400 or 429 and any
`/admin` request (always 403). Ten in 10 minutes bans the IP on 80/443 in
`DOCKER-USER` for 1 hour, doubling on repeat offences up to a week, and posts
the ban to Gotify.

- **Never banned:** loopback, Docker networks, the VPS itself, and every
  current Pangolin site endpoint (Gerbil's WireGuard peers, checked live by
  `/usr/local/bin/f2b-ignore-pangolin-site`). The home WAN address is a site,
  so a ban can never cut the tunnels. If Gerbil cannot be queried, the check
  fails open and nothing is banned.
- **Locked out yourself** (from a phone or another network): the Gotify
  message carries the unban command,
  `fail2ban-client set vaultwarden-edge unbanip <ip>` on the VPS.
- **Status:** `fail2ban-client status vaultwarden-edge`.
- A first two-factor step also returns 400, so a normal login with 2FA counts
  once; the threshold leaves room for that.

## Dave's steps

### Go live (needs the Pangolin UI)

1. In Pangolin, create a Newt site named `vaultwarden`. Put its ID and secret
   in Vault as `vaultwarden_newt_id` and `vaultwarden_newt_secret`
   (`just edit-secrets`).
2. Create a Gotify application "Vaultwarden" and put its token in
   `vaultwarden_gotify_token`.
3. Create an HTTPS resource for `$DOMAIN` on that site: target HTTP
   `127.0.0.1:8080`, SSL on, **no Pangolin authentication** (Bitwarden clients
   cannot follow an SSO redirect).
4. Run `just run talos-cluster/app-secrets -e app_secrets_only=vaultwarden`, set `newt.enabled: true` in
   `values.production.yaml`, push, and sync `vaultwarden`.
5. Add an A record for the `vaultwarden_domain` host pointing at the VPS
   (`pangolin_vps_public_ipv4`) in dave/dns (`dnsconfig.js`), which owns the
   public deSEC zone. Then run the Gatus playbook (`just run gatus`): the
   endpoint appears once `vaultwarden_newt_id` is set.
6. From outside the LAN, check: `https://$DOMAIN/` loads; `/api/config` shows
   `$DOMAIN`; `/admin` returns 403; `http://` redirects to `https://`; HSTS is
   present.

### Bootstrap accounts (never paste passwords or seeds anywhere but the clients)

1. Open the admin page over the loopback listener only:
   `kubectl -n vaultwarden port-forward deploy/vaultwarden 8000:8000`, then
   `http://127.0.0.1:8000/admin` with `vaultwarden_admin_password` from Vault.
   Invite Dave's and Saori's email addresses. With no SMTP configured, the
   invited addresses can then register directly.
2. Each person creates their account at `https://$DOMAIN`. Use a long, unique
   master passphrase with no hint, and the Argon2id KDF at the strongest
   settings the slowest phone tolerates (Settings, Security, Keys).
3. Each person enables two-step login with a hardware key or passkey
   (WebAuthn), not a TOTP stored in the same vault. Print the recovery code
   and store it offline.
4. Dave creates an organization with shared collections (for example Shared,
   Household, Finance) and invites Saori. She accepts and Dave confirms her.

### After bootstrap: close the doors

1. Set `vaultwarden.admin.enabled: false` and `vaultwarden.invitationsAllowed:
   false` in `values.production.yaml`, push, and sync.
2. Delete `vaultwarden_admin_token` and `vaultwarden_admin_password` from Vault
   (`just edit-secrets`), then run
   `just run talos-cluster/app-secrets -e app_secrets_only=vaultwarden`: with no
   token in Vault it deletes the admin token Secret.
3. To invite someone later, temporarily reverse both steps, then close them
   again.

### Move off KeePass and the old Bitwarden

1. In the web vault, use Tools, Import data, format "KeePass 2 (xml)". The web
   vault cannot read `.kdbx` directly. Export the XML from KeePassXC onto
   encrypted local storage, import it, then securely delete the XML at once.
   Never use CSV: it drops TOTP and attachment fidelity. Import into the
   personal vault, then move shared items into collections.
2. Verify every TOTP entry shows a code that matches the authenticator it
   replaces, and that attachments opened correctly. KeePass attachments
   do not import; re-attach the important ones by hand.
3. Export the existing shared Bitwarden vault as an encrypted JSON
   (account-restricted or password-protected) and import it into the
   organization. Leave the old Bitwarden account untouched until everything
   is verified.
4. On both phones, set vault timeout action to **Lock** (not Log out) and
   enable biometric unlock.
5. Put each phone in airplane mode, unlock, and copy a password and a TOTP.
   Do not rely on offline access until this passes.
6. Freeze KeePass: keep the final `.kdbx` read-only on offline media as a
   cold backup; stop editing it.
