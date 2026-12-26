# TrueNAS restic backups

Off-site restic backups from TrueNAS to Google Drive. They replace the rclone
Cloud Sync push tasks, which mirror files one by one (Google's per-file
request limit broke the Garage sync) and keep no history (SYNC mode copies
deletions). TrueNAS's built-in Cloud Backup can't use Google Drive (it only
supports S3-style remotes), so `restic-backup.sh` runs from TrueNAS cron.

Nothing here runs automatically from the repo. TrueNAS is not in the Ansible
inventory, so deploy by copying the script to the NAS as described below.

## Jobs

| Job | Source | Repository | Cron (Pacific) | Status |
|---|---|---|---|---|
| `garage` | `tank/backups` → `garage/` | `gdrive:TrueNAS/restic/garage` | 06:00 daily | Live |
| `dave` | `tank/dave`, excluding `Photos/` and `Videos/` ([excludes](excludes/dave.exclude)) | `gdrive:TrueNAS/restic/dave` | 04:30 daily | Live |
| `saori` | `tank/saori` | `gdrive:TrueNAS/restic/saori` | 05:00 daily | Live |
| `pve` | `tank/backups` → `PVE/`, excluding `isos/` and `template/` ([excludes](excludes/pve.exclude)) | `gdrive:TrueNAS/restic/pve` | 01:00 daily | Live; keeps only the latest snapshot |
| `hephaestus` | `tank/backups` → `hephaestus/` (Borg repo of hephaestus's home) | `gdrive:TrueNAS/restic/hephaestus` | 05:30 daily | Live; keeps only the latest snapshot |

Exclude files live in `excludes/` and are copied to
`/root/.config/restic-backup/<job>.exclude`, referenced by `RESTIC_EXCLUDE_FILE`.

Each job replaced a Cloud Sync task once its first backup and a restore check
passed. The `google-drive` Cloud Sync task pulls Drive to the NAS, which
restic can't replace, so it stays.

The `pve` and `hephaestus` jobs keep only the latest snapshot (`KEEP_DAILY=1`,
weekly and monthly 0 in their env files). Their sources keep their own
history: Proxmox keeps two dumps per guest, and Borg keeps 7 daily, 4 weekly
and 6 monthly archives. Restic history on top would only repeat it.

The Proxmox "General backup" job (`proxmox_nightly_backup` in
`ansible/group_vars/proxmox/vars.yaml`) writes uncompressed dumps (`compress 0`, set
2026-12-12). Its zstd dumps never deduplicated, so restic uploaded about
110 GiB every night. Uncompressed dumps let restic deduplicate and compress
them itself, so it uploads only what changed. The job's `bwlimit` caps disk
reads, so dropping compression does not lengthen the backup window. The
staged VM backups (`ansible/playbooks/proxmox/README.md`) write the same
uncompressed dumps to the same folder.

## How a run works

`restic-backup.sh <job>` loads `common.env` and `<job>.env`, then:

1. Takes the dataset's newest periodic ZFS snapshot (`auto-*`, daily at
   00:00) and fails if it is older than 26 hours.
2. Mounts the snapshot read-only with `mount -t zfs` (not the `.zfs` automount, which failed with ELOOP when another job held the same snapshot), then bind-mounts it (or `SOURCE_DIR` inside it) at
   `/run/restic-backup/<job>`. Restic records absolute paths, so the fixed
   path lets each run compare against the previous one instead of re-reading
   everything, and restores land under a predictable path.
3. Removes stale repository locks left by a crashed run (`restic unlock`;
   the job's `flock` rules out a live one).
4. Backs up with tag `<job>` and the snapshot's creation time, then applies
   retention (7 daily, 4 weekly, 6 monthly) grouped by host and tag.
5. Unmounts and reports the result to Gatus.

Snapshots are taken while datasets are in use, so they are crash-consistent.
Garage's LMDB metadata store is designed to recover from that state; for a
cleaner copy, consider `metadata_auto_snapshot_interval` in `garage.toml`.

## Alerting

Each run reports to the Gatus external endpoint `backups/truenas-<job>`
(`ansible/playbooks/gatus/config/config.yaml`). Gatus alerts through Gotify
on the first failure:

- **A run fails:** restic errors, no recent snapshot, or the previous run
  still holds the job's lock.
- **A run stalls:** each restic command is limited by `MAX_RUNTIME` (default
  6h). A hung run is interrupted and reported as a failure.
- **No run happens:** no report within the 30h heartbeat (cron broken, NAS
  down, script deleted).

The NAS reaches Gatus over the tailnet through the userspace `tailscaled`
SOCKS5 proxy on `127.0.0.1:1055`. If that fails, the script posts to Gotify
directly when `GOTIFY_URL` and `GOTIFY_TOKEN` are set. Add a job's Gatus
endpoint only when the job goes live, or its heartbeat alerts immediately.

## Secrets

Vault (`just edit-secrets`) holds every value needed to rebuild this setup:

- `truenas_garage_restic_password`: the password for every repository
  (they share one). Without it, nothing can be restored.
- `truenas_rclone_gdrive_client_id` and `truenas_rclone_gdrive_client_secret`:
  the Google OAuth client. The remote uses the `drive.file` scope, so only
  this client can see the repositories.
- `gatus_truenas_backup_token`: the Gatus push token, shared by every job.

On the NAS they live in root-only files. TrueNAS updates have kept `/root`,
but a reinstall would not.

## Setup on TrueNAS

1. Create the rclone remote `gdrive` with the OAuth client from Vault and the
   `drive.file` scope:

   ```bash
   install -d -m 0700 /root/.config
   rclone config --config /root/.config/rclone.conf
   ```

   The NAS has no browser and its SSH server blocks port forwarding, so
   answer **n** to automatic authentication and run the printed
   `rclone authorize` command on a machine with a browser.

   Then add `use_trash = false` to the `[gdrive]` section. Without it, every
   prune moves deleted pack files to Drive's Trash, which holds them against
   the quota for 30 days. The `pve` job churns about 110 GiB a day because
   Proxmox's zstd dumps don't deduplicate, so Trash grew to 266 GiB and
   nearly filled the 2 TiB plan.

2. Create `/root/.config/restic-backup/` (mode `0700`) with these files, all
   mode `0600`:

   - `restic-password`: the password from Vault.
   - `common.env`:

     ```bash
     RESTIC_PASSWORD_FILE=/root/.config/restic-backup/restic-password
     RCLONE_CONFIG=/root/.config/rclone.conf
     GATUS_URL=https://gatus.tail.davegallant.ca
     GATUS_PROXY=socks5h://127.0.0.1:1055
     GATUS_TOKEN=<gatus_truenas_backup_token from Vault>
     GOTIFY_URL=https://gotify.davegallant.ca
     GOTIFY_TOKEN=<optional fallback app token>
     ```

   - `<job>.env`, for example `garage.env`:

     ```bash
     DATASET=tank/backups
     SOURCE_DIR=garage            # omit to back up the whole dataset
     RESTIC_REPOSITORY=rclone:gdrive:TrueNAS/restic/garage
     ```

     Any `common.env` setting (retention, `MAX_RUNTIME`) can be overridden
     here. Leave `MAX_RUNTIME` unset unless a job needs it.

3. Install the script:

   ```bash
   install -d -m 0700 /root/bin
   install -m 0750 restic-backup.sh /root/bin/restic-backup.sh
   ```

## Adding a job

1. Check Drive space (`rclone --config /root/.config/rclone.conf about gdrive:`)
   and remove the dataset's old Cloud Sync copy first if needed.
2. Write `<job>.env` and initialize the repository:

   ```bash
   bash -c 'set -a; . /root/.config/restic-backup/common.env; . /root/.config/restic-backup/<job>.env; restic -r "$RESTIC_REPOSITORY" init'
   ```

3. Run the first backup as a transient unit with a longer time limit:

   ```bash
   systemd-run --unit=restic-backup-<job>-initial -E MAX_RUNTIME=48h /root/bin/restic-backup.sh <job>
   journalctl -fu restic-backup-<job>-initial
   ```

4. Add the job's Gatus endpoint, deploy Gatus, and add the TrueNAS cron job
   (System Settings → Advanced → Cron Jobs, user root):

   ```bash
   systemd-cat -t restic-backup-<job> /root/bin/restic-backup.sh <job>
   ```

   Stagger jobs so their uploads don't compete for the Drive request quota.

5. Run a restore drill, then disable and later delete the Cloud Sync task.

## Verify

- `journalctl -t restic-backup-<job>` shows cron runs.
- `restic snapshots` (with the job's env loaded) lists each run.
- The `backups/truenas-<job>` endpoint in Gatus shows each run's result.
- Run `restic check --read-data-subset=5%` periodically to catch repository
  corruption.

## Restore

Restore a job's latest snapshot into a scratch directory:

```bash
bash -c 'set -a; . /root/.config/restic-backup/common.env; . /root/.config/restic-backup/<job>.env; \
  restic -r "$RESTIC_REPOSITORY" restore latest:/run/restic-backup/<job> --tag <job> --target /mnt/tank/backups/.restore-drill-<job>'
```

The `<snapshot>:<path>` form strips the mount path, so the target receives
the job's files directly. Restore to the pool, not `/root`: the boot pool is
too small for the larger jobs.

For Garage, `data/`, `meta/`, and `garage.toml` must be restored together.
Stop the Garage app, put them back into `/mnt/tank/backups/garage`, and start
the app. Then follow the Velero restore steps in `kubernetes/BACKUPS.md`.

## Restore drills

A finished backup doesn't prove a restore works. Drill each job after it is
created and after changes to the script, its source, or its repository.

**Every job:** restore a sample folder, compare it with the ZFS snapshot it
came from, and verify a random tenth of the stored data:

```bash
D=/root/.config/restic-backup; J=<job>; T=/mnt/tank/backups/.restore-drill-$J
bash -c "set -a; . $D/common.env; . $D/$J.env; set +a
  restic -r \"\$RESTIC_REPOSITORY\" restore latest:/run/restic-backup/$J/<folder> --tag $J --target $T
  restic -r \"\$RESTIC_REPOSITORY\" check --read-data-subset=10%"
diff -rq <dataset mountpoint>/.zfs/snapshot/<snapshot>/<folder> "$T"
rm -rf "$T"
```

**Garage:** restore everything, then prove Garage starts from it. Run a
throwaway container on the restored copy, with no network, and compare its
bucket with the live one using read-only commands:

```bash
T=/mnt/tank/backups/.restore-drill-garage   # restored with latest:/run/restic-backup/garage
docker run -d --name garage-restore-drill --network none \
  -v "$T/garage.toml:/etc/garage.toml:ro" \
  -v "$T/meta:/var/lib/garage/meta" -v "$T/data:/var/lib/garage/data" \
  dxflrs/garage:<live version>
docker exec garage-restore-drill /garage -c /etc/garage.toml status
docker exec garage-restore-drill /garage -c /etc/garage.toml bucket info velero
docker exec <live garage container> /garage -c /etc/garage.toml bucket info velero
docker rm -f garage-restore-drill && rm -rf "$T"
```

Never mount `/mnt/tank/backups/garage` or touch the live `garage` app. Object
counts trail the live bucket by whatever Velero wrote after the snapshot.

Gotchas on TrueNAS:

- Run long drills as `systemd-run` units, so they survive SSH drops.
- `/tmp` is mounted `noexec`; put drill scripts under `/root` and run them
  with `bash`.
- root's login shell is zsh, which doesn't split unquoted variables; pipe
  multi-line work to `bash -s`.
- Deleting a 58 GiB scratch copy takes several minutes.

### Last verified

| Job | Date | Drill | Result |
|---|---|---|---|
| `garage` | 2026-11-30 | Full restore (55.5 GiB, 23 min); throwaway Garage started | `velero` bucket: 31,595 objects restored vs 31,611 live (writes after midnight) |
| `dave` | 2026-11-29 | Full restore (2.0 GiB) | Identical to the snapshot; 1,288 files |
| `saori` | 2026-11-29 | `Career` folder restore; 10% data check | Identical; no errors |
| `pve` | 2026-11-30 | 10% data check | No errors |
| `hephaestus` | 2026-11-30 | 10% data check | No errors |
