# Moving the sync server into Anki Dashboard

> **TODO, on or after 2027-01-07: delete the old `anki` app.** The move was done
> on 2026-12-24. Follow [Cleanup](#cleanup-on-or-after-2027-01-07), with Dave's
> approval, once hannah and emily have each synced since the move. The
> pre-move Velero backups expire on 2027-01-24.

Temporary: delete this file with the old `anki` namespace. Moves the data of
the `anki` app (sync server) into `/data/sync` of `anki-dashboard`, which then
serves the website and sync from one pod. Usernames, password hashes and the
sync URL do not change, so nobody signs in again. Sync is down from step 4 to
step 7, about 15 minutes.

Each step that changes something live needs Dave's go-ahead first.

## Cutover

1. **Image gate.** The pinned image must pass a rehearsal on a copy of the
   data, including a new device downloading all of dave's media. `305d68e`
   passed; `8977dba` fails and must not be deployed.
2. **Prepare.** From this checkout, unpushed:
   `just run talos-cluster/app-secrets -e app_secrets_only=anki-dashboard`
   (adds `ANKI_DASHBOARD_SYNC_USERS`; the old image ignores it). **Do not push
   before step 6.** Foreman merges Renovate PRs from 08:00 to 21:00 and syncs
   the apps they touch, which would start the new pod with no data. For the
   same reason, do steps 4 to 7 after 21:00, or it could restart a stopped app
   during the copy.
3. **Sync everything, then back up.** Everyone syncs every device, and dave
   opens the website once. Then back up both namespaces, kept for 30 days:

   ```sh
   for ns in anki anki-dashboard; do kubectl create -f - <<EOF
   apiVersion: velero.io/v1
   kind: Backup
   metadata: {name: $ns-precutover, namespace: velero}
   spec:
     includedNamespaces: [$ns]
     excludedResources: [secrets]
     defaultVolumesToFsBackup: false
     snapshotVolumes: false
     storageLocation: default
     ttl: 720h0m0s
   EOF
   done
   kubectl -n velero get backup anki-precutover anki-dashboard-precutover \
     -o custom-columns=N:.metadata.name,P:.status.phase,E:.status.errors
   kubectl -n velero get podvolumebackups -l 'velero.io/backup-name in (anki-precutover,anki-dashboard-precutover)' \
     -o custom-columns=NS:.spec.pod.namespace,P:.status.phase,B:.status.progress.totalBytes
   ```

   Both must be `Completed`, each with a nonzero data volume.
4. **Stop both.** Nobody can sync until step 7.

   ```sh
   kubectl -n anki scale deploy/anki --replicas=0
   kubectl -n anki-dashboard scale deploy/anki-dashboard --replicas=0
   kubectl -n anki get pods; kubectl -n anki-dashboard get pods   # both empty
   ```

5. **Copy.** The volumes are on different nodes, so stream between two
   temporary pods. The source is mounted read-only.

   ```sh
   copy_pod() { kubectl apply -f - <<EOF
   apiVersion: v1
   kind: Pod
   metadata: {name: anki-copy, namespace: $1}
   spec:
     restartPolicy: Never
     automountServiceAccountToken: false
     securityContext: {runAsNonRoot: true, runAsUser: 1000, runAsGroup: 1000, seccompProfile: {type: RuntimeDefault}}
     containers:
       - name: copy
         image: $IMAGE
         command: [sleep, "3600"]
         securityContext: {allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: {drop: [ALL]}}
         volumeMounts: [{name: data, mountPath: /data, readOnly: $2}]
     volumes: [{name: data, persistentVolumeClaim: {claimName: $1}}]
   EOF
   }
   IMAGE=ghcr.io/davegallant/anki-dashboard:305d68e@sha256:094e882cbec81e792e4b3d327e7bc3604c74ddf091bffb717e50016ed8bb28b0
   copy_pod anki true; copy_pod anki-dashboard false
   kubectl -n anki wait --for=condition=Ready pod/anki-copy --timeout=120s
   kubectl -n anki-dashboard wait --for=condition=Ready pod/anki-copy --timeout=120s

   # Must not exist yet: mkdir fails if it does.
   kubectl -n anki-dashboard exec anki-copy -- mkdir /data/sync
   kubectl -n anki exec anki-copy -- tar -C /data -cf - . |
     kubectl -n anki-dashboard exec -i anki-copy -- tar -C /data/sync -xf -

   sums='find . -type f -print0 | sort -z | xargs -0 sha256sum'
   kubectl -n anki exec anki-copy -- sh -c "cd /data && $sums" > old.sum
   kubectl -n anki-dashboard exec anki-copy -- sh -c "cd /data/sync && $sums" > new.sum
   wc -l old.sum; cmp old.sum new.sum && echo identical
   kubectl -n anki-dashboard exec anki-copy -- find /data/sync ! -user 1000   # prints nothing

   kubectl -n anki delete pod anki-copy; kubectl -n anki-dashboard delete pod anki-copy
   ```

   Go on only if it prints `identical`.
6. **Start the new pod.** Push. In Argo CD, sync `anki` (replicas 0), then
   `anki-dashboard`, then `backup-watchdog` (or it reports the stopped `anki`
   claim every day). No prune, no force. The pod log must say
   `built-in sync server ready for dave, hannah, emily`.
7. **Switch the routes.** Sync `lan-gateway`. In Pangolin, on
   `anki.davegallant.ca`, Dave removes the three targets on site `anki`
   (`/sync/`, `/msync/`, `/health`) and leaves the `anki-dashboard` one.
8. **Verify.**
   - `/healthz` answers `ok` on the LAN and through Pangolin, and
     `/sync/meta` answers 405 to a GET (404 means the wrong backend).
   - The website shows the decks without a new sign-in.
   - Desktop Anki and AnkiDroid sync at home and on mobile data, without a
     sign-in. **If a device is offered a full sync (upload or download),
     cancel and investigate.**
   - `just run gatus`; `anki-dashboard` is green.
9. **Verify a backup.** Create `anki-dashboard-postcutover` as in step 3, then
   restore it into a drill namespace and check that `/data/sync` has every
   file.

## Rollback

First stop `anki-dashboard` (replicas 0).

- **No device has synced since step 6:** revert the commit, push, sync `anki`,
  `anki-dashboard` and `lan-gateway`, and put the three Pangolin targets back.
- **A device has synced:** the old claim is behind. Before starting `anki`,
  copy `/data/sync` back over it with the step 5 pods, the other way round and
  into an emptied `/data`, and compare the checksums. Otherwise the newer
  reviews are lost.

`/data/sync` can stay on the claim: the old image ignores it. Move it away
before a second attempt.

## Cleanup, on or after 2027-01-07

Ask Dave before deleting anything live.

- Live: the `anki` Application, namespace, claim, and its `local-path` volume
  (reclaim policy `Retain`); the `anki-daily` Schedule; the Pangolin site
  `anki`; the leftover `anki-lan-gateway` policy.
- Git: `kubernetes/apps/anki/`, `argocd/applications/anki.yaml`, `anki` in
  `argocd/project.yaml` and `project-lan-gateway.yaml`,
  `velero-schedules/anki-daily.yaml`, the `excluded` entry in `lan-gateway`,
  the `backup-watchdog` allowlist entry, `docker/anki-sync-server/`, the
  `publish-anki-sync-server` recipe, the `anki` entries in `renovate.json`, and
  the two `anki` entries in `app-secrets.yml`. `anki_sync_user1` to `3` stay in
  use.
- Vault (Dave, with `just edit-secrets`): `anki_newt_id`, `anki_newt_secret`
  and their `secret_inventory` entries.
