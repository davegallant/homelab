# Semaphore

Deploys `semaphore_managed_hosts` every night at 05:30 from `main`, by running
[`ansible/nightly.yml`](../../nightly.yml). Tailnet only. Deploy Semaphore itself
by hand with `just run semaphore`.

It holds the Vault password and a root SSH key for six hosts. Treat a Proxmox
backup of this container like the Vault password.

## Settings

Kept in Semaphore's database, not in Git. `python3 ansible/playbooks/semaphore/setup.py`
creates whatever is missing and leaves the rest alone. It needs the private key at
`~/semaphore-deploy-key`.

| Where | Name | Value |
|---|---|---|
| Project | homelab | Alerts allowed |
| Key Store | None | Type: None (Semaphore adds it) |
| Key Store | deploy-key | Type: SSH Key, username `root`, no passphrase |
| Key Store | vault-password | Type: Login with password, no username |
| Repository | homelab | `https://github.com/davegallant/homelab.git`, branch `main`, key `None` |
| Inventory | managed hosts | Type: File, path `ansible/inventory-semaphore`, user credentials `deploy-key` |
| Variable Group | ansible | Environment variables `{"ANSIBLE_HOST_KEY_CHECKING": "True"}` |
| Task Template | nightly | Ansible playbook `ansible/nightly.yml`, the entries above, Vault `vault-password`, success alerts off, Diff hidden |
| Schedule | nightly | Template `nightly`, cron `30 5 * * *`. Starts as a dry run; turn that off to deploy |

Keep Diff hidden: it writes rendered secrets to the task log.

## Operations

- Stop deploys: turn off the schedule.
- Cut access: remove the `semaphore` line from `/root/.ssh/authorized_keys` on
  each managed host.
- Lost or leaked key: make a new pair, change `semaphore_public_key`, remove the
  old line, run `just run` on the six hosts, then replace `deploy-key`.
- "Host key verification failed": the host was rebuilt or its LAN address moved.
  Check which, then update `known_hosts` or `ansible/inventory-semaphore`.
- Image updates need a manual merge; Foreman never merges them.
