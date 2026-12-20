# cert-manager

Issues and renews the gateway wildcard certificates with Let's Encrypt
DNS-01 through deSEC, which serves `davegallant.ca`. Argo CD
(`homelab-platform`, manual sync) installs the chart, the
[su541 deSEC webhook](https://github.com/su541/cert-manager-desec-webhook)
([`desec-webhook/`](desec-webhook/)), and [`resources/`](resources/): the
`letsencrypt-staging` and `letsencrypt-production` ClusterIssuers and two
Certificates.

| Certificate | Secret | Served by |
|---|---|---|
| `tailnet-gateway/tailnet-gateway-wildcard` (`*.tail.davegallant.ca`) | `tailnet-gateway-wildcard-acme` | Cilium tailnet Gateway; Envoy reloads Secrets itself |
| `lan-gateway/lan-gateway-wildcard` (`*.davegallant.ca`) | `lan-gateway-wildcard-acme` | LAN gateway Caddy; Reloader restarts it on change |

Renewal runs 30 days before expiry (`renewBefore: 720h`) with a fresh key.
Propagation checks use `1.1.1.1`/`1.0.0.1` only: the LAN blocks Google DNS
and AdGuard answers split-horizon names.

deSEC TTLs are at least 3600s, so a resolver that cached an earlier challenge
value can hold a new challenge for up to an hour; cert-manager keeps retrying.
`ns2.desec.org` also lags `ns1.desec.io` by about 75s (measured 2026-12-20).
The 1.1.1.1 check can pass before ns2 has the record, and Let's Encrypt then
fails the challenge with NXDOMAIN. The order is retried with backoff well inside
the 30-day renewal window. Tailnet Caddy waits a fixed 3m for the same reason.

The `desec-cert-manager-token` Secret comes from Vault
`desec_cert_manager_token`: `just run talos-cluster/gitops-secrets --tags
cert-manager-desec`. The token's policy allows writes only to the `TXT`
RRsets `_acme-challenge` and `_acme-challenge.tail`; the dave/dns dnscontrol
config ignores those records. The ACME account keys live only in the
`letsencrypt-*-account` Secrets; losing them just registers a new account.

## Checks

```sh
kubectl get certificate -A
kubectl get clusterissuer
nix run nixpkgs#cmctl -- status certificate -n lan-gateway lan-gateway-wildcard
```

A stuck renewal shows as `Ready=False` with a failing Challenge
(`kubectl get challenge -A`); the previous certificate keeps serving until it
expires. Force a renewal with `cmctl renew -n <ns> <name>` and verify the
served fingerprint with `openssl s_client`.
