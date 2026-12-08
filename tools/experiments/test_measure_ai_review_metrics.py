"""Unit tests for measure_ai_review_metrics (schema validation, allowlist checks, latency summary, and HTTP mock)."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest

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
    def test_validate_review_output_valid(self):
        ok_schema, ok_allow, errs = m.validate_review_output(_valid_result(), {"E1", "E2"})
        self.assertTrue(ok_schema)
        self.assertTrue(ok_allow)
        self.assertEqual(errs, [])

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
                    if "hotspots" in self.path:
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
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
