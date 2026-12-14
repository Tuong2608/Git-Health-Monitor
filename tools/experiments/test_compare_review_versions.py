"""Regression tests for the paired, explicitly opt-in benchmark. No network."""
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import compare_review_versions as compare


def preview():
    return {
        "contextHash": "hash", "providerName": "mistral", "providerAvailable": True,
        "context": {"snapshotId": "1", "fileId": "24", "headSha": compare.SHA, "excerpts": [{
            "commitSha": compare.SHA, "startLine": 39, "endLine": 59,
            "path": "src/main/java/org/springframework/samples/petclinic/owner/PetValidator.java",
            "content": "void validate(Object PRIVATE_SOURCE) {}",
        }]},
    }


class ComparisonTests(unittest.TestCase):
    def run_bench(self, *args):
        argv = ["compare", "--base", "http://127.0.0.1:8888", "--version", "v4",
                "--limit", "1", "--out", str(self.out), *args]
        with patch.object(sys, "argv", argv), redirect_stdout(StringIO()) as stdout:
            compare.main()
        self.assertNotIn("PRIVATE", stdout.getvalue())
        self.assertNotIn("PRIVATE", self.out.read_text())
        return json.loads(self.out.read_text())[0]

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.out = Path(temp.name) / "measure.json"

    @patch.object(compare, "post")
    def test_preview_is_default(self, post):
        post.return_value = (200, preview())
        self.assertNotIn("http", self.run_bench())
        self.assertEqual(post.call_count, 1)
        self.assertTrue(post.call_args.args[0].endswith("-preview"))

    @patch.object(compare, "post")
    def test_context_change_stops_before_consent(self, post):
        post.return_value = (200, preview())
        path = self.out.with_name("baseline.json")
        path.write_text('[{"index":1,"contentHash":"changed"}]')
        with self.assertRaisesRegex(RuntimeError, "Context mismatch"):
            self.run_bench("--live", "--baseline", str(path))
        self.assertEqual(post.call_count, 1)

    @patch.object(compare, "post")
    def test_omissions_and_test_counts_without_saving_advice(self, post):
        post.side_effect = [(200, preview()), (200, {
            "metadata": {"contextHash": "hash", "promptVersion": "ai-review/v4"},
            "result": {"riskSummary": "PRIVATE_OUTPUT", "omittedCount": 1, "findings": [
                {"title": "PRIVATE_OUTPUT", "testCases": [{"input": "x"}, {"input": "y"}]}]},
        })]
        row = self.run_bench("--live")
        self.assertEqual((row["items"], row["cases"], row["omitted"]), (1, 2, 1))
        self.assertEqual(post.call_args.args[1], {"startLine": 39, "endLine": 59, "consent": True, "contextHash": "hash"})

    @patch.object(compare, "post")
    def test_provider_failure_does_not_trigger_retry(self, post):
        post.side_effect = [(200, preview()), (502, {"detail": "PRIVATE response contents"})]
        self.assertEqual(self.run_bench("--live")["error"], "HTTP_ERROR")
        self.assertEqual(post.call_count, 2)

    @patch.object(compare, "post")
    def test_rejects_wrong_snapshot_or_provider(self, post):
        bad = preview()
        bad["context"]["headSha"] = "bad"
        post.return_value = (200, bad)
        with self.assertRaises(ValueError):
            self.run_bench("--live")
        self.assertEqual(post.call_count, 1)

    @patch.object(compare, "post")
    def test_v5_baseline_compares_original_content_and_counts_cases(self, post):
        post.return_value = (200, preview())
        base = self.run_bench()
        path = self.out.with_name("baseline.json")
        path.write_text(json.dumps([base]), encoding="utf-8")
        enriched = preview()
        enriched["contextHash"] = "hash5"
        enriched["context"]["analysis"] = {"git": {"mode": "HISTORY"}, "status": "PARSED",
                                          "branches": [{"probes": ["PRIVATE"]}]}
        post.side_effect = [(200, enriched), (200, {
            "metadata": {"contextHash": "hash5", "promptVersion": "ai-review/v5", "providerAttempts": 2},
            "result": {"omittedCount": 1, "findings": [{"testCases": [{"input": "PRIVATE"}]}],
                       "checks": [{"cases": [{"verdict": "CONTRADICTED"}]}]},
        })]
        row = self.run_bench("--live", "--version", "v5", "--baseline", str(path))
        self.assertEqual(row["contentHash"], base["contentHash"])
        self.assertEqual(row["providerAttempts"], 2)
        self.assertEqual((row["contradicted"], row["verified"], row["probes"]), (1, 0, 1))
