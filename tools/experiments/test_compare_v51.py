import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from compare_v51 import compare, REVISIONS, summary


def sample(i=1):
    row = dict(id=i, repo='example/app', sha='a'*40, sha256='b'*64, eligible=True, start=2, end=8)
    for version, (name, digest) in REVISIONS.items():
        metadata = dict(promptVersion='ai-review/'+name, promptHash=digest, schemaVersion='ai-review-output/'+name,
                        modelName='codestral-latest', providerName='mistral', contextHash='c'*64,
                        snapshotId=row['sha'], latencyMillis=510, inputTokens=1000, outputTokens=200, findingCount=1)
        cases = [dict(line=2, branch='UNVERIFIED', step='NONE', useful=False)]
        if version == 'V51':
            cases = [dict(line=3, branch='VERIFIED', step='MATCH', useful=True),
                     dict(line=3, branch='CONTRADICTED', step='DIFFERENT', useful=False)]
        row[version] = [dict(id=i, version=version, sha256=row['sha256'], eligible=True,
                             round=1, metadata=metadata, omitted=0, cases=cases)]
    return row


class PairedTests(unittest.TestCase):
    def test_paired_counts_do_not_count_statements_as_extra_branches(self):
        a = sample()
        b = sample(2)
        b['V51'][0].update(cases=[], omitted=1)
        b['V51'][0]['metadata']['findingCount'] = 0
        stats = summary([a,b])['overall']
        self.assertEqual(stats['V51']['branch'], dict(VERIFIED=1, CONTRADICTED=1, UNVERIFIED=0))
        self.assertEqual(stats['V51']['cases'], 2)
        self.assertEqual(stats['V51']['statementFunctions'], 1)
        self.assertEqual(stats['V51']['useful'], 1)
        self.assertEqual(stats['coverage']['gains'], [1])
        self.assertEqual(stats['pairs'], 2)

    def test_unmatched_failures_and_retries_are_separate(self):
        a, b = sample(), sample(2)
        for row in a,b:
            r = row['V5'][0]
            r['round'] = 2
            row['V5'].insert(0,dict(id=row['id'],version='V5',round=1,sha256=r['sha256'],
                                    eligible=True,error='PROVIDER_RATE_LIMITED'))
        del b['V5'][1]
        stats = compare([a,b])
        self.assertEqual(stats['V5']['attempts'],3)
        self.assertEqual(stats['V5']['first'],dict(PROVIDER_RATE_LIMITED=2))
        self.assertEqual(stats['V51']['allUseful'],2)
        self.assertEqual(stats['V51']['useful'],1)
        self.assertEqual(stats['pairs'],1)

    def test_auto_replay_routes_before_scoring_even_if_other_answer_is_better(self):
        a, b = sample(), sample(2)
        b['eligible'] = b['V5'][0]['eligible'] = b['V51'][0]['eligible'] = False
        for case in b['V51'][0]['cases']:
            case.update(branch='UNVERIFIED', step='NONE', useful=True)
        report = summary([a,b])
        self.assertEqual(report['overall']['autoReplay']['useful'],1)
        self.assertEqual(report['overall']['V51']['useful'],2)
        self.assertEqual(report['byProbe']['absent']['autoReplay']['checkedFunctions'],0)

    def test_mismatches_are_rejected(self):
        for wrong in [dict(sha256='d'*64),dict(version='V5'),dict(id=2),dict(eligible=False),dict(round=2)]:
            row = sample()
            row['V51'][0].update(wrong)
            with self.assertRaises(ValueError):
                compare([row])
        for wrong in [dict(promptHash='a'*64),dict(modelName='other'),dict(snapshotId='e'*40)]:
            row = sample()
            row['V5'][0]['metadata'].update(wrong)
            with self.assertRaises(ValueError):
                compare([row])

    def test_no_replacing_a_success_or_counting_a_contradiction(self):
        row = sample()
        with self.assertRaises(ValueError):
            compare([row,copy.deepcopy(row)])
        row['V5'].append(dict(row['V5'][0], round=2))
        with self.assertRaises(ValueError):
            compare([row])
        row = sample()
        row['V51'][0]['cases'][1]['useful'] = True
        with self.assertRaises(ValueError):
            compare([row])
