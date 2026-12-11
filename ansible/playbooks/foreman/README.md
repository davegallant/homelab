# foreman

An LXC that reviews pull requests on a timer. Every hour it lists open,
non-draft pull requests from the authors in `foreman_authors`. It runs an
agent on each head commit it has not reviewed yet, then posts the agent's
output as a PR comment. It never merges, pushes, approves, or deploys: Dave
stays the merge gate.

## Split between worker and agent

`foreman.sh` is the worker. It contains no agent-specific code. It runs
as root and does all the GitHub I/O: it lists PRs, clones the repository,
writes the context files, and posts the comment. The GitHub token reaches it
only as a systemd credential.

An adapter is the only agent-specific code. The worker runs it as the
unprivileged `agent` user, with an empty environment and no GitHub token.

## Notifications

Foreman sends Gotify messages through its own app, so you can mute or
prioritize it separately:

| Event | Priority |
|---|---|
| Review posted, risk low | 2 |
| Review posted, risk medium or unparsed | 5 |
| Review posted, risk high | 8 |
| Review failed (sent once per PR commit, not on every retry) | 8 |

The risk comes from the review's first line (`Risk: low|medium|high`), which
the prompt requires. An adapter therefore only has to print the review; it
needs no Gotify access.

## Adapter contract

An adapter is an executable at `adapters/<name>/adapter.sh`. The worker runs
it with:

- **stdin**: the prompt (`prompts/pr-review.md`).
- **Working directory**: a clone of the repository checked out at the PR's head
  commit.
- **`$AGENT_CONTEXT_DIR`**: `.agent-context/` in that directory, holding
  `pr.json` (PR metadata) and `pr.diff`.
- **`$HOME`**: the agent user's home, with credentials in
  `~/.config/foreman/agent.env`.

The adapter must:

- print the review as GitHub Markdown on stdout;
- exit 0 on success.

A non-zero exit or empty output posts nothing, and the worker retries on the
next run. Each run is killed after `foreman_timeout`.

An adapter directory holds three files:

| File | Purpose |
|---|---|
| `adapter.sh` | Runs the agent read-only, following the contract above |
| `install.yml` | Ansible tasks that install the agent's CLI |
| `agent.env.j2` | The agent's credentials, from Vault |

To switch agents, add a directory for the new agent and change
`foreman_adapter` in `main.yml`. The worker, prompt, timer, and comment
format stay the same.

## Secrets

Add these to `group_vars/all/secrets.yaml` with `just edit-secrets`:

- `foreman_github_token`: a fine-grained GitHub token scoped to this
  repository, with **Pull requests: read and write** and **Contents: read**.
- `foreman_gotify_token`: the token of a new Gotify application named
  **Foreman** (Gotify → Apps → Create application).
- `foreman_claude_token`: the output of `claude setup-token` (used by the
  `claude` adapter).

## Operating

```sh
systemctl start foreman.service     # run now
journalctl -u foreman -f            # follow a run (also in Loki)
systemctl list-timers foreman.timer
```

To review a commit again, delete its comment. Each comment carries a hidden
`foreman:review sha=<commit>` marker, and the worker skips any commit
whose marker is already on the PR.
