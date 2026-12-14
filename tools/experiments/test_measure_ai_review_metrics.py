"""Unit tests for measure_ai_review_metrics (schema validation, allowlist checks, latency summary, and HTTP mock)."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import measure_ai_review_metrics as m


def _valid_result(ev_ids=("E1", "E2")):
    return {
        "riskSummary": "Tập tin có hotspot và độ phức tạp cao cần rà soát kỹ.",
        "evidence": [{"evidenceId": eid, "explanation": f"Giải thích {eid}"} for eid in ev_ids],
        "reviewChecklist": [{"text": "Kiểm tra ca biên", "evidenceIds": [ev_ids[0]]}],
        "refactorSuggestions": [{"text": "Tách helper nhỏ", "evidenceIds": [ev_ids[-1]]}],
        "limitations": ["Cần đối chiếu test thủ công."],
    }


class TestMeasureAiReviewMetrics(unittest.TestCase):
    def test_unavailable_function_skips_without_fabricating_a_range(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(m, "wait_health"), \
                patch.object(m, "resolve_snapshot", return_value=(1, 7)), patch.object(m, "call") as call:
            call.side_effect = [
                (200, {"items": [{"fileId": 1}], "page": 0, "hasNext": True}, 1),
                (200, {"items": [{"fileId": 2}]}, 1),
                (200, {"lineCount": 80, "startLine": 1, "endLine": 20}, 1),
                (503, {}, 1),
            ]
            rep = m.run_benchmark("local", "repo", 7, 180, 2, 40, False, Path(tmp) / "report.json")
            self.assertEqual(rep["selectedSamples"], 2)
            self.assertEqual(rep["evaluatedSamples"], 0)
            self.assertEqual(rep["skippedRanges"], 2)
            self.assertEqual(rep["reviewAttempts"], 0)
            self.assertTrue(all(c.args[1] == "GET" for c in call.call_args_list))

    def test_rejected_numeric_claim_is_counted_and_raw_code_is_not_saved(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(m, "wait_health"), \
                patch.object(m, "resolve_snapshot", return_value=(1, 7)), \
                patch.object(m, "run_security_checks", return_value={}), patch.object(m, "call") as call:
            call.side_effect = [
                (200, {"items": [{"fileId": 1, "nloc": 4}]}, 1),
                (200, {"lineCount": 29, "startLine": 24, "endLine": 29, "functionName": "test", "maxCcn": 2}, 1),
                (200, {"providerAvailable": True, "contextHash": "hash", "context": {"excerpts": ["PRIVATE_FIXTURE"]}}, 1),
                (502, {"code": "METRIC_MISMATCH", "detail": "PRIVATE_FIXTURE"}, 1),
            ]
            out = Path(tmp) / "report.json"
            rep = m.run_benchmark("local", "repo", 7, 180, 1, 200, False, out)
            self.assertEqual(rep["metricMismatchCount"], 1)
            self.assertEqual(rep["cases"][0]["endLine"], 29)
            self.assertEqual(rep["schemaPassCount"], 0)
            self.assertNotIn("PRIVATE_FIXTURE", out.read_text(encoding="utf-8"))

    def test_v4_real_line_and_evidence_required(self):
        excerpt = {"startLine": 20, "content": "int calc() {\n  return 0;\n}"}
        item = dict(title="Review", priority="LOW", category="LOGIC", confidence="MEDIUM",
                    observation="Returns zero", potentialImpact="Incorrect value", recommendation="Test a value",
                    codeReference="return 0;", startLine=21, endLine=21, evidenceIds=["E2"],
                    testCases=[{"input": "x=1", "expected": "return 0"}])
        res = dict(riskSummary="Example", limitations=["Partial input"], findings=[item], omittedCount=0)
        self.assertEqual(m.validate_review_output(res, {"E1", "E2"}, excerpt), (True, True, []))
        for change in (dict(startLine=20), dict(evidenceIds=["E1"]), dict(testCases=[]), dict(extra=1),
                       dict(codeReference="return 1;"), dict(evidenceIds=["E2","E2"])):
            changed = dict(res, findings=[dict(item, **change)])
            self.assertFalse(m.validate_review_output(changed, {"E1", "E2"}, excerpt)[0])

    def test_validate_review_output_valid(self):
        ok_schema, ok_allow, errs = m.validate_review_output(_valid_result(), {"E1", "E2"})
        self.assertTrue(ok_schema)
        self.assertTrue(ok_allow)
        self.assertEqual(errs, [])

    def test_v5_does_not_credit_unmatched_or_contradicted_probes(self):
        excerpt = {"startLine": 10, "content": "if (n > 0) apply();"}
        item = dict(title="Test", priority="LOW", category="LOGIC", confidence="MEDIUM",
                    observation="Branch", potentialImpact="Boundary", recommendation="Verify",
                    codeReference="n > 0", startLine=10, endLine=10, evidenceIds=["E2"],
                    testCases=[{"input": "n=0", "expected": "THEN"}])
        branch = dict(line=10, condition="n > 0", probes=[dict(input="n=0", entersThen=False)])
        check = dict(verdict="CONTRADICTED", cases=[dict(verdict="CONTRADICTED", explanation="skip")])
        res = dict(riskSummary="Example", limitations=["Partial"], findings=[item], omittedCount=0,
                   analysis=dict(status="PARSED", branches=[branch]), checks=[check])
        self.assertEqual(m.validate_review_output(res, {"E2"}, excerpt), (True, True, []))
        item["testCases"][0].update(expected="The callback runs", conditionTrue=True)
        self.assertEqual(m.validate_review_output(res, {"E2"}, excerpt), (True, True, []))
        item["testCases"][0]["conditionTrue"] = "true"
        self.assertFalse(m.validate_review_output(res, {"E2"}, excerpt)[0])
        item["testCases"][0]["conditionTrue"] = True
        check["cases"][0]["verdict"] = "VERIFIED"
        self.assertFalse(m.validate_review_output(res, {"E2"}, excerpt)[0])
        res["checks"] = []
        self.assertFalse(m.validate_review_output(res, {"E2"}, excerpt)[0])

    def test_validate_review_output_catches_hallucinated_evidence(self):
        bad = _valid_result(("E1", "E9"))
        ok_schema, ok_allow, errs = m.validate_review_output(bad, {"E1", "E2"})
        self.assertFalse(ok_schema)
        self.assertFalse(ok_allow)
        self.assertTrue(any("E9" in e for e in errs))

    def test_validate_review_output_catches_missing_keys(self):
        bad = {"riskSummary": "Thiếu key"}
        ok_schema, ok_allow, errs = m.validate_review_output(bad, {"E1"})
        self.assertFalse(ok_schema)
        self.assertFalse(ok_allow)
        self.assertEqual(errs, ["top-level keys mismatch"])

    def test_summarize_latency(self):
        self.assertIsNone(m.summarize([]))
        stats = m.summarize([10.0, 20.0, 30.0, 40.0])
        self.assertEqual(stats, {"n": 4, "minMs": 10.0, "medianMs": 25.0, "p95Ms": 40.0, "maxMs": 40.0})

    def test_end_to_end_local_mock_server(self):
        class MockHandler(BaseHTTPRequestHandler):
            def _send(self, code: int, payload):
                raw = json.dumps(payload).encode("utf-8") if not isinstance(payload, str) else payload.encode("utf-8")
                ctype = "application/json" if not isinstance(payload, str) else "text/plain"
                self.send_response(code)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

            def do_GET(self):
                if self.path == "/api/health":
                    self._send(200, "OK")
                elif self.path.startswith("/api/snapshots/7"):
                    if self.path.endswith("/ai-review-range"):
                        self._send(200, {"startLine": 55, "endLine": 99, "lineCount": 110,
                                         "functionName": "calculate", "maxCcn": 8})
                    elif "hotspots" in self.path:
                        self._send(
                            200,
                            {
                                "items": [
                                    {"fileId": 101, "pathAtSnapshot": "src/A.java", "nloc": 50},
                                    {"fileId": 102, "pathAtSnapshot": "src/B.java", "nloc": 35},
                                ]
                            },
                        )
                    else:
                        self._send(200, {"id": 7, "repositoryId": 1})
                else:
                    self._send(404, {"error": "not found"})

            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                if (body.get("startLine"),body.get("endLine")) not in [(55,84),(1,30)]:
                    self._send(400,{})
                    return
                if self.path.endswith("/ai-review-preview"):
                    self._send(
                        200,
                        {
                            "contextHash": "a" * 64,
                            "providerAvailable": True,
                            "context": {"evidenceAllowlist": {"E1": {}, "E2": {}}},
                        },
                    )
                elif self.path.endswith("/ai-reviews"):
                    if not body.get("consent"):
                        self._send(403, {"code": "CONSENT_REQUIRED"})
                    elif body.get("contextHash") != "a" * 64:
                        self._send(409, {"code": "CONTEXT_CHANGED_PREVIEW_AGAIN"})
                    else:
                        self._send(
                            200,
                            {
                                "reviewId": "rev-1",
                                "result": _valid_result(),
                                "metadata": {
                                    "providerName": "test-provider",
                                    "modelName": "test-model",
                                    "inputTokens": 300,
                                    "checkedMetricClaims": 2,
                                    "outputTokens": 120,
                                },
                            },
                        )
                else:
                    self._send(404, {})

            def log_message(self, fmt, *args):
                return

        server = ThreadingHTTPServer(("127.0.0.1", 0), MockHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            port = server.server_address[1]
            with tempfile.TemporaryDirectory() as tmp:
                out_path = Path(tmp) / "ai-metrics.json"
                rep = m.run_benchmark(
                    base_url=f"http://127.0.0.1:{port}",
                    repo_url="https://github.com/example/repo",
                    snapshot_id=7,
                    observation_days=180,
                    samples=2,
                    max_lines=30,
                    preview_only=False,
                    out_json=out_path,
                )
                self.assertTrue(out_path.exists())
                self.assertEqual(rep["evaluatedSamples"], 2)
                self.assertEqual(rep["reviewAttempts"], 2)
                self.assertEqual(rep["minIntervalSec"], 0.0)
                self.assertEqual(rep["schemaPassRate"], 1.0)
                self.assertEqual(rep["evidenceAllowlistPassRate"], 1.0)
                self.assertTrue(rep["securityGuards"]["noConsentPassed"])
                self.assertTrue(rep["securityGuards"]["badHashPassed"])
                self.assertEqual(rep["checkedClaimCount"], 4)
                self.assertEqual(rep["cases"][0]["startLine"], 55)
                self.assertEqual(rep["cases"][0]["endLine"], 84)
                self.assertTrue(rep["cases"][0]["truncated"])
                baseline = m.run_benchmark(f"http://127.0.0.1:{port}", "example", 7,
                                           180, 2, 30, True, out_path, selection="file-start")
                self.assertEqual(baseline["cases"][0]["startLine"], 1)
                self.assertEqual(baseline["successfulPreviews"], 2)
                self.assertIsNone(baseline["securityGuards"])
                self.assertEqual(baseline["reviewAttempts"], 0)
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
