# foreman

An LXC that runs an agent over this repository and reports to Dave through
its own Gotify app (icon: `assets/foreman-icon.png`). On GitHub it acts as its
own GitHub App, shown as `<app>[bot]`; `setup/github-app.sh` creates the app.
It has three jobs:

- **`foreman review`** runs twice daily, at 09:00 and 17:00 Toronto time.
  For each open, non-draft PR from `foreman_authors`, it reviews every head
  commit it has not reviewed yet and posts the review as a PR comment. It
  never merges automatically; PRs wait for Dave to merge them or issue
  `/foreman merge`.
- **`foreman commands`** runs every 5 minutes. It acts on PR comments from
  `foreman_approvers` that start with `/foreman`. `/foreman merge` merges a PR
  Foreman held back and syncs its apps after deployment checks, including
  `just check`. Foreman merges only
  the head commit it last reviewed. If the PR changed after that review,
  Foreman says so on the PR and you comment the command again once it has
  re-reviewed. `/foreman review` reviews the current head again. A
  requested review only posts the review and replies on the PR, with no
  Gotify notification. `/foreman-merge` and `/foreman-review` work too.
  Foreman replies to every command on the PR.
- **`foreman digest`** runs daily at 07:00 Toronto time. It sends a Markdown
  report covering the last 24 hours:
  - action required: open PRs to review, drifted Argo CD apps, and
    playbooks to run for merged Ansible changes;
  - what changed, and which PRs Foreman synced after Dave's merge command.

## Rendered changes

Before each review, Foreman renders the Argo CD apps the PR affects, from the
default branch and from the default branch with the PR merged in
(`scripts/render_diff.py`). The agent reads the difference, and the review
comment carries it in a collapsed "Rendered changes" section. This shows what a
one-line chart bump really changes.

- `Secret` values are redacted; the diff says only whether a value differs. A
  chart that generates random values shows them as different every time.
- The `helm.sh/chart` and `app.kubernetes.io/version` labels are hidden, and
  long CRD diffs are cut short.
- The script comes from the default branch, not the PR, and runs as the
  `checker` user, which holds no credentials.
- Charts render without cluster access, so templates that look up live
  resources or API versions can differ from what Argo CD applies.

To see it locally, pass two checkouts:
`python3 scripts/render_diff.py <before> <after> | jq -r .diff`.

## Manual merge

Scheduled Foreman reviews never merge a PR. `foreman_automerge_authors` and
`foreman_automerge_update_types` are empty, so the automatic merge path is
disabled. Dave can still explicitly request `/foreman merge`; that command
checks that the PR is open and its head matches the latest reviewed commit.
It refuses protected Talos, Kubernetes, Cilium, and Semaphore changes, files
outside `ansible/` and `kubernetes/apps/`, affected apps that are not Synced
and Healthy, or failed `just check` runs. It then merges the reviewed commit
and syncs affected Argo CD apps without pruning. Dave's command is the
explicit approval; a low risk rating is not required.

After merging (squash, pinned to the reviewed commit), Foreman deploys each
affected app, `argocd` first:

1. Waits for Argo CD to see the merge.
2. Requests a sync without pruning, unless Argo CD already started one.
3. Waits up to `foreman_sync_timeout` for the app to be Synced and Healthy at
   a revision containing the merge.

It records the outcome as a PR comment with a `foreman:deployed` or
`foreman:deploy-failed` marker; the digest reads these comments. A failed sync
is left as it is for Dave to inspect. Foreman never reverts.

Ansible changes are merged, never applied. Dave runs the playbooks, and the
digest lists them.

The `foreman` Argo CD account (`role:foreman` in
`kubernetes/apps/argocd/values.yaml`) can get any app and sync any app except `cilium`. It cannot
change, override, or delete an app.

## Notifications

| Event | Priority |
|---|---|
| Merge or sync failed | 8 |
| Review or report could not be produced (once per commit) | 8 |
| Morning report | 4 |
| Morning report on a quiet day | 1 |

Routine scheduled review outcomes do not send individual Gotify notifications;
the morning report already batches open PRs and their latest review risk.
Requested `/foreman review` commands remain silent. Review failures and merge
or sync failures still notify immediately. Successful merges and syncs send
nothing.

Foreman's own health is watched by Gatus. Each job reports every run to the
external endpoint `foreman_<job>` in `ansible/playbooks/gatus/config/config.yaml`,
which alerts through Gatus's Gotify app when runs fail (adapter failures
included, such as an expired agent token) or stop arriving: review after two
failures or 3 hours, commands after three failures or 2 hours, digest after
one failure or 26 hours.

## Worker and agent

`foreman.sh` contains no agent-specific code. It runs as root and does all the
GitHub, Gotify, and Argo CD I/O. Its tokens reach it as systemd credentials. A
lock lets only one job run at a time.

The adapter runs as the unprivileged `agent` user, with an empty environment
and none of those tokens. Codex runs in an ephemeral, read-only sandbox. Its
ChatGPT authentication is stored for the agent user and is not passed to the
worker. The worker refuses to post or send any output that contains a value
from `agent.env`.

The `agent` and `checker` users may reach only the internet and the
tailnet's DNS resolver: a ufw `after.rules` block rejects their traffic to the
LAN, the tailnet, and link-local addresses. Root's traffic (GitHub, Argo CD,
Gotify, Gatus) is unaffected. Each job is stopped after 3 hours, so a hung
call cannot hold the lock indefinitely.

## Adapter contract

An adapter is an executable at `adapters/<name>/adapter.sh`. The worker runs
it with:

- **stdin**: the prompt, either `prompts/pr-review.md` or `prompts/digest.md`.
- **Working directory**: a clone of the repository, checked out at the PR head
  for reviews or at the default branch for the digest.
- **`$AGENT_CONTEXT_DIR`**: `.agent-context/` in that clone, holding the job's
  input files, which the prompt lists.
- **`$HOME`**: the agent user's home, with credentials in
  `~/.config/foreman/agent.env`.

The adapter must:

- print Markdown on stdout;
- exit 0 on success.

For a review, the first line must be `Risk: low|medium|high`; the prompt asks
for it. A non-zero exit or empty output means failure, and the review is
retried next hour. Each run is killed after `foreman_timeout`.

An adapter directory holds:

| File | Purpose |
|---|---|
| `adapter.sh` | Runs the agent read-only, following the contract above |
| `install.yml` | Ansible tasks that install the agent's CLI |
| `agent.env.j2` | Agent settings for this user |

Foreman uses the `codex` adapter and the pinned Codex CLI version in
`main.yml`; `foreman_codex_model` selects its model.

## Secrets

Add these with `just edit-secrets`:

- `foreman_github_app_id`, `foreman_github_installation_id`,
  `foreman_github_app_key`: the GitHub App, written by `setup/github-app.sh`.
  Foreman mints an installation token valid for one hour on each run.
- `foreman_gotify_token`: the token of the Gotify application **Foreman**.
- Codex ChatGPT authentication: after deploying the playbook, run
  `runuser -u agent -- env HOME=/home/agent codex login --device-auth` on
  Foreman and complete the displayed device-code flow. The credentials are
  stored under the `agent` user's home; when authentication expires, reviews
  fail and Gatus alerts.
- `foreman_gatus_token`: the push token for the `foreman` Gatus endpoints
  (any random string; the Gatus playbook reads the same variable).
- `foreman_argocd_token`: from `argocd account generate-token --account
  foreman`. It is used only to sync after Dave explicitly requests a merge.

## Operating

```sh
ssh root@foreman systemctl start foreman.service         # review now
ssh root@foreman systemctl start foreman-digest.service  # report now
ssh root@foreman systemctl start foreman-commands.service  # act on /foreman comments now
ssh root@foreman journalctl -u 'foreman*' -f
```

To review a commit again, delete its review comment. Each review carries a
hidden `foreman:review sha=<commit>` marker, and the worker skips any commit
whose marker is already on the PR.
