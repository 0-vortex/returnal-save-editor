"""Picks one layout per story state of biomes 1 to 6, the way SpeedrunKit's layout table does, for the layout viewer.

  python3 research/rooms/scripts/story-defaults.py CATALOG.tsv OUT.tsv

CATALOG.tsv is the layout catalog of research/cut-content/scripts/layouts.ts (catalog-shipped.tsv). OUT.tsv gets one
line per story folder: generator, folder, seed. The rule is SpeedrunKit's pick_default (returnal-mods,
SpeedrunKit/tools/make-layouts.py): the shortest route in metres; with no route, the most max-health pickups, then
the most health pickups; ties go to the lowest seed. Challenge folders are left out.
"""
import csv
import math
import sys

GENERATORS = ('AlienForest', 'CrimsonDesert_TE', 'Citadel', 'Swamp', 'IceComplex', 'UnderwaterRuins')


def number(text):
    try:
        value = float(text)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) else None


def count(text):
    value = number(text)
    return int(value) if value is not None else 0


def pick_default(rows):
    """The shortest route_m; without any, the most max_hp, then the most health. Ties: the lowest seed."""
    routed = [row for row in rows if number(row['route_m']) is not None]
    if routed:
        return int(min(routed, key=lambda row: (number(row['route_m']), int(row['seed'])))['seed'])
    return int(min(rows, key=lambda row: (-count(row['max_hp']), -count(row['health']), int(row['seed'])))['seed'])


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    catalog, out = sys.argv[1:]
    folders = {}
    csv.field_size_limit(1 << 24)
    with open(catalog, encoding='utf-8', newline='') as f:
        for row in csv.DictReader(f, delimiter='\t'):
            if row['generator'] in GENERATORS and row['flags'] != 'Challenge':
                folders.setdefault((row['generator'], row['flags']), []).append(row)
    with open(out, 'w', encoding='utf-8') as f:
        for (generator, folder), rows in sorted(folders.items()):
            f.write(f'{generator}\t{folder}\t{pick_default(rows)}\n')
    print(f'{len(folders)} story states -> {out}')


if __name__ == '__main__':
    main()
