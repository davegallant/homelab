#!/usr/bin/env bash
# Vaultwarden restore drill: back up production with Velero, restore it into a
# scratch namespace, and prove the restore file-by-file (sha256 of every file
# under /data except the live SQLite WAL/SHM pair), then health-check the
# scratch instance. The scratch instance gets no Newt container and no admin
# token, so it never joins Pangolin or clones the public identity.
#
#   kubernetes/apps/vaultwarden/restore-drill.sh            # drill and keep
#   kubernetes/apps/vaultwarden/restore-drill.sh --cleanup  # delete a kept drill
#
# Prints file paths and checksums only; never secret values or vault contents.
set -euo pipefail

CTX="${CTX:-homelab}"
SOURCE_NS=vaultwarden
TARGET_NS="${TARGET_NS:-vaultwarden-drill}"
STAMP="$(date -u +%Y%m%d%H%M%S)"
BACKUP="${BACKUP:-vaultwarden-drill-$STAMP}"
RESTORE="vaultwarden-drill-restore-$STAMP"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
k() { kubectl --context "$CTX" "$@"; }
# The velero Deployment's selector also matches node-agent pods, so
# `exec deployment/velero` can land on the wrong pod: pick the server by container.
velero() {
  local pod
  pod="$(k -n velero get pods --field-selector=status.phase=Running -o json \
    | jq -r '[.items[] | select(any(.spec.containers[]; .name == "velero"))][0].metadata.name')"
  k -n velero exec "$pod" -c velero -- /velero "$@"
}
# Every regular file except the live WAL/SHM, which SQLite rewrites while open
# (the hourly and pre-start copies under backups/ are compared instead).
MANIFEST='cd /data && find . -type f ! -path "./.velero/*" ! -name db.sqlite3-wal ! -name db.sqlite3-shm -print0 | sort -z | xargs -0 sha256sum'

cleanup() {
  k -n "$TARGET_NS" scale deployment/vaultwarden --replicas=0 2>/dev/null || true
  k -n "$TARGET_NS" wait --for=delete pod -l app.kubernetes.io/name=vaultwarden --timeout=180s 2>/dev/null || true
  mapfile -t PVS < <(k get pv -o json | jq -r --arg ns "$TARGET_NS" \
    '.items[] | select(.spec.claimRef.namespace == $ns) | .metadata.name')
  for pv in "${PVS[@]}"; do
    k get pv "$pv" -o json | jq -e '(.spec.storageClassName == "local-path") and
      (.spec.local.path | startswith("/var/mnt/local-path/"))' >/dev/null
    k patch pv "$pv" --type=merge -p '{"spec":{"persistentVolumeReclaimPolicy":"Delete"}}'
  done
  k delete namespace "$TARGET_NS" --ignore-not-found --wait=true
  k -n velero delete configmap vaultwarden-drill-restore-modifiers --ignore-not-found
}

if [[ "${1:-}" == "--cleanup" ]]; then
  cleanup
  exit 0
fi

echo "== preflight"
k get nodes >/dev/null
k -n velero get backupstoragelocation default -o jsonpath='{.status.phase}{"\n"}'
if k get namespace "$TARGET_NS" >/dev/null 2>&1; then
  echo "namespace $TARGET_NS exists; run with --cleanup first" >&2
  exit 1
fi

echo "== canary: a file that exists only because of this drill"
k -n "$SOURCE_NS" exec deployment/vaultwarden -c vaultwarden -- \
  sh -c "mkdir -p /data/backups && head -c 4096 /dev/urandom > /data/backups/restore-drill-canary"

echo "== frozen source manifest, Velero backup, manifest again"
k -n "$SOURCE_NS" exec deployment/vaultwarden -c vaultwarden -- sh -c "$MANIFEST" > "$WORK/before.txt"
velero backup create "$BACKUP" --include-namespaces "$SOURCE_NS" --default-volumes-to-fs-backup \
  --exclude-resources secrets --ttl 72h --wait
k -n "$SOURCE_NS" exec deployment/vaultwarden -c vaultwarden -- sh -c "$MANIFEST" > "$WORK/after.txt"
if ! diff -q "$WORK/before.txt" "$WORK/after.txt" >/dev/null; then
  echo "source changed during the backup; rerun the drill" >&2
  diff -u "$WORK/before.txt" "$WORK/after.txt" >&2 || true
  exit 1
fi
PHASE="$(k -n velero get backup "$BACKUP" -o jsonpath='{.status.phase}')"
echo "backup $BACKUP phase=$PHASE"
[[ "$PHASE" == "Completed" ]]
k -n velero get podvolumebackups -l velero.io/backup-name="$BACKUP" \
  -o custom-columns=VOLUME:.spec.volume,PHASE:.status.phase,BYTES:.status.progress.totalBytes
k -n velero get podvolumebackups -l velero.io/backup-name="$BACKUP" -o json \
  | jq -e '[.items[] | select(.spec.volume == "data" and .status.phase == "Completed")] | length == 1' >/dev/null

echo "== scratch namespace and Secrets (copied, not printed; no admin, no Newt)"
k create namespace "$TARGET_NS"
k label namespace "$TARGET_NS" name="$TARGET_NS" \
  pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/enforce-version=v1.37
for secret in vaultwarden-runtime-external vaultwarden-gotify-external; do
  k -n "$SOURCE_NS" get secret "$secret" -o json \
    | jq --arg ns "$TARGET_NS" 'del(.metadata.uid,.metadata.resourceVersion,.metadata.creationTimestamp,.metadata.managedFields,.metadata.ownerReferences,.metadata.annotations) | .metadata.namespace=$ns' \
    | k apply -f - >/dev/null
done

echo "== restore"
k -n velero apply -f - <<'YAML' >/dev/null
apiVersion: v1
kind: ConfigMap
metadata:
  name: vaultwarden-drill-restore-modifiers
data:
  resource-modifiers.yaml: |
    version: v1
    resourceModifierRules:
      - conditions:
          groupResource: persistentvolumeclaims
          resourceNameRegex: '^vaultwarden-data$'
          namespaces: [vaultwarden]
        patches:
          - operation: remove
            path: /spec/volumeName
YAML
velero restore create "$RESTORE" --from-backup "$BACKUP" \
  --namespace-mappings "$SOURCE_NS:$TARGET_NS" \
  --include-cluster-resources=false \
  --resource-modifier-configmap vaultwarden-drill-restore-modifiers \
  --exclude-resources cronjobs.batch,jobs.batch,ciliumendpoints.cilium.io,endpoints,endpointslices.discovery.k8s.io \
  --wait
k -n velero get restore "$RESTORE" -o jsonpath='{.status.phase}{"\n"}'
k -n velero get podvolumerestores -l velero.io/restore-name="$RESTORE" \
  -o custom-columns=VOLUME:.spec.volume,PHASE:.status.phase,BYTES:.status.progress.totalBytes

# Remove the Newt container and admin token if the saved Deployment had them,
# so the scratch copy can never register with Pangolin.
JSON_PATCH="$(k -n "$TARGET_NS" get deployment vaultwarden -o json | jq -c '
  [ (.spec.template.spec.containers | to_entries | map(select(.value.name == "newt")) | reverse[]
      | {op: "remove", path: "/spec/template/spec/containers/\(.key)"}),
    (.spec.template.spec.containers | to_entries[] | select(.value.name == "vaultwarden") as $c
      | ($c.value.env // []) | to_entries | map(select(.value.name == "ADMIN_TOKEN")) | reverse[]
      | {op: "remove", path: "/spec/template/spec/containers/\($c.key)/env/\(.key)"}) ]')"
if [[ "$JSON_PATCH" != "[]" ]]; then
  k -n "$TARGET_NS" patch deployment vaultwarden --type=json -p "$JSON_PATCH"
fi
k -n "$TARGET_NS" rollout status deployment/vaultwarden --timeout=300s

echo "== file-level comparison against the frozen source manifest"
k -n "$TARGET_NS" exec deployment/vaultwarden -c vaultwarden -- sh -c "$MANIFEST" > "$WORK/restored.txt"
python3 - "$WORK/before.txt" "$WORK/restored.txt" <<'PY2'
"""Rules: every source file must be restored byte-identical, except
 - ./db.sqlite3, which the scratch Vaultwarden may touch on start: it is
   compared through the scratch pod's first pre-start copy, taken by its
   initContainer before any Vaultwarden process opened the restored file;
 - the oldest pre-start directories, which those starts may prune (at most
   one per scratch start).
The only extra files allowed are the scratch starts' new pre-start directories."""
import sys
def load(path):
    out = {}
    for line in open(path):
        digest, name = line.rstrip("\n").split("  ", 1)
        out[name] = digest
    return out
before, restored = load(sys.argv[1]), load(sys.argv[2])
pre = lambda n: n.split("/")[3] if n.startswith("./backups/pre-start/") else None
new_dirs = {pre(n) for n in restored if pre(n)} - {pre(n) for n in before if pre(n)}
assert 1 <= len(new_dirs) <= 3, "expected 1-3 scratch pre-start snapshots, got %s" % sorted(new_dirs)
new_dir = min(new_dirs)
pruned = {pre(n) for n in before if pre(n)} - {pre(n) for n in restored if pre(n)}
oldest = sorted(pre(n) for n in before if pre(n))
assert len(pruned) <= len(new_dirs) and pruned <= set(oldest[:len(pruned)]), "unexpected missing snapshots %s" % pruned
problems = []
for name, digest in before.items():
    if pre(name) in pruned:
        continue
    if name == "./db.sqlite3":
        got = restored.get("./backups/pre-start/%s/db.sqlite3" % new_dir)
    else:
        got = restored.get(name)
    if got != digest:
        problems.append("%s: %s" % (name, "missing" if got is None else "checksum differs"))
for name in restored:
    if name not in before and pre(name) not in new_dirs:
        problems.append("%s: unexpected extra file" % name)
if problems:
    print("\n".join(problems))
    sys.exit("FAIL: restored files differ")
compared = sum(1 for n in before if pre(n) not in pruned)
print("PASS: %d files byte-identical (sha256), incl. db.sqlite3, rsa_key.pem, canary" % compared)
PY2
grep -q 'restore-drill-canary' "$WORK/restored.txt"
grep -q '  ./rsa_key.pem$' "$WORK/restored.txt"

echo "== scratch instance health"
# shellcheck disable=SC2016 # expands inside the pod
k -n "$TARGET_NS" exec deployment/vaultwarden -c vaultwarden -- sh -c '
  set -e
  curl -fsS -o /dev/null http://127.0.0.1:8000/alive && echo alive=200
  echo "version=$(curl -fsS http://127.0.0.1:8000/api/version)"
  test "$(curl -fsS http://127.0.0.1:8000/api/config | grep -o "\"vault\":\"[^\"]*\"" | cut -d\" -f4)" = "$DOMAIN" && echo config.vault=DOMAIN'
echo "drill backup=$BACKUP restore=$RESTORE namespace=$TARGET_NS (run with --cleanup to remove)"
