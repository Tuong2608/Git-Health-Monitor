"""Measure AI Review (UC11) latency, strict JSON schema pass rate, evidenceAllowlist compliance, and security guards for Muc 4."""
import argparse
from datetime import datetime, timezone
import json
import re
from pathlib import Path
import statistics
import time
import urllib.error
import urllib.request

EXPECTED_TOP_KEYS = {
    "riskSummary",
    "evidence",
    "reviewChecklist",
    "refactorSuggestions",
    "limitations",
}


def call(
    base: str, method: str, path: str, body: dict | None = None, timeout: int = 60
) -> tuple[int, object, float]:
    """Execute one REST API call under /api and measure wall-clock latency in ms."""
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        base.rstrip("/") + "/api" + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            status = resp.status
    except urllib.error.HTTPError as err:
        raw = err.read()
        status = err.code
    ms = (time.perf_counter() - t0) * 1000.0
    try:
        parsed = json.loads(raw) if raw else None
    except ValueError:
        parsed = raw.decode("utf-8", errors="replace")
    return status, parsed, ms


def summarize(samples: list[float]) -> dict | None:
    """Compute sample count, min, median, p95, and max in milliseconds."""
    if not samples:
        return None
    ordered = sorted(samples)
    p95 = ordered[min(len(ordered) - 1, int(round(0.95 * (len(ordered) - 1))))]
    return {
        "n": len(ordered),
        "minMs": round(ordered[0], 2),
        "medianMs": round(statistics.median(ordered), 2),
        "p95Ms": round(p95, 2),
        "maxMs": round(ordered[-1], 2),
    }


def _check_advice_items(
    items: object,
    field: str,
    min_len: int,
    max_len: int,
    returned_ids: set[str],
    errors: list[str],
) -> bool:
    if not isinstance(items, list) or not (min_len <= len(items) <= max_len):
        errors.append(f"{field} length invalid")
        return False
    allow_ok = True
    for idx, item in enumerate(items):
        if not isinstance(item, dict) or set(item.keys()) != {"text", "evidenceIds"}:
            errors.append(f"{field}[{idx}] invalid keys")
            continue
        text = item.get("text")
        eids = item.get("evidenceIds")
        if not isinstance(text, str) or not (1 <= len(text) <= 600):
            errors.append(f"{field}[{idx}].text invalid")
        if not isinstance(eids, list) or not (1 <= len(eids) <= 10):
            errors.append(f"{field}[{idx}].evidenceIds invalid")
            allow_ok = False
            continue
        for eid in eids:
            if not isinstance(eid, str) or eid not in returned_ids:
                errors.append(f"{field}[{idx}] unverified evidenceId={eid!r}")
                allow_ok = False
    return allow_ok


def _validate_v4(result, allowed, excerpt, *, with_predictions=False):
    """Check the returned report (including server-resolved anchors), not the raw model envelope."""
    errors = []
    allow_ok = True
    if set(result) != {"riskSummary", "limitations", "findings", "omittedCount"}:
        return False, False, ["V4 top-level keys mismatch"]
    schema_file = Path(__file__).resolve().parents[2] / "backend/src/main/resources/ai-review-output-v4.schema.json"
    schema = json.loads(schema_file.read_text(encoding="utf-8"))["properties"]

    def valid(value, rule):
        if "enum" in rule:
            return value in rule["enum"]
        if rule["type"] == "string":
            return isinstance(value, str) and bool(value.strip()) and rule["minLength"] <= len(value) <= rule["maxLength"]
        if rule["type"] == "array":
            return (isinstance(value, list) and rule["minItems"] <= len(value) <= rule["maxItems"]
                    and all(valid(entry, rule["items"]) for entry in value))
        props = rule["properties"]
        return (isinstance(value, dict) and set(value) == set(props)
                and all(valid(value[k], prop) for k, prop in props.items()))

    for field in ("riskSummary", "limitations"):
        if not valid(result[field], schema[field]):
            errors.append(field + " invalid")
    findings = result["findings"]
    count = result["omittedCount"]
    if not isinstance(findings, list) or type(count) is not int or count < 0 or len(findings) + count > 3:
        return False, False, errors + ["V4 finding count invalid"]
    for n, item in enumerate(findings):
        if not isinstance(item, dict):
            return False, False, errors + ["V4 finding invalid"]
        fields = {k: v for k, v in item.items() if k not in ("startLine", "endLine")}
        if with_predictions and isinstance(fields.get("testCases"), list):
            tests = fields["testCases"]
            if any(isinstance(t, dict) and t.get("conditionTrue") is not None
                   and type(t["conditionTrue"]) is not bool for t in tests):
                errors.append(f"findings[{n}] invalid prediction")
            fields["testCases"] = [{k: v for k, v in t.items() if k != "conditionTrue"}
                                   if isinstance(t, dict) else t for t in tests]
        if not valid(fields, schema["findings"]["items"]):
            errors.append(f"findings[{n}] invalid fields")
        ids = item.get("evidenceIds")
        if (not isinstance(ids, list) or "E2" not in ids or
                not all(isinstance(i, str) and i in allowed for i in ids) or len(ids) != len(set(ids))):
            errors.append(f"findings[{n}] invalid references")
            allow_ok = False
        line, ref = item.get("startLine"), item.get("codeReference")
        if (type(line) is not int or line != item.get("endLine") or line < 1 or not isinstance(ref, str)
                or not isinstance(excerpt, dict) or type(excerpt.get("startLine")) is not int
                or not isinstance(excerpt.get("content"), str)):
            errors.append(f"findings[{n}] missing location")
            allow_ok = False
            continue
        offset = line - excerpt["startLine"]
        lines = excerpt["content"].split("\n")
        if not (0 <= offset < len(lines) and ref in lines[offset] and excerpt["content"].count(ref) == 1):
            errors.append(f"findings[{n}] source mismatch")
            allow_ok = False
    return not errors, allow_ok, errors


def _validate_v5(result, allowed, excerpt):
    base = {k: v for k, v in result.items() if k not in ("analysis", "checks")}
    valid, allow, errors = _validate_v4(base, allowed, excerpt, with_predictions=True)
    if not valid:
        return False, allow, errors
    analysis, checks = result.get("analysis"), result.get("checks")
    if (not isinstance(analysis, dict) or analysis.get("status") not in ("PARSED", "INCOMPLETE", "UNSUPPORTED")
            or not isinstance(analysis.get("branches"), list) or not isinstance(checks, list)
            or len(checks) != len(base["findings"])):
        return False, allow, ["V5 analysis or checks invalid"]
    branches = analysis["branches"]
    probes = {(b.get("line"), b.get("condition"), p.get("input")): p["entersThen"]
              for b in branches if isinstance(b, dict) and type(b.get("line")) is int
              and isinstance(b.get("condition"), str) and isinstance(b.get("probes"), list)
              for p in b["probes"] if isinstance(p, dict) and isinstance(p.get("input"), str)
              and type(p.get("entersThen")) is bool}
    for finding, check in zip(base["findings"], checks):
        if (not isinstance(check, dict) or not isinstance(check.get("cases"), list)
                or len(check["cases"]) != len(finding["testCases"])):
            return False, allow, ["V5 case count mismatch"]
        expected = []
        for test, case in zip(finding["testCases"], check["cases"]):
            ref = finding["codeReference"]
            ref = next((b["condition"] for b in branches if isinstance(b, dict)
                        and b.get("line") == finding["startLine"] and isinstance(b.get("condition"), str)
                        and re.fullmatch(r"if\s*\(\s*" + re.escape(b["condition"]) + r"\s*\)\s*\{?", ref)), ref)
            probe = probes.get((finding["startLine"], ref, test["input"]))
            verdict = "UNVERIFIED"
            prediction = test.get("conditionTrue")
            if prediction is None and test["expected"] in ("THEN", "SKIP"):
                prediction = test["expected"] == "THEN"
            if probe is not None and prediction is not None:
                verdict = "VERIFIED" if prediction == probe else "CONTRADICTED"
            if (not isinstance(case, dict) or case.get("verdict") != verdict
                    or not isinstance(case.get("explanation"), str)):
                errors.append("V5 case verdict mismatch")
            expected.append(verdict)
        overall = ("CONTRADICTED" if "CONTRADICTED" in expected else
                   "UNVERIFIED" if "UNVERIFIED" in expected else "VERIFIED")
        if check.get("verdict") != overall:
            errors.append("V5 finding verdict mismatch")
    return not errors, allow, errors


def validate_review_output(result: object, allowlist_keys: set[str], excerpt=None) -> tuple[bool, bool, list[str]]:
    """Validate V3 advice, V4 anchors and V5 case-to-probe consistency."""
    if isinstance(result, dict) and ("checks" in result or "analysis" in result):
        return _validate_v5(result, allowlist_keys, excerpt)
    if isinstance(result, dict) and "findings" in result:
        return _validate_v4(result, allowlist_keys, excerpt)
    errors: list[str] = []
    if not isinstance(result, dict) or set(result.keys()) != EXPECTED_TOP_KEYS:
        errors.append("top-level keys mismatch")
        return False, False, errors

    risk = result.get("riskSummary")
    if not isinstance(risk, str) or not (1 <= len(risk) <= 1200):
        errors.append("riskSummary invalid")

    ev_list = result.get("evidence")
    returned_ids: set[str] = set()
    allowlist_ok = True
    if not isinstance(ev_list, list) or not (1 <= len(ev_list) <= 10):
        errors.append("evidence array invalid")
        allowlist_ok = False
    else:
        for idx, item in enumerate(ev_list):
            if not isinstance(item, dict) or set(item.keys()) != {"evidenceId", "explanation"}:
                errors.append(f"evidence[{idx}] invalid keys")
                allowlist_ok = False
                continue
            eid = item.get("evidenceId")
            exp = item.get("explanation")
            if not isinstance(eid, str) or not (2 <= len(eid) <= 4):
                errors.append(f"evidence[{idx}].evidenceId invalid")
                allowlist_ok = False
                continue
            if not isinstance(exp, str) or not (1 <= len(exp) <= 600):
                errors.append(f"evidence[{idx}].explanation invalid")
            if eid in returned_ids:
                errors.append(f"duplicate evidenceId={eid!r}")
                allowlist_ok = False
            if eid not in allowlist_keys:
                errors.append(f"evidenceId outside allowlist: {eid!r}")
                allowlist_ok = False
            returned_ids.add(eid)

    checklist_allow = _check_advice_items(
        result.get("reviewChecklist"), "reviewChecklist", 1, 5, returned_ids, errors
    )
    refactor_allow = _check_advice_items(
        result.get("refactorSuggestions"), "refactorSuggestions", 0, 3, returned_ids, errors
    )
    allowlist_ok = allowlist_ok and checklist_allow and refactor_allow

    lims = result.get("limitations")
    if not isinstance(lims, list) or not (1 <= len(lims) <= 5):
        errors.append("limitations array invalid")
    else:
        for idx, lim in enumerate(lims):
            if not isinstance(lim, str) or not (1 <= len(lim) <= 400):
                errors.append(f"limitations[{idx}] invalid")

    schema_ok = not errors
    return schema_ok, allowlist_ok, errors


def resolve_snapshot(base_url: str, repo_url: str, snapshot_id: int | None, observation_days: int) -> tuple[int, int]:
    """Find or trigger a SUCCEEDED analysis snapshot for the target repository."""
    if snapshot_id is not None:
        st, snap, _ = call(base_url, "GET", f"/snapshots/{snapshot_id}")
        if st != 200 or not isinstance(snap, dict):
            raise RuntimeError(f"Snapshot {snapshot_id} unavailable: {st} {snap}")
        return int(snap["repositoryId"]), snapshot_id

    st, repos, _ = call(base_url, "GET", "/repositories?page=0&size=50")
    repo_id = None
    if st == 200 and isinstance(repos, list):
        norm = repo_url.rstrip("/").lower()
        for item in repos:
            if isinstance(item, dict) and str(item.get("url", "")).rstrip("/").lower() == norm:
                repo_id = int(item["id"])
                break
    if repo_id is None:
        st, reg, _ = call(base_url, "POST", "/repositories", {"url": repo_url})
        if st not in (200, 201) or not isinstance(reg, dict):
            raise RuntimeError(f"Failed to register {repo_url}: {st} {reg}")
        repo_id = int(reg["id"])

    st, snaps, _ = call(base_url, "GET", f"/repositories/{repo_id}/snapshots?page=0&size=5")
    if st == 200 and isinstance(snaps, dict) and snaps.get("items"):
        return repo_id, int(snaps["items"][0]["id"])

    st, job, _ = call(base_url, "POST", f"/repositories/{repo_id}/analyses", {"observationDays": observation_days})
    if st != 202 or not isinstance(job, dict):
        raise RuntimeError(f"Failed to enqueue analysis: {st} {job}")
    job_id = int(job["jobId"])
    deadline = time.monotonic() + 300
    while time.monotonic() < deadline:
        _, state, _ = call(base_url, "GET", f"/jobs/{job_id}")
        if isinstance(state, dict) and state.get("status") == "SUCCEEDED":
            return repo_id, int(state["snapshotId"])
        if isinstance(state, dict) and state.get("status") == "FAILED":
            raise RuntimeError(f"Analysis job {job_id} failed: {state}")
        time.sleep(1.5)
    raise RuntimeError(f"Timed out waiting for analysis job {job_id}")


def run_security_checks(base_url: str, snapshot_id: int, file_id: int, start_line: int, end_line: int) -> dict:
    """Verify live 403 CONSENT_REQUIRED and 409 CONTEXT_CHANGED_PREVIEW_AGAIN guards."""
    st_consent, body_consent, ms_consent = call(
        base_url,
        "POST",
        f"/snapshots/{snapshot_id}/files/{file_id}/ai-reviews",
        {"startLine": start_line, "endLine": end_line, "consent": False, "contextHash": "0" * 64},
    )
    st_hash, body_hash, ms_hash = call(
        base_url,
        "POST",
        f"/snapshots/{snapshot_id}/files/{file_id}/ai-reviews",
        {"startLine": start_line, "endLine": end_line, "consent": True, "contextHash": "0" * 64},
    )
    return {
        "noConsentStatus": st_consent,
        "noConsentPassed": st_consent == 403,
        "noConsentLatencyMs": round(ms_consent, 2),
        "noConsentBody": body_consent,
        "badHashStatus": st_hash,
        "badHashPassed": st_hash == 409,
        "badHashLatencyMs": round(ms_hash, 2),
        "badHashBody": body_hash,
    }


def wait_health(base_url: str, timeout: int = 60) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            st, _, _ = call(base_url, "GET", "/health", timeout=5)
            if st == 200:
                return
        except Exception:
            pass
        time.sleep(1.0)
    raise RuntimeError(f"Backend did not become healthy at {base_url}")


def run_benchmark(
    base_url: str,
    repo_url: str,
    snapshot_id: int | None,
    observation_days: int,
    samples: int,
    max_lines: int,
    preview_only: bool,
    out_json: Path,
    min_interval_sec: float = 0.0,
    selection: str = "max-ccn",
) -> dict:
    """Execute AI Review benchmark across top hotspot files and write structured JSON evidence."""
    if selection not in ("max-ccn", "file-start") or not 1 <= max_lines <= 200 or samples < 1:
        raise ValueError("Use max-ccn or file-start, 1..200 lines and a positive sample count")
    wait_health(base_url)
    repo_id, resolved_snap = resolve_snapshot(base_url, repo_url, snapshot_id, observation_days)

    st, page, _ = call(base_url, "GET", f"/snapshots/{resolved_snap}/hotspots?page=0&size=50")
    if st != 200 or not isinstance(page, dict) or not page.get("items"):
        raise RuntimeError(f"Hotspots unavailable for snapshot {resolved_snap}: {st} {page}")

    # Both arms use exactly the same ranked sample. NLOC is not a physical line index.
    selected = page["items"][:samples]
    while len(selected) < samples and page.get("hasNext"):
        next_page = int(page["page"]) + 1
        st, page, _ = call(base_url, "GET", f"/snapshots/{resolved_snap}/hotspots?page={next_page}&size=50")
        if st != 200 or not isinstance(page, dict) or not page.get("items"):
            raise RuntimeError(f"Hotspot page {next_page} unavailable for snapshot {resolved_snap}")
        selected.extend(page["items"][:samples - len(selected)])

    preview_latencies: list[float] = []
    review_latencies: list[float] = []
    schema_passes = 0
    allowlist_passes = 0
    review_attempts = 0
    providers_seen: set[str] = set()
    models_seen: set[str] = set()
    case_records: list[dict] = []
    last_review_started: float | None = None

    for idx, item in enumerate(selected):
        file_id = int(item["fileId"])
        file_path = str(item.get("pathAtSnapshot", ""))
        status, hint, ms_range = call(base_url, "GET", f"/snapshots/{resolved_snap}/files/{file_id}/ai-review-range")
        record = {"index": idx + 1, "fileId": file_id, "pathAtSnapshot": file_path,
                  "rangeStatus": status, "rangeLatencyMs": round(ms_range, 2)}
        case_records.append(record)
        if status != 200 or not isinstance(hint, dict):
            record["skipped"] = "RANGE_UNAVAILABLE"
            continue
        count = hint.get("lineCount")
        if type(count) is not int or count <= 0:
            record["skipped"] = "EMPTY_OR_INVALID_FILE"
            continue
        if selection == "max-ccn":
            start_line, last = hint.get("startLine"), hint.get("endLine")
            if not hint.get("functionName") or type(start_line) is not int or type(last) is not int or not 1 <= start_line <= last <= count:
                record["skipped"] = "NO_MEASURED_FUNCTION"
                continue
            record.update({"functionName": hint["functionName"], "maxCcn": hint.get("maxCcn")})
        else:
            start_line, last = 1, count
        end_line = min(last, start_line + max_lines - 1)
        record.update({"startLine": start_line, "endLine": end_line, "lineCount": count,
                       "truncated": end_line < last or (selection == "max-ccn" and bool(hint.get("truncated")))})

        st_prev, prev_body, ms_prev = call(
            base_url,
            "POST",
            f"/snapshots/{resolved_snap}/files/{file_id}/ai-review-preview",
            {"startLine": start_line, "endLine": end_line},
        )
        preview_ok = st_prev == 200 and isinstance(prev_body, dict) and bool(prev_body.get("contextHash"))
        if preview_ok:
            preview_latencies.append(ms_prev)

        record.update({"previewStatus": st_prev, "previewLatencyMs": round(ms_prev, 2)})

        if preview_ok and not preview_only:
            provider_avail = bool(prev_body.get("providerAvailable"))
            record["providerAvailable"] = provider_avail
            allow_keys = set((prev_body.get("context") or {}).get("evidenceAllowlist", {}).keys())
            if provider_avail:
                if min_interval_sec > 0 and last_review_started is not None:
                    wait_sec = min_interval_sec - (time.monotonic() - last_review_started)
                    if wait_sec > 0:
                        time.sleep(wait_sec)
                last_review_started = time.monotonic()
                review_attempts += 1
                st_rev, rev_body, ms_rev = call(
                    base_url,
                    "POST",
                    f"/snapshots/{resolved_snap}/files/{file_id}/ai-reviews",
                    {
                        "startLine": start_line,
                        "endLine": end_line,
                        "contextHash": prev_body["contextHash"],
                        "consent": True,
                    },
                    timeout=90,
                )
                record["reviewStatus"] = st_rev
                record["reviewLatencyMs"] = round(ms_rev, 2)
                if st_rev == 200 and isinstance(rev_body, dict):
                    review_latencies.append(ms_rev)
                    schema_ok, allow_ok, val_errors = validate_review_output(
                        rev_body.get("result"), allow_keys,
                        ((prev_body.get("context") or {}).get("excerpts") or [None])[0],
                    )
                    if schema_ok:
                        schema_passes += 1
                    if allow_ok:
                        allowlist_passes += 1
                    meta = rev_body.get("metadata") or {}
                    if meta.get("providerName"):
                        providers_seen.add(str(meta["providerName"]))
                    if meta.get("modelName"):
                        models_seen.add(str(meta["modelName"]))
                    record.update(
                        {
                            "reviewId": rev_body.get("reviewId"),
                            "providerName": meta.get("providerName"),
                            "modelName": meta.get("modelName"),
                            "inputTokens": meta.get("inputTokens"),
                            "outputTokens": meta.get("outputTokens"),
                            "checkedMetricClaims": meta.get("checkedMetricClaims"),
                            "promptVersion": meta.get("promptVersion"),
                            "schemaValid": schema_ok,
                            "evidenceAllowlistValid": allow_ok,
                            "validationErrors": val_errors,
                        }
                    )
                else:
                    record["reviewError"] = (rev_body.get("code") or rev_body.get("detail")) if isinstance(rev_body, dict) else "HTTP_ERROR"

    ready = next((r for r in case_records if r.get("providerAvailable") and r.get("previewStatus") == 200), None)
    security_guards = run_security_checks(base_url, resolved_snap, ready["fileId"], ready["startLine"], ready["endLine"]) if ready else None

    report = {
        "schemaVersion": 2,
        "selection": selection,
        "maxLines": max_lines,
        "metricMismatchCount": sum(r.get("reviewError") == "METRIC_MISMATCH" for r in case_records),
        "checkedClaimCount": sum(r.get("checkedMetricClaims") or 0 for r in case_records),
        "skippedRanges": sum("skipped" in r for r in case_records),
        "successfulPreviews": len(preview_latencies),
        "kind": "AI_REVIEW_METRICS_MUC4",
        "measuredAtUtc": datetime.now(timezone.utc).isoformat(),
        "baseUrl": base_url,
        "repositoryId": repo_id,
        "repositoryUrl": repo_url,
        "snapshotId": resolved_snap,
        "requestedSamples": samples,
        "selectedSamples": len(case_records),
        "evaluatedSamples": sum("previewStatus" in r for r in case_records),
        "previewOnly": preview_only,
        "minIntervalSec": min_interval_sec,
        "providersObserved": sorted(providers_seen),
        "modelsObserved": sorted(models_seen),
        "previewLatency": summarize(preview_latencies),
        "reviewLatency": summarize(review_latencies),
        "reviewAttempts": review_attempts,
        "schemaPassCount": schema_passes,
        "schemaPassRate": round(schema_passes / review_attempts, 4) if review_attempts else None,
        "evidenceAllowlistPassCount": allowlist_passes,
        "evidenceAllowlistPassRate": round(allowlist_passes / review_attempts, 4) if review_attempts else None,
        "securityGuards": security_guards,
        "cases": case_records,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8080")
    parser.add_argument("--repo-url", default="https://github.com/spring-projects/spring-petclinic")
    parser.add_argument("--snapshot-id", type=int, default=None)
    parser.add_argument("--observation-days", type=int, default=365)
    parser.add_argument("--samples", type=int, default=8)
    parser.add_argument("--selection", choices=["max-ccn", "file-start"], default="max-ccn")
    parser.add_argument("--max-lines", type=int, default=200)
    parser.add_argument("--preview-only", action="store_true")
    parser.add_argument("--min-interval-sec", type=float, default=13.0,
                        help="Seconds between requests (default accommodates 5 reviews per minute)")
    parser.add_argument("--out-json", type=Path, required=True)
    args = parser.parse_args()

    report = run_benchmark(
        base_url=args.base_url,
        repo_url=args.repo_url,
        snapshot_id=args.snapshot_id,
        observation_days=args.observation_days,
        samples=args.samples,
        max_lines=args.max_lines,
        selection=args.selection,
        preview_only=args.preview_only,
        out_json=args.out_json,
        min_interval_sec=args.min_interval_sec,
    )
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
