# Move TubeHaus from k8s-w-2 to k8s-w-1

Status: run 2026-12-22; kept for the 24-hour check and rollback. App-specific steps for the
[local-PV migration runbook](../../LOCAL-PV-MIGRATION.md); its stop conditions
apply. Goal: take TubeHaus's memory (about 435 MiB typical, up to its 1.5 GiB cap)
off k8s-w-2. It does not reduce what the server uses.

| | Source (k8s-w-2) | Destination (k8s-w-1) |
|---|---|---|
| Live data, about 12 MB | `tubehaus-data-local` | `tubehaus-data-w1` (new) |
| Old hostPath rollback copy | `tubehaus` | not copied; stays on k8s-w-2 |

`move-to-w1.patch` makes the values change at **zero replicas**. It also removes
the `migrate-data` init container: against an empty new claim, that would seed
`/data` from the stale 2026-12-14 copy.

TubeHaus is down from step 3 to step 6. Avoid the 03:55 UTC backup.
Run everything in one `bash` shell from the repo root:

```sh
set -o pipefail
NS=tubehaus
STAMP=$(date +%Y%m%d-%H%M)
OUT=$(mktemp -d)
```

## 1. Deploy the LiteLLM pin first

Otherwise the requests freed on k8s-w-2 let LiteLLM schedule back there. With
the `nodeSelector` in `apps/litellm/values.production.yaml` pushed to `main`:

```sh
argocd app diff litellm --refresh
argocd app sync litellm --prune=false
kubectl -n litellm rollout status deployment/litellm
kubectl -n litellm get pods -o wide
kubectl describe node k8s-w-1 | grep -A8 '^Allocated'
```

Gate: LiteLLM is Ready on k8s-w-1, and at least 864Mi of its memory is
unrequested (2026-12-22: 9150Mi requested of 11393Mi).

## 2. Back up the source

```sh
kubectl exec -n velero deployment/velero -- /velero backup create \
  "tubehaus-pre-w1-$STAMP" --from-schedule tubehaus-daily --wait
kubectl exec -n velero deployment/velero -- /velero backup describe \
  "tubehaus-pre-w1-$STAMP" --details
```

Gate: Completed, with a Completed `data-local` volume backup of nonzero size.

## 3. Stop the app and switch claims

```sh
git apply --check kubernetes/apps/tubehaus/move-to-w1.patch
git apply kubernetes/apps/tubehaus/move-to-w1.patch
just lint
```

Review, commit and push, then:

```sh
argocd app diff tubehaus --refresh
argocd app sync tubehaus --prune=false
kubectl -n $NS get deployment,pods,pvc
```

Gate: zero replicas, no TubeHaus pod, and both old claims still Bound.
`tubehaus-data-w1` stays Pending until step 4. Argo CD reports the old claims
as needing pruning. Expected; never prune them.

## 4. Copy the data

```sh
helper() { # name node claim readOnly
  kubectl apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: $1
  namespace: tubehaus
spec:
  restartPolicy: Never
  automountServiceAccountToken: false
  nodeSelector:
    kubernetes.io/hostname: $2
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: copy
      image: ghcr.io/biolend83/tubehaus:2.10.0@sha256:49668bd2e873251b250235ff301bd543591e205a4e6b87da457872211d8bdea6
      command: [sleep, "3600"]
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: [ALL]
      resources:
        requests: {cpu: 10m, memory: 32Mi}
        limits: {cpu: 500m, memory: 128Mi}
      volumeMounts:
        - {name: data, mountPath: /data, readOnly: $4}
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: $3
YAML
}
helper move-source k8s-w-2 tubehaus-data-local true
helper move-target k8s-w-1 tubehaus-data-w1 false
kubectl -n $NS wait --for=condition=Ready pod/move-source pod/move-target --timeout=180s

PV=$(kubectl -n $NS get pvc tubehaus-data-w1 -o jsonpath='{.spec.volumeName}')
kubectl get pv "$PV" -o json | jq '.spec | {local, hostPath, nodeAffinity, persistentVolumeReclaimPolicy}'
kubectl -n $NS exec move-target -- find /data -mindepth 1
```

Gate: the PV has `local` (not `hostPath`), k8s-w-1 affinity and `Retain`, and
the last command prints nothing.

```sh
# Skips the root-owned top directory, whose mode tar could not restore.
kubectl -n $NS exec move-source -- sh -c \
  'cd /data && find . -mindepth 1 -maxdepth 1 -print0 | tar -cf - --null -T -' |
  kubectl -n $NS exec -i move-target -- tar -xpf - -C /data
echo "copy exit: $?"

manifest() { # type, mode, owner, path, link target; then checksums
  kubectl -n $NS exec "$1" -- sh -c 'cd /data &&
    find . -mindepth 1 -printf "%y %m %U:%G %p %l\n" | LC_ALL=C sort &&
    find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum'
}
manifest move-source > "$OUT/source.txt"
manifest move-target > "$OUT/target.txt"
wc -l "$OUT"/*.txt
diff -u "$OUT/source.txt" "$OUT/target.txt" && echo IDENTICAL
```

Gate: copy exit 0, both manifests nonempty, and `IDENTICAL`.

## 5. Remove the helpers

```sh
kubectl -n $NS delete pod move-source move-target
```

## 6. Start on k8s-w-1

Set `replicas: 1` in `values.production.yaml`, commit and push, then:

```sh
argocd app diff tubehaus --refresh
argocd app sync tubehaus --prune=false
kubectl -n $NS rollout status deployment/tubehaus --timeout=300s
kubectl -n $NS get pods -o wide
curl -fsS -o /dev/null -w '%{http_code}\n' https://tubehaus.davegallant.ca/robots.txt
curl -fsS -o /dev/null -w '%{http_code}\n' https://tubehaus.tail.davegallant.ca/robots.txt
```

Gate: 3/3 Ready on k8s-w-1, both URLs return 200, and in a browser the existing
account signs in, subscriptions are present and a video plays. A first-run
setup screen means the data is missing: stop.

## 7. Prove the new backup

```sh
kubectl exec -n velero deployment/velero -- /velero backup create \
  "tubehaus-post-w1-$STAMP" --from-schedule tubehaus-daily --wait
kubectl exec -n velero deployment/velero -- /velero backup describe \
  "tubehaus-post-w1-$STAMP" --details
```

Gate: Completed, with a Completed `data-w1` volume backup of nonzero size.

After 24 hours, compare each worker's lowest `MemAvailable` with the 1.5 GiB
alert threshold. Then delete this file and the patch.

## Rollback (needs Dave's approval)

Delete any remaining helpers, revert the TubeHaus commits, push, and sync with
`--prune=false`. The app returns to k8s-w-2 on `tubehaus-data-local`, which the
move never writes to. Changes made after step 6 stay on `tubehaus-data-w1` and
are lost from the live app. Removing either set of claims needs separate approval.
