"""Compare two prompt revisions on the same V5 excerpts and manually scored observable actions."""
import argparse
from collections import Counter
import json
from pathlib import Path
from statistics import median

ARMS = ("original", "updated")


def compare(rows):
    """Count outcomes and branch coverage separately. Never replace a successful response."""
    if not rows or len({row["index"] for row in rows}) != len(rows):
        raise ValueError("Missing samples or duplicate IDs")
    prompts = {arm: set() for arm in ARMS}
    models = set()
    for row in rows:
        original = row["original"]["attempts"][0]
        for arm in ARMS:
            entry = row[arm]
            if not entry["attempts"]:
                raise ValueError("Missing run")
            for i, attempt in enumerate(entry["attempts"]):
                if (not row.get("contentHash") or attempt["contentHash"] != row["contentHash"]
                        or attempt["index"] != row["index"]
                        or any(attempt.get(k) != original.get(k)
                               for k in ("fileId", "startLine", "endLine", "parseStatus", "probes", "gitFocus"))):
                    raise ValueError("Unmatched inputs")
                # V5 serialized window.start/end in either order across JVMs. If supplied,
                # both hashes were obtained from the same preview with only that pair reordered.
                if "fullContextHashes" in row and attempt["contextHash"] not in row["fullContextHashes"]:
                    raise ValueError("Unexpected consent context")
                if arm == "updated" and "enrichedHash" in row and attempt["enrichedHash"] != row["enrichedHash"]:
                    raise ValueError("Changed AST or Git context")
                if attempt["http"] != 200:
                    continue
                if i != len(entry["attempts"]) - 1:
                    raise ValueError("Successful response replaced")
                if attempt["promptVersion"] != "ai-review/v5":
                    raise ValueError("Expected V5")
                models.add((attempt["providerName"], attempt["modelName"]))
                prompts[arm].add(attempt["promptHash"])
                counts = [attempt[k] for k in ("verified", "contradicted", "unverified")]
                if (any(type(count) is not int or count < 0 for count in counts)
                        or sum(counts) != attempt["cases"]
                        or not 0 <= attempt["directionOnly"] <= attempt["cases"]):
                    raise ValueError("Invalid case counts")
                if entry.get("unscored") is True and entry["passed"] is None:
                    continue  # Metadata available, text no longer available for human review.
                if type(entry["passed"]) is not bool or (entry["passed"] and not attempt["items"]):
                    raise ValueError("Missing score or credit for an empty result")
            if entry["attempts"][-1]["http"] != 200 and entry["passed"] is not None:
                raise ValueError("Only score successful responses")
    if len(models) != 1 or any(len(hashes) != 1 for hashes in prompts.values()):
        raise ValueError("Mixed models or revisions")
    if prompts["original"] == prompts["updated"]:
        raise ValueError("Identical prompt hashes")

    report = {"samples": len(rows), "availability": {}}
    for arm in ARMS:
        attempts = [r[arm]["attempts"] for r in rows]
        report["availability"][arm] = {
            "initial": dict(Counter(str(run[0]["http"]) for run in attempts)),
            "totalRequests": sum(map(len, attempts)),
            "successful": sum(run[-1]["http"] == 200 for run in attempts),
            "visible": sum(run[-1]["http"] == 200 and run[-1]["items"] > 0 for run in attempts),
        }
    for stage, pos in (("initial", 0), ("matched", -1)):
        group = [row for row in rows if all(row[arm]["attempts"][pos]["http"] == 200 for arm in ARMS)]
        scored = [r for r in group if all(type(r[arm]["passed"]) is bool for arm in ARMS)]
        stats = {"indices": [r["index"] for r in group], "count": len(group),
                 "scoredIndices": [r["index"] for r in scored], "scoredCount": len(scored)}
        for arm in ARMS:
            runs = [r[arm]["attempts"][pos] for r in group]
            totals = {k: sum(run[k] for run in runs) for k in
                      ("items", "cases", "omitted", "directionOnly", "verified", "contradicted", "unverified")}
            totals.update(passed=sum(r[arm]["passed"] for r in scored),
                          checkedFunctions=sum(a["verified"] + a["contradicted"] > 0 for a in runs),
                          proseFunctions=sum(a["cases"] > a["directionOnly"] for a in runs),
                          latencyMs=median(a["latencyMillis"] for a in runs) if runs else None,
                          tokens=median(a["inputTokens"] + a["outputTokens"] for a in runs)
                          if runs and all(a.get("inputTokens") is not None and a.get("outputTokens") is not None
                                          for a in runs) else None)
            stats[arm] = totals
        stats["wins"] = [r["index"] for r in scored if r["updated"]["passed"] and not r["original"]["passed"]]
        stats["losses"] = [r["index"] for r in scored if r["original"]["passed"] and not r["updated"]["passed"]]
        report[stage] = stats
    return report


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("worksheet", type=Path)
    print(json.dumps(compare(json.loads(cli.parse_args().worksheet.read_text(encoding="utf-8"))), indent=2))
