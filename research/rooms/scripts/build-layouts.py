"""Builds layouts.xlsx, the speedrun workbook: every first-visit layout of the six biomes, one row each, with the
route to the boss and what lies on it, for sorting and filtering. Values, not formulas.

  uv run --with openpyxl python research/rooms/scripts/build-layouts.py SPEEDRUN.jsonl ROOMS_META.json CONTENTS.tsv SELECTORS.tsv OUT.xlsx

SPEEDRUN.jsonl comes from speedrun.ts; the other three inputs are build.py's (README, Rebuild).

What a room holds, and how room variants are counted, is speedrun_model.py's.
"""
import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from speedrun_model import BIOMES, COUNTS, GROUPS, Model, template_names  # noqa: E402

from openpyxl import Workbook  # noqa: E402
from openpyxl.styles import Alignment, Font  # noqa: E402
from openpyxl.utils import get_column_letter  # noqa: E402


def main():
    if len(sys.argv) != 6:
        raise SystemExit(__doc__)
    jsonl, meta_file, contents_file, selectors_file, out = sys.argv[1:]
    # first visits only (every story flag unset); true biome 1 and the story-state defaults (extra) are for the viewer
    layouts = [r for r in (json.loads(line) for line in open(jsonl) if line.strip()) if not r.get('extra') and '1' not in r['folder']]
    m = Model(meta_file, contents_file, selectors_file)

    file_size = Counter()
    for rec in layouts:
        file_size[(rec['generator'], rec['folder'], rec['variant'], rec['file'])] += 1

    wb = Workbook()
    readme = wb.active
    readme.title = 'Read me'
    sheets = {}
    for generator, (sheet_name, _) in BIOMES.items():
        recs = [r for r in layouts if r['generator'] == generator]
        if not recs:
            continue
        exit_names = sorted({e['name'] for r in recs for e in r['exits']})
        head = ['Seed', 'Variant', 'Templates', 'File', 'Layout in file', 'Story state',
                'Rooms', 'Main-path rooms', 'Rooms to boss', 'Metres to boss', 'Route rooms', 'Route metres',
                'Teleports', 'Expected lockdowns', 'Score', 'Route via']
        for x in exit_names:
            head += [f'Rooms to {x}', f'Metres to {x}']
        head += [f'Route: {label}' for _, label in COUNTS] + ['Route: other things']
        head += [f'Layout: {label}' for _, label in COUNTS] + ['Layout: other things', 'Layout path']
        rows = []
        for r in recs:
            size = file_size[(r['generator'], r['folder'], r['variant'], r['file'])]
            fname = f"{r['file']}-{size}.biolayout"
            path = '/'.join(p for p in ('../../Content/LevelGen', f"Default__BP_AngenLevelGen_{generator}_C", r['folder'], r['variant'], fname) if p)
            rnd = lambda x: None if x is None else int(round(x))
            on_route, route_other = m.tally(r, sorted(set(r['route']) | set(r.get('climb', []))))
            row = [r['seed'], r['variant'] or '-', template_names(generator, r['folder'], r['variant']), fname, r['index'], r['folder'],
                   sum(1 for n in r['rooms'] if not m.non_room(n)), len(r['mainpath']), r['bossHops'], rnd(r['bossMetres']),
                   r['routeHops'], rnd(r['routeMetres']), *m.score(r, on_route), r['via'] or None]
            by_name = {e['name']: e for e in r['exits']}
            for x in exit_names:
                e = by_name.get(x)
                ok = e is not None and e['hops'] >= 0
                row += [e['hops'] if ok else None, rnd(e['metres']) if ok else None]
            whole, whole_other = m.tally(r, range(len(r['rooms'])))
            row += [on_route[k] for k, _ in COUNTS] + [route_other or None]
            row += [whole[k] for k, _ in COUNTS] + [whole_other or None, path]
            rows.append(row)
        rows.sort(key=lambda row: (row[11] if row[11] is not None else 1e9, row[10] if row[10] is not None else 1e9, row[0]))
        ws = wb.create_sheet(sheet_name)
        ws.append(head)
        for row in rows:
            ws.append(row)
        for cell in ws[1]:
            cell.font = Font(bold=True)
            cell.alignment = Alignment(wrap_text=True, vertical='top')
        ws.row_dimensions[1].height = 60
        for i, h in enumerate(head, start=1):
            width = 34 if h in ('Templates', 'Route via', 'Layout path') or h.endswith('other things') else (16 if i <= 6 else 11)
            ws.column_dimensions[get_column_letter(i)].width = width
        for row in ws.iter_rows(min_row=2, max_col=1):
            row[0].number_format = '0'  # seeds go past a billion: no scientific notation
        ws.freeze_panes = 'C2'
        ws.auto_filter.ref = ws.dimensions
        sheets[sheet_name] = len(rows)

    # ---- Read me
    readme.append(['Speedrun layouts', ''])
    readme['A1'].font = Font(bold=True, size=14)
    built = f'{date.today():%d %b %Y}'
    count = ', '.join(f'{n} {name}' for name, n in sheets.items())
    notes = [
        ('What this is', f'Every layout a run can get on its first visit to each biome, when none of the biome\'s story flags is set yet: '
                         f'{sum(sheets.values()):,} layouts ({count}). One sheet per biome, one row per layout, sorted by route metres; '
                         'every column can be sorted and filtered. Built from the game files of the PC build (25 Apr 2023) on ' + built + '.'),
        ('Seed', 'The layout\'s seed. On PC, HMQ.LevelGenCacheForcedSeed=<seed> gives a new cycle exactly this layout: typed at the title in '
                 'the UE4SS console, or as a line under [ConsoleVariables] in the user Engine.ini (the game keeps the line, so remove it after). '
                 'The game then skips the template decks and takes the file of the story state that holds the seed. A launch option '
                 '-BootBiome=<biome> starts the cycle in that biome and writes its story flags. Both confirmed in game (research/layout-newgame, F2 and F3). '
                 'A suspended cycle resumes on its LayoutPath and LayoutSeed (Layout path and Seed here), also confirmed in game.'),
        ('Variant, Templates, File', 'The variant folder (one character per template set) with its template names, and the layout file. '
                                     'Layout in file is the layout\'s place in the file (0 is the first).'),
        ('Rooms', 'Walk-through rooms of the layout (no decor, wall pieces or blockers). Main-path rooms: rooms the generator tagged main path.'),
        ('Rooms and metres to boss', 'Along the shortest walk from the start room to the boss room through the layout\'s doors. A room counts once '
                                     'it is entered. Metres add straight lines between room centres along the walk: a rough guide to the distance, '
                                     'not the path you run.'),
        ('Route', 'The way a first visit has to go, through every stop the boss door needs, as a runner gave them (23 Dec 2026), in the '
                  'cheapest allowed order. Derelict Citadel: the tower climb first, then the teleport down to the bridge. Echoing Ruins: both '
                  'key altars (SW_Altar_BiomeKey_01 and _02), then the boss. Fractured Wastes, which has no boss room: the three '
                  'IC_Key_Mainpath_00 key rooms, then the door at IC_BiomeExit_00. Abyssal Scar: the Delphic Visor (UR_EyeOfTruthPlatform_00), '
                  'then the boss key at UR_BossKey_Platforms_00, then the altar UR_Altar_BossKey_00 (a guess, not confirmed: about 2 km more) and '
                  'the boss. Overgrown Ruins and Crimson Wastes go straight to the boss. A route teleports where that saves the walk, a teleport '
                  'counted as 60 m when choosing (5 to 10 s); Route metres are the metres walked, and Route via names the stops and teleports. '
                  'The Route columns count what is in the route\'s rooms.'),
        ('Teleports, Expected lockdowns, Score', 'Score ranks the route: metres walked, plus 60 m per teleport (5 to 10 s) and 250 m '
                  'per expected lockdown (about 30 s at 8 m/s); both weights are assumptions, not timed. Expected lockdowns adds each '
                  'room of the route once at its chance of locking: 1 for a room that locks down, k/n for a room where k of n '
                  'templates carry a lockdown (rough: the game drops some templates before drawing), 0 for the rest.'),
        ('Route and Layout counts', 'Route: in the rooms of the route. Layout: in all rooms. Rooms that lock down: on every first visit or when their arena starts; rooms that may lock down: the encounter drawn decides. Both from the reverse-engineering session\'s table (lockdown-rooms.tsv, read in the game\'s code, not tried in game), except Overgrown Ruins\' relay rooms, which runners saw lock every time. Each room counts once: a cleared room stays cleared. '
                                    'Enemy spawn points: the spawn spheres, closets and proximity spawners in the room maps, where enemies can '
                                    'appear, not how many come; compare them within one biome. Elite enemy spots: the layout\'s EliteEnemy '
                                    'locators. Rooms with hazards: rooms whose map has hazard actors (beams, spike grids, thorn vines ...). '
                                    'Room variants are rolled each run, so these two are given as the lowest and highest a run can roll, from '
                                    'each room\'s selector with this biome\'s story flags unset.'),
        ('Pickups', 'What the layout itself places on its locators, plus the fixed pickups and chests in the room maps. Pickups that a room '
                    'variant may add, enemy drops and chest contents are not counted. Grapple spots: pickups on HookShotBonus locators, '
                    'which by their name need the grapple (not checked in game). Other things: further pickups and interactables by class name.'),
        ('Pickup names', 'Read from class names, not checked in game: healing (Silphium) = ColHP, ColHP_Small, ColHP_Full; max health (Resin) = '
                         'ColHP_MaxHPUp...; obolites = ColCur_Medium, ColCur_Large; Clarity = ColCur_Clarity (possibly Ether); calibrators = '
                         'ColPro_...; parasites = ColArt_RandomParasite; artifacts = other ColArt_...; consumables = ColCon_...; weapons = '
                         'ColWpn_...; keys = ColKey_...; chests = SmallChest, KeyChest; malignant = any class with Cursed (malignant chests too).'),
        ('Confidence', 'Seeds, files, rooms, hops, metres, exits and counts are read from the layout files and room maps (research/rooms/scripts: '
                       'speedrun.ts, build-layouts.py) and match the layout catalog of rooms.xlsx. Names and what a class does in play are '
                       'readings of class names. Not checked on PS5.'),
    ]
    for k, v in notes:
        readme.append([k, v])
    readme.column_dimensions['A'].width = 26
    readme.column_dimensions['B'].width = 120
    for row in readme.iter_rows(min_row=2):
        row[0].font = Font(bold=True)
        row[0].alignment = Alignment(vertical='top')
        row[1].alignment = Alignment(wrap_text=True, vertical='top')
    wb.save(out)
    print(f'{out}: ' + ', '.join(f'{k} {v}' for k, v in sheets.items()))


if __name__ == '__main__':
    main()
