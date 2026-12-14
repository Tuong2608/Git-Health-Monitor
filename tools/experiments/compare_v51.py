"""Validate paired Mistral records and summarize V5 vs V5.1 without shipping model text."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from statistics import median

VERSIONS = ('V5', 'V51')
REVISIONS = {
    'V5': ('v5', 'f2d33fcb3abd1de9e8bf7e98e747dc15350ca28e86fe95291fef11be6ad69a1c'),
    'V51': ('v5.1', 'ab519d4cf17564a3f0ab6577517aa1be4a4caa2cbcd41e5358db3d65ae44637b'),
}
BRANCH = ('VERIFIED', 'CONTRADICTED', 'UNVERIFIED')
STEP = ('MATCH', 'DIFFERENT', 'UNVERIFIED', 'NONE')


def require(valid, reason):
    if not valid:
        raise ValueError(reason)


def order(sample):
    """Hide the version heading and vary presentation order during manual review."""
    return VERSIONS[::1 if int(sample['sha256'][:2], 16) % 2 else -1]


def validate(rows):
    seen = set()
    for row in rows:
        i = row['id']
        require(i not in seen and type(i) is int and i > 0, 'Duplicate or invalid sample')
        seen.add(i)
        require(re.fullmatch('[0-9a-f]{40}', row['sha']) and re.fullmatch('[0-9a-f]{64}', row['sha256']),
                'Missing Git or excerpt hash')
        require(0 < row['start'] <= row['end'] < row['start'] + 200, 'Invalid range')
        for v in VERSIONS:
            runs = row[v]
            require(1 <= len(runs) <= 3, 'Unexpected attempts')
            for n, run in enumerate(runs):
                require(run['sha256'] == row['sha256'] and run['eligible'] == row['eligible'], 'Different inputs')
                require(run['round'] == n+1 and run['version'] == v and run['id'] == i, 'Mismatched attempt')
                if 'error' in run:
                    require('metadata' not in run and 'cases' not in run, 'Ambiguous result')
                    if n < len(runs)-1:
                        require(run['error'] in ('PROVIDER_RATE_LIMITED', 'PROVIDER_FAILED', 'RATE_LIMITED',
                                                 'PROVIDER_UNAVAILABLE', 'DEADLINE_EXCEEDED', 'CANCELLED'),
                                'Cannot retry an invalid result')
                    continue
                require(n == len(runs)-1, 'Successful response replaced')
                m = run['metadata']
                name, digest = REVISIONS[v]
                require(m['promptVersion'] == 'ai-review/' + name and m['promptHash'] == digest and
                        m['schemaVersion'] == 'ai-review-output/' + name, 'Prompt changed')
                require(m['snapshotId'] == row['sha'] and m['providerName'] == 'mistral' and
                        m['modelName'] == 'codestral-latest', 'Different model or snapshot')
                require(re.fullmatch('[0-9a-f]{64}', m['contextHash']), 'Missing context hash')
                require(0 <= m['findingCount'] <= 3 and m['findingCount'] <= len(run['cases']) <= 3*m['findingCount'],
                        'Unexpected case count')
                for c in run['cases']:
                    require(c['branch'] in BRANCH and c['step'] in STEP and type(c['useful']) is bool, 'Bad case')
                    require(not c['useful'] or c['branch'] != 'CONTRADICTED', 'Contradicted case marked useful')
                    require(c['step'] == 'NONE' or v == 'V51', 'V5 cannot verify statements')
                    require(row['eligible'] or c['branch'] == 'UNVERIFIED', 'No available probe')
                    require(row['start'] <= c['line'] <= row['end'], 'Invalid line')
    require(seen, 'No samples')


def successful(row, version):
    return 'error' not in row[version][-1]


def useful(row, version):
    return any(c['useful'] for c in row[version][-1].get('cases', []))


def checked(row, version):
    return any(c['branch'] != 'UNVERIFIED' for c in row[version][-1].get('cases', []))


def compare(rows):
    validate(rows)
    pairs = [r for r in rows if all(successful(r,v) for v in VERSIONS)]
    result = dict(samples=len(rows), pairs=len(pairs), eligible=sum(r['eligible'] for r in pairs))
    for v in VERSIONS:
        attempts = [a for r in rows for a in r[v]]
        matched = [r[v][-1] for r in pairs]
        cases = [c for run in matched for c in run['cases']]
        data = [run['metadata'] for run in matched]
        result[v] = dict(
            first=dict(Counter(r[v][0].get('error','OK') for r in rows)),
            attempts=len(attempts), errors=dict(Counter(a['error'] for a in attempts if 'error' in a)),
            success=sum(successful(r,v) for r in rows), allUseful=sum(useful(r,v) for r in rows),
            useful=sum(useful(r,v) for r in pairs), visible=sum(bool(run['cases']) for run in matched),
            findings=sum(m['findingCount'] for m in data), omitted=sum(a['omitted'] for a in matched),
            cases=len(cases), usefulCases=sum(c['useful'] for c in cases),
            checkedFunctions=sum(checked(r,v) for r in pairs),
            confirmedFunctions=sum(any(c['branch'] == 'VERIFIED' for c in a['cases']) for a in matched),
            branch={k:sum(c['branch'] == k for c in cases) for k in BRANCH},
            statement={k:sum(c['step'] == k for c in cases) for k in STEP},
            statementFunctions=sum(any(c['step'] in ('MATCH','DIFFERENT') for c in a['cases']) for a in matched),
            latencyMs=median(m['latencyMillis'] for m in data) if data else None,
            tokens=median(m['inputTokens'] + m['outputTokens'] for m in data) if data else None)
    # Post-hoc policy, one recorded response per function. Never add a second call after an empty report.
    selected = [r['V51' if r['eligible'] else 'V5'][-1] for r in pairs]
    chosen_cases = [c for run in selected for c in run['cases']]
    result['autoReplay'] = dict(
        useful=sum(useful(r, 'V51' if r['eligible'] else 'V5') for r in pairs),
        checkedFunctions=sum(checked(r, 'V51' if r['eligible'] else 'V5') for r in pairs),
        usefulCases=sum(c['useful'] for c in chosen_cases), cases=len(chosen_cases),
        branch={k:sum(c['branch'] == k for c in chosen_cases) for k in BRANCH})
    for field, metric in [('quality',useful), ('coverage',checked)]:
        result[field] = {key: [r['id'] for r in pairs if metric(r,to) and not metric(r,base)]
                         for key, base, to in [('gains','V5','V51'),('losses','V51','V5')]}
    return result


def worksheet(samples, runs, scores):
    rows = []
    by_id = {}
    for s in samples:
        require(s['sha256'] == hashlib.sha256(s['code'].encode()).hexdigest(), 'Changed excerpt')
        row = {k:v for k,v in s.items() if k != 'code'}
        row.update(V5=[], V51=[])
        by_id[s['id']] = row
        rows.append(row)
    for a in runs:
        row = by_id[a['id']]
        v = a['version']
        row.setdefault('eligible',a['eligible'])
        run = {k:x for k,x in a.items() if k != 'items'}
        if 'error' not in run:
            label = str(row['id']) + 'AB'[order(row).index(v)]
            bits, note = scores[label]
            cases = [dict(branch=c['branch'],step=c['step'],line=f['line']) for f in a['items'] for c in f['cases']]
            require(len(bits) == len(cases) and set(bits) <= {'0','1'} and note.strip(), 'Bad score ' + label)
            for c, bit in zip(cases,bits,strict=True):
                c['useful'] = bit == '1'
            run.update(cases=cases,note=note)
            run['metadata'].pop('reviewId', None)
        row[v].append(run)
    validate(rows)
    return rows


def summary(rows):
    repos = sorted(set(r['repo'] for r in rows))
    return {'overall': compare(rows),
            'byRepo': {repo: compare([r for r in rows if r['repo'] == repo]) for repo in repos},
            'byProbe': {label: compare(group) for label, flag in [('available', True), ('absent', False)]
                        if (group := [r for r in rows if r['eligible'] == flag])}}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('worksheet', type=Path)
    parser.add_argument('--build', nargs=3, type=Path, metavar=('SAMPLES','RUNS','SCORES'))
    args = parser.parse_args()
    if args.build:
        samples_file, run_file, score_file = args.build
        records = worksheet(json.loads(samples_file.read_text(encoding='utf-8')),
                            [json.loads(line) for line in run_file.read_text(encoding='utf-8').splitlines()],
                            json.loads(score_file.read_text(encoding='utf-8')))
        args.worksheet.write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(summary(json.loads(args.worksheet.read_text(encoding='utf-8'))), indent=2))
