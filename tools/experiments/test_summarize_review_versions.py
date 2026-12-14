import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from summarize_review_versions import VERSIONS, summarize


def sample(i):
    row = {"index": i, "contentHash": "shared"}
    for v in VERSIONS:
        response = dict(index=i, contentHash="shared", http=200, promptVersion="ai-review/" + v,
                        providerName="provider", modelName="model", promptHash="hash" + v, items=1,
                        verified=0, unverified=1, contradicted=0, cases=1,
                        latencyMillis=100 * i, inputTokens=200, outputTokens=50)
        row[v] = dict(attempts=[response], passed=v == "v5")
    return row


class SummaryTest(unittest.TestCase):
    def test_separates_recovery_from_initial_availability(self):
        row = sample(1)
        row["v4"]["attempts"].insert(0, dict(index=1, contentHash="shared", http=502))
        result = summarize([row, sample(2)])
        self.assertEqual(result["initial"]["indices"], [2])
        self.assertEqual(result["matched"]["v4"]["winsV5"], [1, 2])
        self.assertEqual(result["matched"]["v5"]["latencyMs"], 150)
        self.assertEqual(result["versions"]["v4"]["requests"], 3)

    def test_empty_reports_stay_in_denominator(self):
        row = sample(1)
        row["v3"]["attempts"][0]["items"] = 0
        result = summarize([row])
        self.assertEqual(result["matched"]["count"], 1)
        self.assertEqual(result["versions"]["v3"]["visible"], 0)

    def test_refuses_mismatch_or_successful_reroll(self):
        row = sample(1)
        row["v5"]["attempts"][0]["contentHash"] = "changed"
        with self.assertRaises(ValueError):
            summarize([row])
        row = sample(2)
        row["v5"]["attempts"] *= 2
        with self.assertRaises(ValueError):
            summarize([row])

    def test_missing_responses_have_no_manual_score(self):
        row = sample(1)
        row["v3"]["attempts"][0]["http"] = 502
        with self.assertRaises(ValueError):
            summarize([row])
        row["v3"]["passed"] = None
        self.assertEqual(summarize([row])["matched"]["count"], 0)
