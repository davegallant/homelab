#!/usr/bin/env bash
# Fail if any tracked Ansible secrets file is not Ansible Vault ciphertext, so
# a decrypted copy can never be committed (the repository is public).
set -euo pipefail

FAILED=0
while IFS= read -r FILE; do
  # The literal header, not a variable.
  # shellcheck disable=SC2016
  if [[ "$(head -n 1 "$FILE")" != '$ANSIBLE_VAULT;'* ]]; then
    echo "$FILE is not Vault-encrypted; run ansible-vault encrypt before committing" >&2
    FAILED=1
  fi
done < <(git ls-files 'ansible/secrets*.yaml' 'ansible/secrets*.yml' 'ansible/**/secrets*.yaml' 'ansible/**/secrets*.yml')
exit "$FAILED"
