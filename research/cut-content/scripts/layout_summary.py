"""Summarises a layouts.ts catalog: spread per generator, and the quickest layout per file.

    python3 -I layout_summary.py CATALOG.tsv OUT_DIR

Writes OUT_DIR/per-generator.tsv and OUT_DIR/quickest-per-file.tsv, and prints the first.
"Quickest" means the fewest rooms from the start room to the boss room along used doors,
then the fewest walked metres (room origin to room origin). Reads the catalog only.
"""

import csv
import statistics
import sys
from collections import defaultdict
from pathlib import Path


def num(v: str) -> float | None:
    try:
        return float(v)
    except ValueError:
        return None


def spread(values: list[float]) -> str:
    if not values:
        return ''
    return f'{min(values):g} / {statistics.median(values):g} / {max(values):g}'


def main() -> None:
    catalog, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    rows = list(csv.DictReader(catalog.open(encoding='utf-8'), delimiter='\t'))

    by_gen: dict[str, list[dict[str, str]]] = defaultdict(list)
    by_file: dict[tuple[str, str, str, str], list[dict[str, str]]] = defaultdict(list)
    for r in rows:
        by_gen[r['generator']].append(r)
        by_file[(r['generator'], r['flags'], r['variant'], r['file'])].append(r)

    cols = ['generator', 'layouts', 'files', 'no_boss', 'rooms', 'boss_hops', 'boss_m', 'route_hops', 'keys_tour', 'reward_rooms', 'health', 'max_hp']
    lines = ['\t'.join(cols)]
    for g in sorted(by_gen, key=lambda g: -len(by_gen[g])):
        rs = by_gen[g]
        files = {r['file'] for r in rs}
        no_boss = sum(1 for r in rs if num(r['boss_hops']) is None)
        cells = [g, str(len(rs)), str(len(files)), str(no_boss)]
        for c in cols[4:]:
            cells.append(spread([v for r in rs if (v := num(r[c])) is not None]))
        lines.append('\t'.join(cells))
    (out / 'per-generator.tsv').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print('min / median / max per layout')
    print('\n'.join(lines))

    qcols = ['generator', 'flags', 'variant', 'file', 'layouts', 'index', 'seed', 'boss_hops', 'boss_m',
             'file_median_hops', 'rooms', 'health', 'max_hp', 'exits']
    q = ['\t'.join(qcols)]
    for key in sorted(by_file):
        rs = [r for r in by_file[key] if num(r['boss_hops']) is not None]
        if not rs:
            continue
        best = min(rs, key=lambda r: (num(r['route_hops']) if num(r['route_hops']) is not None else num(r['boss_hops']), num(r['route_m']) or num(r['boss_m']) or 0))
        med = statistics.median(num(r['boss_hops']) for r in rs)
        q.append('\t'.join([*key, str(len(by_file[key])), best['index'], best['seed'], best['boss_hops'],
                            best['boss_m'], f'{med:g}', best['rooms'], best['health'], best['max_hp'], best['exits']]))
    (out / 'quickest-per-file.tsv').write_text('\n'.join(q) + '\n', encoding='utf-8')
    print(f'\n{len(q) - 1} files with a boss room -> {out / "quickest-per-file.tsv"}')


if __name__ == '__main__':
    main()
