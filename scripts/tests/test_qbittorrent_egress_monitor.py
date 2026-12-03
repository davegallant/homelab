import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location(
    'egress_check', ROOT / 'kubernetes/apps/qbittorrent-egress/monitor/check.py'
)
check = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(check)

HIGH, LOW = check.HIGH_PRIORITY, check.LOW_PRIORITY
UNREACHABLE = 'Could not reach Mullvad IP check after 3 attempts: timed out'
EMPTY = {'unreachableSince': '', 'escalatedAt': ''}


class EchoTest(unittest.TestCase):
    def test_retry_recovers_from_transient_error(self):
        calls = []

        def fetch(url):
            calls.append(url)
            if len(calls) < 3:
                raise OSError('Name does not resolve')
            return {'mullvad_exit_ip': True}

        self.assertEqual(check.check_echo(fetch, sleep=lambda s: None), (True, None))
        self.assertEqual(len(calls), 3)

    def test_resolution_failure_is_retried_as_unreachable(self):
        import socket
        import urllib.error

        calls = []

        def fetch(url):
            calls.append(url)
            raise urllib.error.URLError(socket.gaierror(-2, 'Name does not resolve'))

        reached, failure = check.check_echo(fetch, sleep=lambda s: None)
        self.assertEqual(len(calls), check.ECHO_ATTEMPTS)
        self.assertFalse(reached)
        self.assertIn('Name does not resolve', failure)
        alerts, _ = check.decide(1000, {}, [], reached, failure)
        self.assertEqual([p for p, _ in alerts], [LOW])

    def test_non_mullvad_exit_is_reached_failure(self):
        reached, failure = check.check_echo(lambda url: {'mullvad_exit_ip': False}, sleep=lambda s: None)
        self.assertTrue(reached)
        self.assertEqual(failure, 'public echo is not a Mullvad exit')

    def test_all_attempts_failing_is_unreachable(self):
        def fetch(url):
            raise OSError('timed out')

        reached, failure = check.check_echo(fetch, sleep=lambda s: None)
        self.assertFalse(reached)
        self.assertIn('after 3 attempts', failure)


class DecideTest(unittest.TestCase):
    def test_leak_alerts_high_immediately(self):
        alerts, state = check.decide(1000, {}, [], True, 'public echo is not a Mullvad exit')
        self.assertEqual(alerts, [(HIGH, 'public echo is not a Mullvad exit')])
        self.assertEqual(state, EMPTY)

    def test_healthy_run_is_silent(self):
        self.assertEqual(check.decide(1000, {}, [], True, None), ([], EMPTY))

    def test_first_unreachable_run_alerts_low_once(self):
        alerts, state = check.decide(1000, {}, [], False, UNREACHABLE)
        self.assertEqual([p for p, _ in alerts], [LOW])
        self.assertEqual(state, {'unreachableSince': '1000', 'escalatedAt': ''})
        alerts, _ = check.decide(1300, state, [], False, UNREACHABLE)
        self.assertEqual(alerts, [])

    def test_escalates_after_thirty_minutes_then_hourly(self):
        state = {'unreachableSince': '1000', 'escalatedAt': ''}
        alerts, state = check.decide(1000 + 1800, state, [], False, UNREACHABLE)
        self.assertEqual([p for p, _ in alerts], [HIGH])
        self.assertIn('unreachable for 30 min', alerts[0][1])
        self.assertEqual(state['escalatedAt'], '2800')
        self.assertEqual(check.decide(2800 + 1800, state, [], False, UNREACHABLE)[0], [])
        self.assertEqual([p for p, _ in check.decide(2800 + 3600, state, [], False, UNREACHABLE)[0]], [HIGH])

    def test_recovery_after_escalation_alerts_low_and_resets(self):
        state = {'unreachableSince': '1000', 'escalatedAt': '2800'}
        alerts, new_state = check.decide(4000, state, [], True, None)
        self.assertEqual(alerts, [(LOW, 'Mullvad IP check reachable again after 50 min')])
        self.assertEqual(new_state, EMPTY)

    def test_recovery_before_escalation_is_silent(self):
        state = {'unreachableSince': '1000', 'escalatedAt': ''}
        self.assertEqual(check.decide(1300, state, [], True, None), ([], EMPTY))

    def test_policy_failure_stays_high_while_unreachable(self):
        alerts, _ = check.decide(1000, {}, ['policy finalizer missing'], False, UNREACHABLE)
        self.assertIn((HIGH, 'policy finalizer missing; ' + UNREACHABLE), alerts)


if __name__ == '__main__':
    unittest.main()
