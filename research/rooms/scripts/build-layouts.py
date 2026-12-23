"""Builds layouts.xlsx, the speedrun workbook: every first-visit layout of the six biomes, one row each, with the
route to the boss and what lies on it, for sorting and filtering. Values, not formulas.

  uv run --with openpyxl python research/rooms/scripts/build-layouts.py SPEEDRUN.jsonl ROOMS_META.json CONTENTS.tsv SELECTORS.tsv OUT.xlsx

SPEEDRUN.jsonl comes from speedrun.ts; the other three inputs are build.py's (README, Rebuild).

A room's map content counts from its main level and the sublevels that always load in the biome. Room variants are
rolled each run (R08), so enemy spawn points and hazards are given as the lowest and highest a run can roll: the
variants the room's selector allows in the biome, with the biome's own story flags unset (a first visit) and other
biomes' flags taken as possibly set. Pickups are the layout's own (on its locators) plus the fixed ones in the room
maps; what a variant may add is not counted.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402  (CONTENT_RULES, NON_ROOM_TYPES, GENERATOR_DATA, TEMPLATES, read_tsv)

from openpyxl import Workbook  # noqa: E402
from openpyxl.styles import Alignment, Font  # noqa: E402
from openpyxl.utils import get_column_letter  # noqa: E402

# generator -> (sheet name, EBiome index: bit n of a selector's AllowedInBiomes)
BIOMES = {
    'AlienForest': ('Overgrown Ruins', 1),
    'CrimsonDesert_TE': ('Crimson Wastes', 4),
    'Citadel': ('Derelict Citadel', 3),
    'Swamp': ('Echoing Ruins', 2),
    'IceComplex': ('Fractured Wastes', 7),
    'UnderwaterRuins': ('Abyssal Scar', 5),
}

# Pickup groups by class name (without BP_ and _C); the first match wins. Names after the class names, not checked in game.
GROUPS = [
    ('malignant', 'malignant', r'Cursed'),
    ('healing', 'healing (Silphium)', r'^ColHP(_Small|_Medium|_Large|_Full)?$'),
    ('maxhealth', 'max health (Resin)', r'^ColHP_MaxHPUp(Small|Med|Medium|Large)?$'),
    ('obolites', 'obolites', r'^ColCur_(Small|Medium|Large|XL|Mega)$'),
    ('clarity', 'Clarity', r'^ColCur_Clarity$'),
    ('calibrators', 'calibrators', r'^ColPro_'),
    ('parasites', 'parasites', r'^ColArt_RandomParasite$'),
    ('artifacts', 'artifacts', r'^ColArt_'),
    ('consumables', 'consumables', r'^ColCon_'),
    ('weapons', 'weapons', r'^ColWpn_'),
    ('keys', 'keys', r'^ColKey_'),
    ('chests', 'chests', r'^(SmallChest|KeyChest)$'),
]
GROUP_RX = [(key, re.compile(rx)) for key, _, rx in GROUPS]
# Other things worth a look, listed by class name in the "other" column. Left out: doors, blockers, portals, the shop's
# item boxes (the shops column counts shop rooms) and xeno-glyph samples (lore).
OTHER_RX = re.compile(r'^(Col(?!_XenoglyphSample)\w+|ItemBox|UnlockItemBox|RoomReward\w*|StatUpgradeShrine|ParasiteExtractor|Slotmachine|'
                      r'SacrificialArea|CD_OboliteNode|\w*GraverobberGrave\w*|Bedroll|Destructible_TreasureWall)$')


def short(cls):
    return re.sub(r'^BP_', '', re.sub(r'_C$', '', cls))


def group_of(name):
    for key, rx in GROUP_RX:
        if rx.search(name):
            return key
    return None


def main():
    if len(sys.argv) != 6:
        raise SystemExit(__doc__)
    jsonl, meta_file, contents_file, selectors_file, out = sys.argv[1:]
    layouts = [json.loads(line) for line in open(jsonl) if line.strip()]

    meta = {m['name'].lower(): m for m in json.load(open(meta_file))}
    non_room = lambda name: (meta.get(name.lower()) or {}).get('type', '') in build.NON_ROOM_TYPES
    type_of = lambda name: (meta.get(name.lower()) or {}).get('type', '')

    # ---- each level's content: enemy spawn points, fights, hazards, pickups by group, other things
    rules = [(re.compile(rx), kind) for rx, kind, _ in build.CONTENT_RULES]
    level_vec = defaultdict(Counter)    # level (lower) -> key -> count
    level_other = defaultdict(Counter)  # level (lower) -> class -> count
    room_levels = defaultdict(set)      # room (lower) -> levels (lower)
    for r in build.read_tsv(contents_file):
        cls, n = r['class'], int(r['count'])
        kind = next((k for rx, k in rules if rx.match(cls)), None)
        if not kind:
            continue
        lv = r['level'].lower()
        room_levels[r['room'].lower()].add(lv)
        if kind == 'enemy spawns':
            level_vec[lv]['enemies'] += n
        elif kind == 'fight':
            level_vec[lv]['fights'] += n
        elif kind == 'hazards':
            level_vec[lv]['hazards'] += n
        elif kind in ('pickups', 'items'):
            name = short(cls)
            g = group_of(name)
            if g:
                level_vec[lv][g] += n
            elif OTHER_RX.match(name):
                level_other[lv][name] += n

    # ---- room selectors, by room (as build.py names them)
    selectors = defaultdict(list)
    for r in build.read_tsv(selectors_file):
        named = r['selector'].removeprefix('BP_').removesuffix('_Selector')
        room = named if named.lower() in meta else (r['room_level'] or named)
        selectors[room.lower()].append({**r, 'mask': int(r['allowed_in_biomes'] or 0),
                                        'required': r['required_flags'].split(), 'forbidden': r['forbidden_flags'].split()})

    models = {}

    def model(room, generator):
        """(fixed content, fixed other things, the set's options) of a room in the biome's first visit."""
        key = (room.lower(), generator)
        if key in models:
            return models[key]
        bit = BIOMES[generator][1]
        unset = {f.lower() for f in build.GENERATOR_DATA[generator]['flags']}
        entries = selectors.get(room.lower(), [])
        in_selector = {e['sublevel'].lower() for e in entries}
        base, other, options = Counter(), Counter(), []
        for lv in room_levels.get(room.lower(), ()):
            if lv not in in_selector:
                base.update(level_vec[lv])
                other.update(level_other[lv])
        chance = ''
        for e in entries:
            if e['required_instance_flags'] or e['forbidden_instance_flags']:
                continue  # Tower phase entries
            allowed = (e['mask'] == 0 or e['mask'] & (1 << bit)) and not {f.lower() for f in e['required']} & unset
            if not allowed:
                continue
            lv = e['sublevel'].lower()
            if e['type'] == 'SingleVariation':
                options.append(level_vec.get(lv, Counter()))
                chance = e['selection_chance'] or chance
            else:  # always loads, or loads with the others
                base.update(level_vec.get(lv, Counter()))
                other.update(level_other.get(lv, Counter()))
        if options and chance and float(chance) < 100:
            options.append(Counter())
        models[key] = (base, other, options)
        return models[key]

    def tally(rec, rooms):
        """Counts over a set of room indices of one layout."""
        names = rec['rooms']
        c, lo, hi, other = Counter(), Counter(), Counter(), Counter()
        for i in rooms:
            base, oth, options = model(names[i], rec['generator'])
            c.update(base)
            other.update(oth)
            vals = [o['enemies'] for o in options] or [0]
            lo['enemies'] += min(vals)
            hi['enemies'] += max(vals)
            # a room with hazards: in its fixed content, or in every (min) or any (max) variant it may roll
            lo['hazard_rooms'] += 1 if base['hazards'] or (options and all(o['hazards'] for o in options)) else 0
            hi['hazard_rooms'] += 1 if base['hazards'] or any(o['hazards'] for o in options) else 0
            t = type_of(names[i])
            if re.search('reward', t, re.I) or re.search('_Reward', names[i], re.I):
                c['reward_rooms'] += 1
            if t == 'Shop' or re.search('Shop', names[i], re.I):
                c['shops'] += 1
        inside = set(rooms)
        for room, ltype, actor in rec['locators']:
            if room not in inside:
                continue
            if re.search('elite', ltype, re.I):
                c['elites'] += 1
                continue
            name = short(actor)
            g = group_of(name)
            if g:
                c[g] += 1
                if ltype == 'HookShotBonus':
                    c['grapple'] += 1
            elif OTHER_RX.match(name):
                other[name] += 1
        c['enemies_min'] = c['enemies'] + lo['enemies']
        c['enemies_max'] = c['enemies'] + hi['enemies']
        c['hazard_rooms_min'] = lo['hazard_rooms']
        c['hazard_rooms_max'] = hi['hazard_rooms']
        return c, ', '.join(f'{k} x{n}' if n > 1 else k for k, n in sorted(other.items(), key=lambda kv: (-kv[1], kv[0])))

    # ---- template names of a first-visit variant
    def templates(generator, folder, variant):
        if not variant:
            return '(no templates)'
        names = build.GENERATOR_DATA[generator]['flags']
        flags = dict(zip(names, (d == '1' for d in folder)))
        entries = build.TEMPLATES.get(generator, [])
        sets = [None] * (max((e[0] for e in entries), default=-1) + 1)
        for e in entries:
            if e[4](flags):
                sets[e[0]] = e
        return ' + '.join(s[2][int(ch)] for ch, s in zip(variant, sets) if s is not None and ch != 'x')

    file_size = Counter()
    for rec in layouts:
        file_size[(rec['generator'], rec['folder'], rec['variant'], rec['file'])] += 1

    COUNTS = [('fights', 'room fights'), ('enemies_min', 'enemy spawn points, min'), ('enemies_max', 'enemy spawn points, max'),
              ('elites', 'elite enemy spots'), ('hazard_rooms_min', 'rooms with hazards, min'), ('hazard_rooms_max', 'rooms with hazards, max')] + \
             [(k, label) for k, label, _ in GROUPS] + \
             [('grapple', 'pickups on grapple spots'), ('reward_rooms', 'reward rooms'), ('shops', 'shops')]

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
                'Rooms', 'Main-path rooms', 'Rooms to boss', 'Metres to boss', 'Route rooms', 'Route metres', 'Route via']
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
            row = [r['seed'], r['variant'] or '-', templates(generator, r['folder'], r['variant']), fname, r['index'], r['folder'],
                   sum(1 for n in r['rooms'] if not non_room(n)), len(r['mainpath']), r['bossHops'], rnd(r['bossMetres']),
                   r['routeHops'], rnd(r['routeMetres']), r['via'] or None]
            by_name = {e['name']: e for e in r['exits']}
            for x in exit_names:
                e = by_name.get(x)
                ok = e is not None and e['hops'] >= 0
                row += [e['hops'] if ok else None, rnd(e['metres']) if ok else None]
            on_route, route_other = tally(r, sorted(set(r['route'])))
            whole, whole_other = tally(r, range(len(r['rooms'])))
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
        ('Route', 'The way a first visit has to go: the same as to the boss, except in Derelict Citadel (the tower climb first, then the '
                  'teleport down to the bridge) and Abyssal Scar (the Delphic Visor first), as you described them. Route via names the detour. '
                  'Fractured Wastes\' first-visit layouts have no boss room; there the route is the shortest tour of the layout\'s three '
                  'BiomeKey rooms that ends at the biome exit. That the keys are what the visit needs is our assumption, not checked. '
                  'The Route columns count what is in the route\'s rooms.'),
        ('Exits', 'Rooms and metres from the start room to each biome exit room the layout has.'),
        ('Route and Layout counts', 'Route: in the rooms of the route. Layout: in all rooms. Room fights: rooms with a fight spawner. '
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
