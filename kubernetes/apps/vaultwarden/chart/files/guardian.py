"""Vaultwarden update guardian.

Modes:
  verify  Argo CD PostSync gate. Retries the health checks for a few minutes and
          exits non-zero if they never pass, which fails the sync (Foreman then
          marks the PR deploy-failed and alerts).
  guard   CronJob. Records the last image that passed every check, alerts on an
          update, rolls back an image that never became healthy (restoring the
          pre-start database snapshot through the initContainer), pages when the
          last good image stays down, and alerts on release lag.

Git is the source of truth for the image. A rollback patches the live
Deployment only; Argo CD then shows OutOfSync and Foreman stops merging
Vaultwarden updates until Dave reverts or pins the version in Git.

Stdlib only. The Gotify token, the expected DOMAIN, and the service account
token are the only secrets this process sees.
"""

import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

NAMESPACE = os.environ.get("NAMESPACE", "vaultwarden")
DEPLOYMENT = "vaultwarden"
STATE_CM = "vaultwarden-guardian-state"
SERVICE_URL = os.environ.get("SERVICE_URL", "http://vaultwarden.vaultwarden.svc:8080")
API = os.environ.get("KUBE_API", "https://192.168.1.210:6443")
SA_DIR = "/var/run/secrets/kubernetes.io/serviceaccount"
RELEASES_URL = "https://api.github.com/repos/dani-garcia/vaultwarden/releases?per_page=30"
SECURITY_PATTERN = re.compile(r"security|CVE-\d|GHSA-|vulnerab", re.IGNORECASE)
TS_FORMAT = "%Y%m%dT%H%M%SZ"
HIGH = 8
NORMAL = 5
LAG_CHECK_EVERY = 6 * 3600
LAG_ALERT_EVERY = 24 * 3600
SECURITY_ALERT_EVERY = 12 * 3600
DOWN_ALERT_EVERY = 6 * 3600


def env_int(name, default):
    return int(os.environ.get(name, default))


def log(message):
    print(datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), message, flush=True)


# --- pure helpers (unit tested) ---------------------------------------------

def image_version(image):
    """docker.io/vaultwarden/server:1.37.5@sha256:... -> 1.37.5"""
    ref = image.split("@", 1)[0]
    tag = ref.rsplit(":", 1)[1] if ":" in ref.rsplit("/", 1)[-1] else ""
    return tag


def version_key(version):
    parts = re.findall(r"\d+", version)
    return tuple(int(p) for p in parts[:3]) if parts else ()


def newer_releases(releases, running):
    current = version_key(running)
    out = []
    for release in releases:
        if release.get("draft") or release.get("prerelease"):
            continue
        tag = release.get("tag_name", "")
        if version_key(tag) and version_key(tag) > current:
            out.append(release)
    return out


def parse_time(value):
    return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp()


def lag_findings(releases, running, now, lag_days, security_hours):
    """Return (lag_message, security_message); either may be None."""
    newer = newer_releases(releases, running)
    if not newer:
        return None, None
    oldest = min(newer, key=lambda r: parse_time(r["published_at"]))
    latest = max(newer, key=lambda r: version_key(r["tag_name"]))
    lag = None
    age = now - parse_time(oldest["published_at"])
    if age > lag_days * 86400:
        lag = "running %s; %s was released %d days ago (latest %s)" % (
            running, oldest["tag_name"], age // 86400, latest["tag_name"])
    security = None
    for release in sorted(newer, key=lambda r: parse_time(r["published_at"])):
        if not SECURITY_PATTERN.search((release.get("body") or "") + " " + (release.get("name") or "")):
            continue
        hours = (now - parse_time(release["published_at"])) / 3600
        if hours > security_hours:
            security = "running %s; %s mentions security fixes and is %d hours old" % (
                running, release["tag_name"], hours)
        break
    return lag, security


def decide(state, image, healthy, rollback_after, down_after):
    """Return (actions, new_state). Actions: notify-update, rollback, page-down, record-good."""
    state = dict(state)
    actions = []
    last_good = state.get("lastGoodImage", "")
    if healthy:
        if image != last_good:
            if last_good:
                actions.append("notify-update")
            actions.append("record-good")
            state["lastGoodImage"] = image
        state["failCount"] = "0"
        state["failingImage"] = ""
        return actions, state

    if state.get("failingImage") != image:
        state["failingImage"] = image
        state["failCount"] = "0"
    state["failCount"] = str(int(state.get("failCount") or 0) + 1)
    failures = int(state["failCount"])
    if last_good and image != last_good:
        if failures >= rollback_after:
            actions.append("rollback")
    elif failures >= down_after:
        actions.append("page-down")
    return actions, state


# --- I/O ----------------------------------------------------------------------

def http(url, *, method="GET", body=None, headers=None, context=None, timeout=15):
    data = json.dumps(body).encode() if body is not None else None
    headers = dict(headers or {})
    if data is not None and not any(k.lower() == "content-type" for k in headers):
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request, context=context, timeout=timeout) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()


class Kube:
    def __init__(self):
        with open(SA_DIR + "/token") as handle:
            self.token = handle.read().strip()
        self.context = ssl.create_default_context(cafile=SA_DIR + "/ca.crt")

    def call(self, path, method="GET", body=None, content_type=None):
        headers = {"Authorization": "Bearer " + self.token}
        if content_type:
            headers["Content-Type"] = content_type
        status, raw = http(API + path, method=method, body=body, headers=headers, context=self.context)
        if status >= 300:
            raise RuntimeError("%s %s -> %s" % (method, path, status))
        return json.loads(raw)

    def deployment(self):
        return self.call("/apis/apps/v1/namespaces/%s/deployments/%s" % (NAMESPACE, DEPLOYMENT))

    def state(self):
        cm = self.call("/api/v1/namespaces/%s/configmaps/%s" % (NAMESPACE, STATE_CM))
        return cm.get("data") or {}

    def save_state(self, data):
        self.call("/api/v1/namespaces/%s/configmaps/%s" % (NAMESPACE, STATE_CM), method="PATCH",
                  body={"data": data}, content_type="application/merge-patch+json")


def container_image(deployment, name="vaultwarden"):
    for container in deployment["spec"]["template"]["spec"]["containers"]:
        if container["name"] == name:
            return container["image"]
    raise RuntimeError("container %s not found" % name)


def health_checks(expected_version, expected_domain):
    """Return a list of failures; empty means healthy."""
    failures = []

    def check(name, fn):
        try:
            problem = fn()
        except Exception as error:  # network errors, bad JSON
            problem = type(error).__name__
        if problem:
            failures.append("%s: %s" % (name, problem))

    def alive():
        status, _ = http(SERVICE_URL + "/alive")
        return None if status == 200 else "HTTP %s" % status

    def version():
        status, raw = http(SERVICE_URL + "/api/version")
        if status != 200:
            return "HTTP %s" % status
        running = json.loads(raw)
        return None if running == expected_version else "running %s, expected %s" % (running, expected_version)

    def config():
        status, raw = http(SERVICE_URL + "/api/config")
        if status != 200:
            return "HTTP %s" % status
        vault = json.loads(raw).get("environment", {}).get("vault")
        return None if vault == expected_domain else "DOMAIN mismatch"

    def web_vault():
        status, raw = http(SERVICE_URL + "/")
        return None if status == 200 and b"<html" in raw.lower() else "HTTP %s" % status

    def login():
        status, _ = http(SERVICE_URL + "/identity/accounts/prelogin", method="POST",
                         body={"email": "guardian-healthcheck@invalid.example"})
        return None if status == 200 else "prelogin HTTP %s" % status

    def sync():
        status, _ = http(SERVICE_URL + "/api/sync")
        return None if status == 401 else "unauthenticated sync HTTP %s (expected 401)" % status

    def admin_blocked():
        status, _ = http(SERVICE_URL + "/admin")
        return None if status == 403 else "/admin HTTP %s through the proxy (expected 403)" % status

    def signups_closed():
        status, _ = http(SERVICE_URL + "/identity/accounts/register/send-verification-email", method="POST",
                         body={"email": "guardian-signup-probe@invalid.example", "name": "probe",
                               "receiveMarketingEmails": False})
        return None if status == 400 else "signup probe HTTP %s (expected 400)" % status

    for name, fn in (("alive", alive), ("version", version), ("config", config), ("web vault", web_vault),
                     ("login", login), ("sync", sync), ("admin", admin_blocked), ("signups", signups_closed)):
        check(name, fn)
    return failures


def gotify(title, message, priority):
    token = os.environ.get("GOTIFY_TOKEN", "")
    if not token:
        log("GOTIFY_TOKEN is empty; alert not sent: %s: %s" % (title, message))
        return False
    url = os.environ["GOTIFY_URL"].rstrip("/") + "/message"
    status, _ = http(url, method="POST", body={"title": title, "message": message, "priority": priority},
                     headers={"X-Gotify-Key": token})
    log("gotify %s -> %s" % (title, status))
    return status == 200


def rollback(kube, failing, good, good_since):
    env = [{"name": "RESTORE_FROM_IMAGE", "value": failing}, {"name": "RESTORE_AFTER", "value": good_since}]
    patch = {"spec": {"template": {
        "metadata": {"annotations": {"homelab.davegallant.ca/rolled-back-from": failing}},
        "spec": {
            "initContainers": [{"name": "prepare", "image": good, "env": env + [
                {"name": "VAULTWARDEN_IMAGE", "value": good}]}],
            "containers": [{"name": "vaultwarden", "image": good}, {"name": "db-snapshot", "image": good}],
        }}}}
    kube.call("/apis/apps/v1/namespaces/%s/deployments/%s" % (NAMESPACE, DEPLOYMENT), method="PATCH",
              body=patch, content_type="application/strategic-merge-patch+json")


def run_verify():
    kube = Kube()
    image = container_image(kube.deployment())
    expected = image_version(image)
    domain = os.environ["EXPECTED_DOMAIN"]
    deadline = time.time() + env_int("VERIFY_TIMEOUT", 300)
    while True:
        failures = health_checks(expected, domain)
        if not failures:
            log("verify passed for %s" % expected)
            return 0
        if time.time() > deadline:
            log("verify FAILED for %s: %s" % (expected, "; ".join(failures)))
            return 1
        log("verify retrying: %s" % "; ".join(failures))
        time.sleep(15)


def run_guard():
    kube = Kube()
    now = time.time()
    stamp = datetime.now(timezone.utc).strftime(TS_FORMAT)
    deployment = kube.deployment()
    image = container_image(deployment)
    version = image_version(image)
    state = kube.state()
    failures = health_checks(version, os.environ["EXPECTED_DOMAIN"])
    healthy = not failures
    log("image %s healthy=%s %s" % (version, healthy, "; ".join(failures)))

    previous_good = state.get("lastGoodImage", "")
    actions, state = decide(state, image, healthy, env_int("ROLLBACK_AFTER", 2), env_int("DOWN_AFTER", 3))
    if "record-good" in actions:
        state["lastGoodSince"] = stamp
    if "notify-update" in actions:
        gotify("Vaultwarden updated", "Now running %s (was %s). Web vault, config, login, and sync checks passed."
               % (version, image_version(previous_good)), NORMAL)
    if "rollback" in actions:
        if state.get("rolledBackFrom") == image:
            gotify("Vaultwarden rollback blocked",
                   "%s failed again after a previous rollback; not rolling back twice. Checks: %s"
                   % (version, "; ".join(failures)), HIGH)
        else:
            rollback(kube, image, previous_good, state.get("lastGoodSince", ""))
            state["rolledBackFrom"] = image
            state["failCount"] = "0"
            gotify("Vaultwarden rolled back",
                   "%s failed health checks %s times (%s). Rolled back to %s and restored the pre-update "
                   "database snapshot; the failed-version database is kept under /data/backups/rolled-back. "
                   "Argo CD is now OutOfSync: revert or pin the version in Git."
                   % (version, env_int("ROLLBACK_AFTER", 2), "; ".join(failures),
                      image_version(previous_good)), HIGH)
    if "page-down" in actions:
        last = float(state.get("lastDownAlert") or 0)
        if now - last > DOWN_ALERT_EVERY:
            gotify("Vaultwarden is down", "%s failed health checks %s runs in a row: %s"
                   % (version, state["failCount"], "; ".join(failures)), HIGH)
            state["lastDownAlert"] = str(int(now))

    if now - float(state.get("lastLagCheck") or 0) > LAG_CHECK_EVERY:
        try:
            status, raw = http(RELEASES_URL, headers={"Accept": "application/vnd.github+json",
                                                      "User-Agent": "homelab-vaultwarden-guardian"})
            if status != 200:
                raise RuntimeError("GitHub HTTP %s" % status)
            lag, security = lag_findings(json.loads(raw), version, now, env_int("LAG_DAYS", 7),
                                         env_int("SECURITY_LAG_HOURS", 24))
            state["lastLagCheck"] = str(int(now))
            if lag and now - float(state.get("lastLagAlert") or 0) > LAG_ALERT_EVERY:
                gotify("Vaultwarden update overdue", lag, NORMAL)
                state["lastLagAlert"] = str(int(now))
            if security and now - float(state.get("lastSecurityAlert") or 0) > SECURITY_ALERT_EVERY:
                gotify("Vaultwarden security update not applied", security, HIGH)
                state["lastSecurityAlert"] = str(int(now))
            log("lag check: %s / %s" % (lag or "current", security or "no overdue security release"))
        except Exception as error:
            log("lag check failed: %s" % error)

    kube.save_state(state)
    return 0


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "guard"
    sys.exit(run_verify() if mode == "verify" else run_guard())
