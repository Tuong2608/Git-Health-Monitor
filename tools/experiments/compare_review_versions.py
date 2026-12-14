"""Compare V3, V4 and V5 AI review runs on the same public, pinned Petclinic functions.

Only aggregate counts and trace metadata go to disk. --inspect displays a
transient rubric worksheet on stdout. Do not redirect it to a log.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse

SHA = "6b2ad3e46f086bcafdb102314a605e837f582e1e"
# File IDs refer to snapshot 1 of the project's Petclinic staging fixture.
CASES = [
    (24, 39, 59, "PetValidator", "validate"),
    (49, 76, 87, "PetController", "findPet"),
    (49, 108, 137, "PetController", "processCreationForm"),
    (49, 145, 179, "PetController", "processUpdateForm"),
    (49, 186, 200, "PetController", "updatePetDetails"),
    (14, 100, 113, "Owner", "addPet"),
    (14, 129, 139, "Owner", "getPet"),
    (14, 147, 157, "Owner", "getPet"),
    (14, 176, 186, "Owner", "addVisit"),
    (25, 64, 81, "VisitController", "loadPetWithVisit"),
    (25, 98, 112, "VisitController", "processNewVisitForm"),
    (3, 65, 70, "OwnerController", "findOwner"),
    (3, 78, 87, "OwnerController", "processCreationForm"),
    (3, 95, 130, "OwnerController", "processFindForm"),
    (3, 141, 146, "OwnerController", "findPaginatedForOwnersLastName"),
    (3, 154, 171, "OwnerController", "processUpdateOwnerForm"),
    (26, 46, 49, "PetTypeFormatter", "print"),
    (26, 52, 60, "PetTypeFormatter", "parse"),
    (47, 46, 54, "VetController", "showVetList"),
    (47, 65, 70, "VetController", "findPaginated"),
]


def post(url, data):
    req = urllib.request.Request(url, data=json.dumps(data).encode(),
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as exc:
        try:
            problem = json.loads(exc.read())
        except ValueError:
            problem = {}
        return exc.code, problem
    except (OSError, ValueError):
        return 0, {}


def verify(preview, case):
    fid, start, end, name, method = case
    ctx = preview["context"]
    piece, = ctx["excerpts"]
    path = "src/main/java/org/springframework/samples/petclinic/"
    path += ("vet/" if name == "VetController" else "owner/") + name + ".java"
    if not (ctx["headSha"] == piece["commitSha"] == SHA and piece["path"] == path
            and int(ctx["snapshotId"]) == 1 and int(ctx["fileId"]) == fid
            and (piece["startLine"], piece["endLine"]) == (start, end)
            and method + "(" in piece["content"] and not ctx.get("diff")
            and preview["providerName"] == "mistral" and preview["providerAvailable"]):
        raise ValueError("Unexpected snapshot, file, range or provider")


def measure(result, version):
    if version == "v3":
        items = result["reviewChecklist"]
        return dict(items=len(items), cases=None, omitted=None)
    items = result["findings"]
    counts = dict(items=len(items), cases=sum(len(f["testCases"]) for f in items),
                  omitted=result["omittedCount"])
    if version == "v5":
        checks = result["checks"]
        if (len(items) != len(checks) or any(len(c["cases"]) != len(f["testCases"])
                                            for c, f in zip(checks, items))):
            raise ValueError("Mismatched verification records")
        verdicts = [case["verdict"] for c in checks for case in c["cases"]]
        if set(verdicts) - {"VERIFIED", "UNVERIFIED", "CONTRADICTED"}:
            raise ValueError("Unknown verdict")
        tests = [test for item in items for test in item["testCases"]]
        counts.update(verified=verdicts.count("VERIFIED"), unverified=verdicts.count("UNVERIFIED"),
                      contradicted=verdicts.count("CONTRADICTED"),
                      directionOnly=sum(t.get("expected") in ("THEN", "SKIP") for t in tests),
                      explicitPredictions=sum(type(t.get("conditionTrue")) is bool for t in tests))
    return counts


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--base", required=True)
    p.add_argument("--version", required=True, choices=["v3", "v4", "v5"])
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--baseline", type=Path)
    p.add_argument("--live", action="store_true", help="consent to submit these public excerpts")
    p.add_argument("--inspect", action="store_true", help="display suggestions in memory for manual scoring")
    p.add_argument("--start", type=int, choices=range(1, len(CASES)+1), default=1)
    p.add_argument("--interval", type=int, default=20)
    p.add_argument("--limit", type=int, choices=range(1, len(CASES)+1), default=len(CASES))
    args = p.parse_args()
    base = args.base.rstrip("/")
    if urlparse(base).scheme != "https" and urlparse(base).hostname != "127.0.0.1":
        p.error("use HTTPS or local loopback")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    if args.baseline and args.baseline.resolve() == args.out.resolve():
        p.error("baseline and output must be separate files")
    paired = json.loads(args.baseline.read_text(encoding="utf-8")) if args.baseline else []
    paired = {r["index"]: r for r in paired}
    rows = []
    next_request = 0
    for i, sample in enumerate(CASES[args.start-1:args.start-1+args.limit], args.start):
        fid, start, end, name, method = sample
        url = f"{base}/api/snapshots/1/files/{fid}/ai-review"
        selection = {"startLine": start, "endLine": end}
        time.sleep(max(0, next_request - time.monotonic()))
        status, preview = post(url + "-preview", selection)
        if status != 200:
            raise RuntimeError(f"Preview {i} failed: HTTP {status}")
        verify(preview, sample)
        digest = preview["contextHash"]
        # V5 hashes its full enriched preview for consent. Pair only on the identical base E1/E2.
        common = preview["context"].copy()
        derived = common.pop("analysis", None)
        if (args.version == "v5") != isinstance(derived, dict):
            raise RuntimeError("Unexpected preview version")
        content_hash = hashlib.sha256(json.dumps(common, sort_keys=True).encode()).hexdigest()
        if args.baseline and paired.get(i, {}).get("contentHash") != content_hash:
            raise RuntimeError(f"Context mismatch for sample {i}")
        row = dict(index=i, name=f"{name}.{method}", fileId=fid, **selection, contextHash=digest, contentHash=content_hash)
        if derived:
            row.update(enrichedHash=hashlib.sha256(json.dumps(preview["context"], sort_keys=True).encode()).hexdigest(),
                       parseStatus=derived["status"], gitFocus=derived["git"]["mode"],
                       probes=sum(len(b["probes"]) for b in derived["branches"]))
        view = {}
        if args.live:
            next_request = time.monotonic() + max(13, args.interval)
            status, data = post(url + "s", dict(**selection, contextHash=digest, consent=True))
            row["http"] = status
            if status == 200:
                meta, result = data["metadata"], data["result"]
                if meta["promptVersion"] != "ai-review/" + args.version or meta["contextHash"] != digest:
                    raise RuntimeError("Version or context changed")
                row.update({k: meta.get(k) for k in ("promptVersion", "promptHash", "modelName",
                            "providerName", "schemaVersion", "latencyMillis", "inputTokens", "outputTokens")})
                row.update(measure(result, args.version))
                row["providerAttempts"] = meta.get("providerAttempts", 1)
                if args.inspect:
                    view = {"summary": result["riskSummary"], "items": result.get("findings", result.get("reviewChecklist"))}
                    if args.version == "v5":
                        view["checks"] = result["checks"]
            else:
                code = str(data.get("code") or data.get("detail") or "HTTP_ERROR")
                row["error"] = code if re.fullmatch("[A-Z_]{1,60}", code) else "HTTP_ERROR"
        rows.append(row)
        args.out.write_text(json.dumps(rows, indent=2), encoding="utf-8")
        print(json.dumps({"i": i, "http": row.get("http"), "error": row.get("error"), **view}, ensure_ascii=False), flush=True)
        if status in (401, 403, 429) or (len(rows) >= 3 and all(r.get("http", 200) != 200 for r in rows[-3:])):
            break


if __name__ == "__main__":
    main()
