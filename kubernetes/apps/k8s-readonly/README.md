# Read-only Kubernetes API proxy

Tailnet-only, read-only Kubernetes API access for Muse.
[Production values](values.production.yaml) define the Caddy proxy;
[RBAC](rbac.yaml) defines caller permissions. Inbound traffic uses the shared
[tailnet gateway](../tailnet-gateway/README.md).

## Authentication

Callers authenticate themselves. Muse sends its `muse` ServiceAccount token as
`Authorization: Bearer`, Caddy forwards it, and the API server checks it. The
proxy pod mounts no ServiceAccount token, so network reach alone grants
nothing. Caddy answers 401 without a bearer token, 405 for anything but
GET/HEAD, and 403 for upgrades and exec, attach, port-forward or proxy paths.
Its access log redacts the Authorization header.

The token lives in the hand-applied `muse-token` Secret, with a copy in Vault as
`muse_k8s_readonly_token`. Delete the Secret to revoke it; recreate it and
update Muse to rotate. Add a new caller as its own ServiceAccount and token
bound to the same ClusterRole, never by sharing Muse's.

## Verification

Repeat after gateway, proxy, RBAC or network policy changes, from Muse or with
Muse's token over ordinary trusted hostname HTTPS:

- With the token: GET PVs, PVCs, Velero backups and pod logs succeeds; GET
  Secrets returns 403.
- Without a token: 401. With an invalid token: 401.
- POST returns 405; exec and node proxy paths return 403.

A route marked Accepted or a forced-address request does not prove client DNS,
trusted TLS or API permissions.
