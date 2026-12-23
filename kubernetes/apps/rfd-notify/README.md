# RFD Notify

RFD Notify scans two pages of the RedFlagDeals Hot Deals API every five
minutes, except from 02:45 through 03:05 UTC for the backup window, and sends
matches from the maintained expression list to Gotify. It
runs the pinned upstream `ghcr.io/davegallant/rfd-notify:2` image in the
`argo-workflows` namespace.

The expression list is kept in the live `rfd-notify-config` ConfigMap in
`argo-workflows`; it is intentionally not stored in Git. Edit it with
`kubectl --context homelab -n argo-workflows edit configmap rfd-notify-config`.
The ConfigMap is included in the `argo-workflows-daily` Velero backup. New
workflow pods read the edited ConfigMap on startup. Match history remains the
upstream Python `shelve` database on the `rfd-notify-state` PVC. The PVC
uses `local-path` with `volumeType: local`; it binds to one worker and is
mounted by a restricted state-keeper Deployment so the existing
`argo-workflows-daily` Velero schedule at 02:55 UTC can consistently see it.
Velero backs up the volume data and excludes Secrets. Recreate the
`rfd-notify-runtime-external` Secret from Vault before restoring or running the
workflow. Provision it after the namespace exists with
`just run talos-cluster/gitops-secrets --tags rfd-notify-secrets` and the
intended `talos_kube_context` extra var.

The runtime Secret's `APPRISE_URL` is built from the
`rfd_notify_gotify_token` Vault value, also used by RFD rising-deals. Argo
Workflows failure notifications use a separate `argo_workflows_gotify_token`
Vault value. Gaswatch continues to use its separate token. Only the workflow
pod can egress to DNS,
`forums.redflagdeals.com`, and `gotify.davegallant.ca` over HTTPS.
Avoid manual workflow submissions from 02:40 through 03:10 UTC while Velero
backs up the namespace and state files.

## Operations and recovery

Submit a one-off run with `argo submit --from cronwf/rfd-notify -n
argo-workflows`; inspect it with `argo logs <workflow-name> -n
argo-workflows`. Argo's global exit handler sends a Gotify notification for
Failed or Error workflows. Check the [Argo Workflows UI](https://argo-workflows.tail.davegallant.ca)
for schedule status and history.

The upstream notifier ignores Apprise's delivery result. A Gotify delivery
failure may therefore leave the Workflow successful and will not trigger the
global Argo failure notification.

For restore, provision the Secret from Vault, restore the `argo-workflows`
Velero backup's `rfd-notify-config` ConfigMap and `rfd-notify-state` volume to
a new local-path PVC with
`volumeType: local`, verify its worker binding, and then resume the CronWorkflow.
