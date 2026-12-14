"""Summarize matched V3, V4 and V5 comparisons without storing model responses."""
import argparse
from collections import Counter
import json
from pathlib import Path
from statistics import median

VERSIONS = ("v3", "v4", "v5")


def summarize(rows):
    """One row per function. Keep the initial attempt and every permitted follow-up."""
    if not rows or len({r["index"] for r in rows}) != len(rows):
        raise ValueError("Missing or duplicate samples")
    models, hashes = set(), {v: set() for v in VERSIONS}
    for row in rows:
        if not row.get("contentHash"):
            raise ValueError("Missing common input hash")
        for version in VERSIONS:
            attempts = row[version]["attempts"]
            if not attempts:
                raise ValueError("Missing attempt")
            for n, a in enumerate(attempts):
                if a["index"] != row["index"] or a["contentHash"] != row["contentHash"]:
                    raise ValueError("Samples have different content")
                if a["http"] != 200:
                    continue
                if n != len(attempts) - 1:
                    raise ValueError("Cannot replace a successful response")
                if a["promptVersion"] != "ai-review/" + version:
                    raise ValueError("Wrong prompt version")
                models.add((a["providerName"], a["modelName"]))
                hashes[version].add(a["promptHash"])
                passed = row[version]["passed"]
                if type(passed) is not bool or (passed and not a["items"]):
                    raise ValueError("Invalid manual score")
            if attempts[-1]["http"] != 200 and row[version]["passed"] is not None:
                raise ValueError("Failed request must remain unscored")
    if len(models) > 1 or any(len(h) > 1 for h in hashes.values()):
        raise ValueError("Mixed providers, models or prompt revisions")

    summary = {"functions": len(rows), "versions": {}}
    for version in VERSIONS:
        attempts = [r[version]["attempts"] for r in rows]
        successes = [a[-1] for a in attempts if a[-1]["http"] == 200]
        summary["versions"][version] = {
            "requests": sum(map(len, attempts)),
            "initialHttp": dict(Counter(str(a[0]["http"]) for a in attempts)),
            "initialWithContent": sum(a[0]["http"] == 200 and a[0]["items"] > 0 for a in attempts),
            "success": len(successes),
            "visible": sum(a["items"] > 0 for a in successes),
            "items": sum(a["items"] for a in successes),
            "cases": sum(a.get("cases") or 0 for a in successes) if version != "v3" else None,
            "omitted": sum(a.get("omitted") or 0 for a in successes) if version != "v3" else None,
        }
        if version == "v5":
            for key in ("verified", "unverified", "contradicted"):
                summary["versions"][version][key] = sum(a[key] for a in successes)

    for name, pos in (("initial", 0), ("matched", -1)):
        group = [row for row in rows if all(row[v]["attempts"][pos]["http"] == 200 for v in VERSIONS)]
        stats = {"indices": [r["index"] for r in group], "count": len(group)}
        for v in VERSIONS:
            responses = [r[v]["attempts"][pos] for r in group]
            tokens = [a["inputTokens"] + a["outputTokens"] for a in responses
                      if a.get("inputTokens") is not None and a.get("outputTokens") is not None]
            stats[v] = dict(passed=sum(r[v]["passed"] for r in group),
                            latencyMs=median(a["latencyMillis"] for a in responses) if group else None,
                            tokens=median(tokens) if group and len(tokens) == len(group) else None)
            if v != "v5":
                stats[v]["winsV5"] = [r["index"] for r in group if r["v5"]["passed"] and not r[v]["passed"]]
                stats[v]["lossesV5"] = [r["index"] for r in group if not r["v5"]["passed"] and r[v]["passed"]]
        summary[name] = stats
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("worksheet", type=Path)
    data = json.loads(parser.parse_args().worksheet.read_text(encoding="utf-8"))
    print(json.dumps(summarize(data), ensure_ascii=False, indent=2))
