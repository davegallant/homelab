import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location(
    'vaultwarden_guardian', ROOT / 'kubernetes/apps/vaultwarden/chart/files/guardian.py'
)
guardian = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(guardian)

OLD = 'docker.io/vaultwarden/server:1.37.4@sha256:' + 'a' * 64
NEW = 'docker.io/vaultwarden/server:1.37.5@sha256:' + 'b' * 64
DAY = 86400


def release(tag, published, body='', prerelease=False):
    return {'tag_name': tag, 'published_at': published, 'body': body, 'name': tag,
            'draft': False, 'prerelease': prerelease}


class VersionTest(unittest.TestCase):
    def test_image_version_strips_digest(self):
        self.assertEqual(guardian.image_version(NEW), '1.37.5')

    def test_newer_releases_ignores_prereleases_and_older(self):
        releases = [release('1.37.5', '2026-11-01T00:00:00Z'), release('1.38.0-beta', '2026-11-02T00:00:00Z', prerelease=True),
                    release('1.37.3', '2026-09-01T00:00:00Z')]
        self.assertEqual([r['tag_name'] for r in guardian.newer_releases(releases, '1.37.4')], ['1.37.5'])


class LagTest(unittest.TestCase):
    def setUp(self):
        self.published = guardian.parse_time('2026-11-01T00:00:00Z')

    def test_current_version_has_no_findings(self):
        releases = [release('1.37.5', '2026-11-01T00:00:00Z')]
        self.assertEqual(guardian.lag_findings(releases, '1.37.5', self.published + 30 * DAY, 7, 24), (None, None))

    def test_lag_alerts_only_after_seven_days(self):
        releases = [release('1.37.5', '2026-11-01T00:00:00Z')]
        self.assertIsNone(guardian.lag_findings(releases, '1.37.4', self.published + 6 * DAY, 7, 24)[0])
        self.assertIn('1.37.5', guardian.lag_findings(releases, '1.37.4', self.published + 8 * DAY, 7, 24)[0])

    def test_security_release_alerts_after_a_day(self):
        releases = [release('1.37.5', '2026-11-01T00:00:00Z', body='Fixes GHSA-xxxx-yyyy')]
        self.assertIsNone(guardian.lag_findings(releases, '1.37.4', self.published + 3600, 7, 24)[1])
        self.assertIsNotNone(guardian.lag_findings(releases, '1.37.4', self.published + 25 * 3600, 7, 24)[1])

    def test_non_security_release_never_raises_security_alert(self):
        releases = [release('1.37.5', '2026-11-01T00:00:00Z', body='Web vault update')]
        self.assertIsNone(guardian.lag_findings(releases, '1.37.4', self.published + 3 * DAY, 7, 24)[1])


class DecideTest(unittest.TestCase):
    def test_first_healthy_run_records_without_notifying(self):
        actions, state = guardian.decide({}, OLD, True, 2, 3)
        self.assertEqual(actions, ['record-good'])
        self.assertEqual(state['lastGoodImage'], OLD)

    def test_healthy_update_notifies(self):
        actions, state = guardian.decide({'lastGoodImage': OLD}, NEW, True, 2, 3)
        self.assertEqual(actions, ['notify-update', 'record-good'])
        self.assertEqual(state['lastGoodImage'], NEW)

    def test_failed_update_rolls_back_after_threshold(self):
        actions, state = guardian.decide({'lastGoodImage': OLD}, NEW, False, 2, 3)
        self.assertEqual(actions, [])
        actions, state = guardian.decide(state, NEW, False, 2, 3)
        self.assertEqual(actions, ['rollback'])

    def test_last_good_image_down_pages_but_never_rolls_back(self):
        state = {'lastGoodImage': OLD}
        for _ in range(2):
            actions, state = guardian.decide(state, OLD, False, 2, 3)
            self.assertEqual(actions, [])
        actions, state = guardian.decide(state, OLD, False, 2, 3)
        self.assertEqual(actions, ['page-down'])

    def test_no_rollback_without_a_known_good_image(self):
        state = {}
        for _ in range(5):
            actions, state = guardian.decide(state, NEW, False, 2, 3)
        self.assertNotIn('rollback', actions)

    def test_recovery_resets_failures(self):
        _, state = guardian.decide({'lastGoodImage': OLD}, NEW, False, 2, 3)
        _, state = guardian.decide(state, NEW, True, 2, 3)
        self.assertEqual(state['failCount'], '0')


class HttpTest(unittest.TestCase):
    def capture(self, **kwargs):
        seen = {}

        class Response:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read(self): return b'{}'

        def urlopen(request, **_):
            seen['type'] = request.get_header('Content-type')
            return Response()

        original = guardian.urllib.request.urlopen
        guardian.urllib.request.urlopen = urlopen
        try:
            guardian.http('https://example.invalid', method='PATCH', body={}, **kwargs)
        finally:
            guardian.urllib.request.urlopen = original
        return seen['type']

    def test_explicit_patch_content_type_is_kept(self):
        self.assertEqual(self.capture(headers={'Content-Type': 'application/merge-patch+json'}),
                         'application/merge-patch+json')

    def test_json_is_the_default_body_type(self):
        self.assertEqual(self.capture(), 'application/json')


if __name__ == '__main__':
    unittest.main()
