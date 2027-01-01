import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible/playbooks/foreman/foreman.sh"


class ForemanReviewNotificationTests(unittest.TestCase):
    def test_scheduled_review_outcomes_are_left_to_the_morning_digest(self):
        source = SCRIPT.read_text()
        review_one = source.split("\nreview_one() {", 1)[1].split("\n}\n", 1)[0]

        self.assertNotIn('notify "', review_one)
        self.assertNotIn("queue_review_notification", review_one)
        self.assertIn("notify_failure_once", review_one)

    def test_morning_digest_still_lists_open_pull_requests(self):
        source = SCRIPT.read_text()
        digest = source.split("\ndigest() {", 1)[1].split("\n}\n", 1)[0]

        self.assertIn(
            'gh pr list --repo "$FOREMAN_REPO" --state open --limit 100', digest
        )
        self.assertIn('annotate_prs "$DIR/open.json" "foreman:review sha=" risk', digest)


if __name__ == "__main__":
    unittest.main()
