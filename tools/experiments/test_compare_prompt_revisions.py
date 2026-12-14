import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from compare_prompt_revisions import compare


def sample():
    base = dict(index=1, contentHash="same", fileId=33, startLine=5, endLine=8, probes=2,
                parseStatus="PARSED", gitFocus="HISTORY", http=200, modelName="model", providerName="provider",
                promptVersion="ai-review/v5", items=1, omitted=0, cases=2, verified=1, unverified=1,
                contradicted=0, latencyMillis=100, inputTokens=300, outputTokens=150)
    original = dict(base, promptHash="old", directionOnly=1)
    updated = dict(base, promptHash="new", directionOnly=0)
    return dict(index=1, contentHash="same",
                original=dict(passed=False, attempts=[original]), updated=dict(passed=True, attempts=[updated]))


class PromptTests(unittest.TestCase):
    def test_rates_do_not_mix_network_errors_or_verification_with_quality(self):
        row = sample()
        runs = row["updated"]["attempts"]
        runs.insert(0, dict(runs[0], http=429))
        stats = compare([row])
        self.assertEqual(stats["initial"]["count"], 0)
        self.assertEqual(stats["matched"]["wins"], [1])
        self.assertEqual(stats["matched"]["updated"]["tokens"], 450)
        self.assertEqual(stats["matched"]["original"]["proseFunctions"], 1)
        self.assertEqual(stats["matched"]["original"]["checkedFunctions"], 1)
        self.assertEqual(stats["matched"]["original"]["passed"], 0)

    def test_uses_consent_hashes_and_normalized_enrichment_when_available(self):
        row = sample()
        row.update(fullContextHashes=["first", "second"], enrichedHash="normalized")
        row["original"]["attempts"][0]["contextHash"] = "first"
        run = row["updated"]["attempts"][0]
        run.update(contextHash="second", enrichedHash="normalized")
        self.assertEqual(compare([row])["matched"]["count"], 1)
        run["enrichedHash"] = "altered"
        with self.assertRaises(ValueError):
            compare([row])
        run.update(enrichedHash="normalized", contextHash="third")
        with self.assertRaises(ValueError):
            compare([row])

    def test_lost_text_keeps_telemetry_without_manual_score(self):
        row = sample()
        row["updated"].update(passed=None, unscored=True)
        stats = compare([row])["matched"]
        self.assertEqual(stats["updated"]["verified"], 1)
        self.assertEqual(stats["scoredCount"], 0)
        self.assertEqual(stats["losses"], [])
        self.assertEqual(stats["wins"], [])

    def test_rejects_changed_evidence_or_unfair_comparison(self):
        for change in (dict(contentHash="different"), dict(promptHash="old"), dict(probes=3),
                       dict(modelName="different"), dict(verified=2), dict(items=0)):
            row = sample()
            row["updated"]["attempts"][0].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                compare([row])
        row = sample()
        row["original"]["attempts"] *= 2
        with self.assertRaises(ValueError):
            compare([row])
