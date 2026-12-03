"""Check policy reconciliation and the monitor pod's actual Mullvad exit.

A reachable echo that reports a non-Mullvad exit, or broken policy/Argo state,
alerts at high priority on every run. An unreachable echo (DNS failure or
timeout) means egress is down, not leaking: it is retried, reported once
silently, and escalated only after it persists. Streak state lives in a
ConfigMap so it survives between CronJob runs.
"""

import json
import os
import ssl
import time
import urllib.request
from pathlib import Path

API = "https://192.168.1.210:6443"
STATE_PATH = "/api/v1/namespaces/qbittorrent/configmaps/qbittorrent-egress-monitor-state"
ECHO_URL = "https://am.i.mullvad.net/json"
ECHO_ATTEMPTS = 3
ECHO_RETRY_DELAY = 10
HIGH_PRIORITY = 8
# Gotify clients deliver priorities 1-3 without sound.
LOW_PRIORITY = 2
ESCALATE_AFTER = 30 * 60
REPEAT_ESCALATION_EVERY = 60 * 60


def get_json(url, *, token=None, context=None, method="GET", body=None):
    headers = {"Authorization": "Bearer " + token} if token else {}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/merge-patch+json"
        data = json.dumps(body).encode()
    request = urllib.request.Request(url, headers=headers, data=data, method=method)
    with urllib.request.urlopen(request, context=context, timeout=15) as response:
        return json.load(response)


def check_cluster(token, context):
    failures = []
    checks = {
        "policy": "/apis/cilium.io/v2/ciliumegressgatewaypolicies/qbittorrent",
        "argo": "/apis/argoproj.io/v1alpha1/namespaces/argocd/applications/qbittorrent-egress",
    }
    for name, path in checks.items():
        try:
            result = get_json(API + path, token=token, context=context)
            if name == "policy":
                metadata = result["metadata"]
                if metadata.get("deletionTimestamp"):
                    failures.append("policy is Terminating")
                if metadata.get("annotations", {}).get("protected") != "do-not-delete":
                    failures.append("protected annotation missing")
                if "homelab.davegallant.ca/protect-egress" not in metadata.get("finalizers", []):
                    failures.append("policy finalizer missing")
            else:
                status = result.get("status", {})
                if status.get("sync", {}).get("status") != "Synced":
                    failures.append("policy Application is not Synced")
                if status.get("health", {}).get("status") != "Healthy":
                    failures.append("policy Application is not Healthy")
        except Exception as error:
            failures.append(name + " check failed: " + type(error).__name__)
    return failures


def check_echo(fetch=get_json, sleep=time.sleep):
    """Return (reached, failure). reached is False only if every attempt failed."""
    reason = None
    for attempt in range(ECHO_ATTEMPTS):
        if attempt:
            sleep(ECHO_RETRY_DELAY)
        try:
            result = fetch(ECHO_URL)
        except Exception as error:
            reason = getattr(error, "reason", error)
            continue
        if result.get("mullvad_exit_ip") is not True:
            return True, "public echo is not a Mullvad exit"
        return True, None
    return False, "Could not reach Mullvad IP check after {} attempts: {}".format(
        ECHO_ATTEMPTS, reason
    )


def decide(now, state, hard_failures, reached, echo_failure):
    """Return (alerts, new_state). alerts is a list of (priority, message)."""
    alerts = []
    since = int(state.get("unreachableSince") or 0)
    escalated = int(state.get("escalatedAt") or 0)
    new_state = {"unreachableSince": "", "escalatedAt": ""}

    if reached:
        if escalated:
            minutes = (now - since) // 60 if since else 0
            alerts.append((LOW_PRIORITY, "Mullvad IP check reachable again after {} min".format(minutes)))
        failures = hard_failures + ([echo_failure] if echo_failure else [])
        if failures:
            alerts.append((HIGH_PRIORITY, "; ".join(failures)))
        return alerts, new_state

    if hard_failures:
        alerts.append((HIGH_PRIORITY, "; ".join(hard_failures + [echo_failure])))
    if not since:
        since = now
        alerts.append((LOW_PRIORITY, echo_failure + " (escalates after {} min)".format(ESCALATE_AFTER // 60)))
    elif now - since >= ESCALATE_AFTER and (
        not escalated or now - escalated >= REPEAT_ESCALATION_EVERY
    ):
        escalated = now
        alerts.append(
            (HIGH_PRIORITY, echo_failure + " (unreachable for {} min)".format((now - since) // 60))
        )
    new_state = {"unreachableSince": str(since), "escalatedAt": str(escalated) if escalated else ""}
    return alerts, new_state


def notify(priority, message):
    payload = json.dumps(
        {"title": "qBittorrent egress guard", "message": message, "priority": priority}
    ).encode()
    try:
        request = urllib.request.Request(
            os.environ["GOTIFY_URL"].rstrip("/") + "/message",
            data=payload,
            headers={"X-Gotify-Key": os.environ["GOTIFY_TOKEN"], "Content-Type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=15) as response:
            return response.status
    except Exception as error:
        return type(error).__name__


def main():
    token = Path("/var/run/secrets/kubernetes.io/serviceaccount/token").read_text()
    context = ssl.create_default_context(
        cafile="/var/run/secrets/kubernetes.io/serviceaccount/ca.crt"
    )
    hard_failures = check_cluster(token, context)
    reached, echo_failure = check_echo()

    state = None
    try:
        state = get_json(API + STATE_PATH, token=token, context=context).get("data") or {}
    except Exception as error:
        hard_failures.append("monitor state unreadable: " + type(error).__name__)

    now = int(time.time())
    if state is None:
        # Without streak state, fail loud rather than silently.
        alerts = [(HIGH_PRIORITY, "; ".join(hard_failures + ([echo_failure] if echo_failure else [])))]
        new_state = None
    else:
        alerts, new_state = decide(now, state, hard_failures, reached, echo_failure)

    if new_state is not None and new_state != {k: state.get(k, "") for k in new_state}:
        try:
            get_json(API + STATE_PATH, token=token, context=context, method="PATCH", body={"data": new_state})
        except Exception as error:
            alerts.append((HIGH_PRIORITY, "monitor state update failed: " + type(error).__name__))

    sent = [{"priority": p, "message": m, "status": notify(p, m)} for p, m in alerts]
    print(json.dumps({"reached": reached, "failures": hard_failures + ([echo_failure] if echo_failure else []),
                      "state": new_state, "alerts": sent}))
    if hard_failures or echo_failure:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
