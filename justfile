# Show available recipes
default:
    @just --list

# Lint YAML, Ansible content and shell scripts
lint:
    just test
    python3 scripts/check-pod-security.py --self-test
    just check
    scripts/check-secret-leaks.sh
    # ansible-lint reads the Vault password once per playbook: unlock Bitwarden once.
    cd ansible && if [ -n "${ANSIBLE_VAULT_PASSWORD_FILE:-}" ]; then just _lint-vault; else ANSIBLE_VAULT_PASSWORD_FILE="$PWD/vault-password.sh" ./vault-password.sh --run just _lint-vault; fi
    just lint-renovate

# Lint checks that decrypt the Vault (run by lint inside one Bitwarden unlock)
[private]
_lint-vault:
    scripts/ansible-lint-quiet.sh
    python3 scripts/check-vault-vars.py

# Lint checks that need no Vault; Foreman runs these on a PR before merging it
check:
    scripts/check-vault-encrypted.sh
    yamllint -c .yamllint.yaml ansible/ kubernetes/
    python3 scripts/check-rendered-pod-security.py
    python3 scripts/check-velero-backup-coverage.py
    python3 scripts/rendered_backup_coverage.py
    python3 scripts/check_lan_gateway_coverage.py
    python3 scripts/check_renovate_digest_coverage.py
    shellcheck scripts/*.sh kubernetes/apps/qbittorrent/scripts/*.sh ansible/playbooks/foreman/*.sh ansible/playbooks/foreman/adapters/*/*.sh ansible/playbooks/proxmox/*.sh ansible/roles/*/files/*.sh

# Compare live Pangolin resources with the LAN gateway values (needs ssh vps)
check-lan-gateway-pangolin:
    python3 scripts/check_lan_gateway_coverage.py --pangolin

# Run regression tests for repository scripts
test:
    python3 -m unittest discover -b -s scripts/tests

# Validate the Renovate repository configuration with Renovate's own validator
lint-renovate:
    npx --yes --package renovate@45.22.0 -- renovate-config-validator renovate.json

# Install required Ansible Galaxy collections
setup:
    cd ansible && ansible-galaxy collection install -r requirements.yml

# Run an Ansible playbook (default: main); forward additional Ansible arguments
[positional-arguments]
run playbook="main" *args:
    #!/usr/bin/env bash
    set -euo pipefail
    PLAYBOOK="$1"
    shift
    cd ansible
    if [[ -f "playbooks/$PLAYBOOK.yml" ]]; then
        PLAYBOOK_PATH="playbooks/$PLAYBOOK.yml"
    elif [[ -f "playbooks/$PLAYBOOK/main.yml" ]]; then
        PLAYBOOK_PATH="playbooks/$PLAYBOOK/main.yml"
    else
        printf 'Playbook not found: %s\n' "$PLAYBOOK" >&2
        exit 1
    fi
    ansible-playbook "$PLAYBOOK_PATH" -i inventory --vault-password-file "${ANSIBLE_VAULT_PASSWORD_FILE:-$PWD/vault-password.sh}" "$@"

# Edit Ansible Vault secrets
edit-secrets:
    cd ansible && ansible-vault edit group_vars/all/secrets.yaml --vault-password-file "${ANSIBLE_VAULT_PASSWORD_FILE:-$PWD/vault-password.sh}"

# Add, change or delete Vault secrets from a menu
vault:
    python3 scripts/vault-menu.py

# Show when each Vault secret's value last changed, oldest first (from Git history)
secret-ages:
    cd ansible && if [ -n "${ANSIBLE_VAULT_PASSWORD_FILE:-}" ]; then python3 ../scripts/secret-ages.py; else ANSIBLE_VAULT_PASSWORD_FILE="$PWD/vault-password.sh" ./vault-password.sh --run python3 ../scripts/secret-ages.py; fi

# Show the latest result of each TrueNAS restic backup job (from Gatus)
backup-status:
    scripts/backup-status.sh

# Validate the deployed Headscale policy and managed node tags
check-headscale-policy:
    python3 scripts/check-headscale-policy.py

# Build and publish the tailnet Caddy image to GitHub Container Registry
publish-tailnet-caddy:
    docker buildx build \
        --platform linux/amd64 \
        --push \
        --tag ghcr.io/davegallant/homelab-caddy-desec:2.11.9-desec1.1.0 \
        --label org.opencontainers.image.source=https://github.com/davegallant/homelab \
        docker/tailnet-caddy

# Build and publish the Gmail backup image to GitHub Container Registry
publish-gyb:
    docker buildx build \
        --platform linux/amd64 \
        --push \
        --tag ghcr.io/davegallant/homelab-gyb:1.97-3 \
        --label org.opencontainers.image.source=https://github.com/davegallant/homelab \
        docker/gyb

# Build and publish the Anki sync server image to GitHub Container Registry
publish-anki-sync-server:
    docker buildx build \
        --platform linux/amd64 \
        --push \
        --tag ghcr.io/davegallant/homelab-anki-sync-server:26.11 \
        --label org.opencontainers.image.source=https://github.com/davegallant/homelab \
        docker/anki-sync-server


# Remove unused images older than 30 days on one explicitly selected Docker host
prune-images host:
    cd ansible && ansible "{{ host }}" -i inventory --vault-password-file "${ANSIBLE_VAULT_PASSWORD_FILE:-$PWD/vault-password.sh}" -m community.docker.docker_prune -a '{"images":true,"images_filters":{"dangling":false,"until":"720h"}}'

# Derive service ownership from tracked deployment definitions
service-inventory:
    python3 scripts/service_audit.py

# Scan the current Kubernetes context for potentially unused resources
kor:
    kor all

# Recommend workload resource sizing from the cluster's VictoriaMetrics history
krr:
    #!/usr/bin/env bash
    set -euo pipefail
    KRR_VERSION="1.31.3"
    KRR_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/homelab-krr/${KRR_VERSION}"
    LOCAL_PORT="${KRR_LOCAL_PORT:-18428}"
    if [[ ! -f "$KRR_DIR/krr.py" ]]; then
        mkdir -p "$(dirname "$KRR_DIR")"
        git clone --depth 1 --branch "v${KRR_VERSION}" https://github.com/robusta-dev/krr.git "$KRR_DIR"
    fi
    kubectl -n monitoring port-forward "svc/victoriametrics" "${LOCAL_PORT}:8428" >/dev/null 2>&1 &
    PORT_FORWARD_PID=$!
    trap 'kill "$PORT_FORWARD_PID" 2>/dev/null || true' EXIT
    for _ in {1..30}; do
        if python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${LOCAL_PORT}/health', timeout=1)" >/dev/null 2>&1; then
            break
        fi
        sleep 1
    done
    env -u PYTHONPATH -u PYTHONHOME uv run --python 3.12 --with-requirements "$KRR_DIR/requirements.txt" --no-project python "$KRR_DIR/krr.py" simple --prometheus-url "http://127.0.0.1:${LOCAL_PORT}"

# Report retained storage and missing Argo owners using the current cluster context
retirement-report:
    python3 scripts/service_audit.py --live
