# LAN gateway

A Caddy Deployment on `192.168.1.186:443` that lets home-LAN and Wi-Fi clients
reach apps already public through Pangolin without the VPS round trip, plus a
few private apps that have no Pangolin resource (see
[Private apps](#private-apps)). AdGuard
answers `<app>.davegallant.ca` with `192.168.1.186` only for clients in
`clientCidrs` (the LAN `192.168.1.0/24` and the Wi-Fi VLAN `192.168.20.0/24`,
routed by OPNsense without NAT; opnsense-iac rule `wifi_pass_lan_gateway`
allows it to 443). The Nokia Beacon may proxy Wi-Fi DNS, so AdGuard can see
`192.168.20.17` instead of each client; it is inside the Wi-Fi range either
way. Tailnet clients query AdGuard from `100.x` and keep the
public answer, because no subnet route reaches the LAN from away.

Tailnet clients query AdGuard from `100.x` wherever they are, so they get the
`lan-gateway` tailnet node's IP instead (rule with `client=100.64.0.0/10`).
The `lan-gateway-tailnet` pod runs userspace Tailscale and forwards tailnet TCP
443 to the same Caddy Service: direct WireGuard at home, peer-to-peer away,
no VPS either way. Userspace WireGuard is slower than kernel; a remote 4K
remux may hit its ceiling.

Two client groups deliberately keep the public Pangolin answer:

- Talos nodes. Cluster DNS reaches AdGuard from the node IPs, and in-cluster
  clients (Forgejo runner, arca image pulls) cannot use this gateway, so
  `lanDnsClients` is `clientCidrs` minus the node addresses; `just lint` checks it
  against `kubernetes/cluster/vars.yaml`.
- Tagged tailnet nodes (Gatus, LXC hosts, `tag:external`). Gatus monitors the
  Pangolin path on purpose, and tagged ACLs do not allow the lan-gateway node.
  The tailnet rule lists untagged Headscale nodes only, read from Headscale
  each time the `adguard-home` and `gatus` playbooks run
  (`ansible/tasks/lan-gateway-tailnet-clients.yml`). A newly registered device
  uses Pangolin until those playbooks run again.

It is separate from the tailnet gateway on purpose. Both Cilium Gateways would
share the `reserved:ingress` identity, so admitting the LAN to one would admit
it to the tailnet-only apps on `192.168.1.185`. This pod has its own identity
and accepts only `clientCidrs` on TCP 8443.

## How it works

Split-horizon DNS picks the path, and the LAN gateway serves the same
hostnames over the LAN and the tailnet without going through the VPS.

```mermaid
flowchart LR
    subgraph home["Home LAN 192.168.1.0/24"]
        lanc["LAN or Wi-Fi client<br/>192.168.20.0/24 routed"]
        adg["AdGuard primary<br/>192.168.1.77"]
    end
    subgraph ts["Tailnet 100.64.0.0/10"]
        tsc["Tailnet client"]
        adgt["AdGuard primary and secondary<br/>tailnet IPs"]
    end
    subgraph cluster["Talos cluster"]
        pods["Pods<br/>CoreDNS: public answer"]
        nodes["Node traffic<br/>/etc/hosts: jellyfin to 192.168.1.186"]
        lg["LAN gateway Caddy<br/>192.168.1.186:443"]
        lgt["lan-gateway-tailnet<br/>100.100.0.3"]
    end
    vps["VPS (Pangolin)"]

    lanc -->|"*.davegallant.ca"| adg
    adg -->|"lanDnsClients: 192.168.1.186"| lg
    tsc -->|"*.davegallant.ca"| adgt
    adgt -->|"tailnetIP: 100.100.0.3"| lgt
    lgt -->|"TCP 443 forwarded to Caddy"| lg
    nodes -->|"host and remote-node ingress"| lg
    pods -->|"public answer"| vps
    lanc -.->|"off-LAN or no gateway answer"| vps
```

- **DNS.** AdGuard answers `*.davegallant.ca` with `192.168.1.186` for LAN
  clients in `lanDnsClients`, and with `tailnetIP` (`100.100.0.3`) for
  tailnet clients. Both come from `chart/values.yaml` through the managed
  AdGuard rule block.
- **Caddy.** The gateway admits only `clientCidrs`, the tailnet pod, and
  `host`/`remote-node` identities on 8443 (`chart/templates/ciliumpolicy.yaml`).
  Each app gets its own CiliumNetworkPolicy allowing Caddy to reach it.
- **Talos nodes.** Nodes are excluded from `lanDnsClients`, so cluster DNS
  still returns the public address to pods. Node-level traffic resolves
  `jellyfin.davegallant.ca` through a Talos `extraHostEntries` entry pointing
  at `192.168.1.186`, so containerd image pulls from Jellyfin use the gateway.
- **Gotify** is not an app here. Its LAN and tailnet rules live in
  `lan_extra_adguard_rules` (`ansible/group_vars/all/vars.yaml`).

## Adding an app

[`chart/values.yaml`](chart/values.yaml) is the single source: the chart,
both AdGuard instances and the coverage check all read it.
`scripts/check_lan_gateway_coverage.py` (part of `just lint`) fails when a
Newt workload is in neither `apps` nor `excluded`, when an entry has no Newt
workload, or when an app namespace is missing from the AppProject.
`just check-lan-gateway-pangolin` also compares live Pangolin hostnames.

1. Confirm the Pangolin resource has no Pangolin authentication; this path
   bypasses it.
2. Add the `apps` entry and the namespace to `homelab-lan-gateway` in
   [`project-lan-gateway.yaml`](../argocd/project-lan-gateway.yaml);
   `kubectl apply` the project.
3. Push, sync `lan-gateway` (no prune, no force), and prove the route with
   `curl --resolve <host>:443:192.168.1.186` and `:100.100.0.3`.
4. Only then publish DNS: `just run adguard-home --tags adguard_lan_gateway`
   (primary; replaces only the marked rule block) and `just run gatus`
   (secondary resolver, rendered from the same values).
5. Verify with ordinary DNS from a LAN client and a tailnet client, and that
   Pangolin still works.

## Private apps

`privateApps` in [`chart/values.yaml`](chart/values.yaml) lists apps that
are not public at all, for a LAN device that cannot run Tailscale (none
today). They get the same Caddy site, backend policy and AdGuard
rules as `apps`, but no public DNS record exists, so the hostname resolves
only through AdGuard: on the LAN and on untagged tailnet nodes.

Use it only for an app with its own login. The LAN authenticates nobody:
the TV, IoT devices and guests share it. Sensitive apps stay tailnet-only,
where Headscale identifies every device. The coverage check requires a
reason and fails if the app runs Newt (a public app belongs in `apps`);
`just check-lan-gateway-pangolin` fails if Pangolin publishes the hostname.

To add one, add the entry and its namespace in the AppProject, then follow
steps 3 to 5 above.

## Applied by hand

[`namespace.yaml`](namespace.yaml) (also via the `pod-security` tag of
`gitops-secrets.yml`), [`lb.yaml`](lb.yaml) and [`storage.yaml`](storage.yaml): the project is
namespace-scoped only. The TLS Secret is issued by cert-manager (below).
The `lan-gateway-tailscale-auth` Secret holds a single-use, one-hour
Headscale pre-auth key (user `dave`), applied once and not kept in Vault:
`TS_AUTH_ONCE` means it is needed only if the state PVC is lost, and then a
fresh key is required anyway.

## Certificate

`*.davegallant.ca` comes from cert-manager (`lan-gateway/lan-gateway-wildcard`
into `lan-gateway-wildcard-acme`; see [cert-manager](../cert-manager/README.md)).
Caddy reads certificate files only at startup, so the namespaced Reloader
(`lan-gateway-reloader` Application) restarts the Deployment when the Secret
changes. Reloader's Role covers `lan-gateway` only.
