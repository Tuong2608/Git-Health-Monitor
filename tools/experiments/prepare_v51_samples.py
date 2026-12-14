"""Build paired public Java excerpts from three immutable, local Git object stores."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

SOURCES = [
    ('spring-projects/spring-petclinic', '6b2ad3e46f086bcafdb102314a605e837f582e1e', {
        'PetValidator': [39], 'PetController': [76, 108, 145, 186], 'Owner': [100, 129, 147, 176],
        'VisitController': [64, 98], 'OwnerController': [65, 78, 95, 141, 154],
        'PetTypeFormatter': [46, 52], 'VetController': [46, 65]}),
    ('apache/commons-cli', '3a53a351a66bc5634bea646008f884148864bdac', {
        'CommandLine': [190, 312, 616, 938, 1040], 'DefaultParser': [319, 333, 345, 632, 715],
        'Option': [517, 568, 878], 'OptionGroup': [134, 155], 'OptionValidator': [122],
        'Options': [150, 220], 'Util': [58, 75]}),
    ('apache/commons-lang', '29ccc7665f3bc5d84155a3092ab2209a053324e6', {
        'BooleanUtils': [157, 262, 438, 562], 'CharUtils': [354, 435],
        'ObjectUtils': [311, 534, 834, 1000], 'StringUtils': [537, 692, 773, 988, 1493],
        'Validate': [237, 497], 'NumberUtils': [112, 162, 520]}),
]


def samples(stores):
    for group, ((repo, sha, selection), store) in enumerate(zip(SOURCES, stores, strict=True)):
        def git(*args):
            return subprocess.check_output(['git', '--git-dir=' + store, *args]).decode('utf-8')
        paths = git('ls-tree', '-r', '--name-only', sha, 'src/main/java').splitlines()
        number = 20 * group
        for name, starts in selection.items():
            path, = (p for p in paths if p.endswith('/' + name + '.java') and '/help/' not in p)
            lines = git('show', sha + ':' + path).splitlines()
            for start in starts:
                first = lines[start - 1]
                indent = first[:len(first) - len(first.lstrip())]
                end = next(i for i in range(start + 1, len(lines)+1) if lines[i-1] == indent + '}')
                code = '\n'.join(lines[start-1:end])
                if len(code.encode()) > 8192 or end - start >= 200:
                    raise ValueError(path)
                number += 1
                yield dict(id=number, repo=repo, sha=sha, path=path, start=start, end=end, code=code,
                           sha256=hashlib.sha256(code.encode()).hexdigest())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stores', nargs=3, help='bare Git directories for Petclinic, CLI and Lang in that order')
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    rows = list(samples(args.stores))
    if [s['id'] for s in rows] != list(range(1, 61)):
        raise ValueError('Expected 60 excerpts')
    args.out.write_text(json.dumps(rows, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main()
