"""Builds research/rooms/rooms.xlsx from the outputs of meta.ts and extract.ts and the layout catalog.

    uv run --with openpyxl python build.py ROOMS_META.json EXTRACT_DIR CATALOG.tsv LEVELGEN_STRUCTS.json OUT.xlsx

ROOMS_META.json is meta.ts's output, EXTRACT_DIR holds extract.ts's TSVs (one set per generator),
CATALOG.tsv is `layouts.ts catalog` over the shipped layouts (rooms and route lengths per layout) and
LEVELGEN_STRUCTS.json the reflected <Biome>LevelGenInfo structs (story flag names). Reads files only.
The workbook holds values, no formulas: every number is a count made here from the layout files.
"""

import csv
import glob
import json
import os
import statistics
import sys
from collections import Counter, defaultdict

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

csv.field_size_limit(1 << 30)

GENERATORS = [
    'AlienForest', 'CrimsonDesert_TE', 'Citadel', 'Swamp', 'IceComplex', 'UnderwaterRuins',
    'TimelessTower_Phase1', 'TimelessTower_Phase2', 'TimelessTower_Phase3', 'Nightmare',
]
# Ben Lincoln's table of code names to biome names (README section 1.1).
BIOME = {
    'AlienForest': 'Overgrown Ruins', 'CrimsonDesert_TE': 'Crimson Wastes', 'Citadel': 'Derelict Citadel',
    'Swamp': 'Echoing Ruins', 'IceComplex': 'Fractured Wastes', 'UnderwaterRuins': 'Abyssal Scar',
    'TimelessTower_Phase1': 'Tower of Sisyphus, phase 1', 'TimelessTower_Phase2': 'Tower of Sisyphus, phase 2',
    'TimelessTower_Phase3': 'Tower of Sisyphus, phase 3', 'Nightmare': 'Nightmare',
}
THEME_BIOME = {
    'alienforest': 'Overgrown Ruins', 'crimson': 'Crimson Wastes', 'citadel': 'Derelict Citadel', 'swamp': 'Echoing Ruins',
    'icecomplex': 'Fractured Wastes', 'underwater': 'Abyssal Scar', 'timelesstower': 'Tower of Sisyphus',
    'eternaltower': 'Tower of Sisyphus', 'nightmare': 'Nightmare',
}
# The <Biome>LevelGenInfo struct whose fields spell a generator's folder name, digit by digit.
FLAG_STRUCT = {
    'AlienForest': 'AlienForestLevelGenInfo', 'CrimsonDesert_TE': 'CrimsonDesertLevelGenInfo', 'Citadel': 'CitadelLevelGenInfo',
    'Swamp': 'SwampLevelGenInfo', 'IceComplex': 'IceComplexLevelGenInfo', 'UnderwaterRuins': 'UnderwaterRuinsLevelGenInfo',
}

README_ROWS = [
    ('What this is', 'Room data of Returnal on PC (Steam build of 25 Apr 2023), read from the game files on 21 Dec 2026. '
                     'A biome run uses a pre-built layout: {files:,} layout files hold {layouts:,} layouts, and a run loads one of them. '
                     'There are {rooms} room metadata files; {used} of those rooms appear in shipped layouts, the rest are test, debug or unused rooms.'),
    ('Rooms', 'One row per room metadata file. The usage columns count over all shipped layouts. "Rooms from start" counts rooms from the '
              'start room along used doors and the inferred links (see Links). "Placed without a door link": placements with no door and no inferred link, such as blockers and backgrounds.'),
    ('Doors', 'The doors of the rooms that appear in layouts. D0, D1 ... are the doors of the room\'s metadata file, in order. '
              'X1, X2 ... are doors found only in the layouts (TT_Cavern_00, UR_Mainpath_Bottom_02, UR_Reward_Climb_00), numbered by height. '
              'Used, Closed, Open and Not listed count room placements; a closed door is one the layout walls off.'),
    ('Links', 'Which room connects to which, through which doors, summed over all layouts. "door": a used door of the layout file, '
              'from the room placed first. "inferred": pieces that no door connects, linked by room type (Crimson Wastes teleporters, '
              'the Derelict Citadel boss room, Fractured Wastes eagle nests); not checked in game.'),
    ('Story states', 'One row per layout folder. The folder name spells the biome\'s story flags, one digit per flag (1 = set). A run loads a layout '
                     'from the folder that matches the save\'s flags. "Different room sets": layouts that differ in which rooms they place.'),
    ('Rooms by state', 'The room combinations: which rooms each story state places, and in what share of its layouts.'),
    ('Layout files', 'One row per layout file: folder, variant and the range of rooms.'),
    ('Rules', 'What limits the layouts a run can get, each with a confidence and a source.'),
    ('Biome names', 'Code names to biome names after Ben Lincoln\'s table (reported, https://www.beneaththewaves.net/Projects/Returnal.html): '
                    'AlienForest = Overgrown Ruins, CrimsonDesert = Crimson Wastes, Citadel = Derelict Citadel, Swamp = Echoing Ruins, '
                    'IceComplex = Fractured Wastes, UnderwaterRuins = Abyssal Scar, TimelessTower = Tower of Sisyphus. '
                    'Nightmare ships one layout of one room, NM_Start.'),
    ('Story flags', 'Folder digits are the fields of the biome\'s <Biome>LevelGenInfo struct in reflected order (Returnal DLL). For Overgrown Ruins three '
                    'saves rebuild their own folder from their flags. The Tower of Sisyphus has two flags whose names are not matched: '
                    'candidates are TTPersistentStage1 or TTPersistentStage2, and TT_Trailer_Run.'),
    ('Numbers', 'Values, not formulas: counted by research/rooms/scripts (meta.ts, extract.ts, build.py) from the unpacked game files. '
                'Rooms to boss and the first-visit routes come from the layout catalog of research/cut-content/scripts/layouts.ts; '
                'the catalog and extract.ts agree on the room count of every layout.'),
    ('Confidence', 'files: read in the game files. confirmed in game: seen by you in game. reported: told by you or someone else. '
                   'untested: a guess from names or code, not checked.'),
]

RULES = [
    ('The folder is the story-flag combination: a run loads a layout from the folder whose digits match the save\'s flags.',
     'Which of a biome\'s folders a save can get (Story states).', 'files', 'README 6a++, "The folder is the story-flag set" (3 of 3 saves)'),
    ('When no folder matches the flags, the CVar HMQ.LevelGenFlagFallback resets the flags ("if there are no biome layouts for the current persistent flag combination").',
     'Flag combinations without a folder.', 'files, untested', 'README 6a++, "How a cycle picks one" (CVar help text)'),
    ('The variant file of a folder is drawn with even odds, unless a seed is locked or identical generation is forced.',
     'Which file of the folder a run uses.', 'untested', 'README 6a++, "How the game picks a layout" (DLL symbol names only)'),
    ('The save names one layout: LayoutPath (the file) and LayoutSeed (the layout in it). Changing them loads that layout.',
     'Which layout a suspended cycle resumes in.', 'confirmed in game', 'README 3, experiments CS and CF (21 Dec 2026)'),
    ('Room counts per layout (MaximumToPlace, room attributes, room and door types) were applied when the layouts were generated offline.',
     'Nothing at run time: already in the layouts.', 'files', 'Room metadata files (Rooms sheet: Max to place, Room attributes)'),
    ('Each of the six biomes has a Challenge folder of 600 layouts without a boss room, probably for challenge mode.',
     'Challenge runs.', 'untested', 'README 6a++, "The 600 layouts per generator without a boss"'),
    ('Pieces that no door connects are linked by room type: teleporters in Crimson Wastes, the boss room in Derelict Citadel, eagle nests in Fractured Wastes.',
     'Links of kind "inferred".', 'untested', 'README 6a++, "Three biomes come in pieces that no door connects"'),
    ('Derelict Citadel first visit (CitadelFirstplay unset): the tower is activated at the end of the climb, and a teleporter at the top brings you to the start of the bridge.',
     'First-visit route rooms (Story states, Citadel folder 0).', 'reported', 'README 6a++, "First visits" (user, 21 Dec 2026)'),
    ('Abyssal Scar while EyeOfTruthIntro is unset: the Delphic Visor first, in UR_EyeOfTruthPlatform_00.',
     'First-visit route rooms (Story states, UnderwaterRuins folders 00 and 10).', 'reported', 'README 6a++, "First visits" (user, 21 Dec 2026)'),
    ('Tower of Sisyphus: creates random rooms on entry; its boss has special interactions in phases 1 to 3, tied to the story ending, Find Release and the player\'s seed.',
     'Tower runs: the layout counts here do not describe a run.', 'reported', 'README 6a++, "TimelessTower (Tower of Sisyphus)" (user, 21 Dec 2026)'),
    ('Xeno-glyphs, datacubes and other unlocks: not named in the room metadata or the generator data.',
     'Open: how they change the rooms of a run.', 'files (absence); effect open', 'Asked of the user, 21 Dec 2026'),
]

FONT = 'Arial'
HEAD_FILL = PatternFill('solid', start_color='1F3A5F')
NOTE_FILL = PatternFill('solid', start_color='F2F2F2')


def read_tsv(pattern):
    for path in sorted(glob.glob(pattern)):
        with open(path, newline='') as f:
            yield from csv.DictReader(f, delimiter='\t')


def med(values):
    return statistics.median(values) if values else None


def spread(values):
    """min, median, max of a list (None when empty)."""
    return (min(values), med(values), max(values)) if values else (None, None, None)


def hist_values(hist):
    """'h:c h:c' -> list of h repeated c times, without -1 (unreachable)."""
    out = []
    for item in hist.split():
        h, c = item.rsplit(':', 1)
        if h != '-1':
            out.extend([int(h)] * int(c))
    return out


def cluster_extra_doors(points):
    """Doors found only in layouts, named by local position '@x,y,z' (cm). Merges points within 3 cm,
    then numbers them X1, X2 ... by height, x, y."""
    parsed = sorted({p for p in points}, key=lambda s: tuple(int(v) for v in s[1:].split(',')))
    clusters = []
    for p in parsed:
        v = [int(x) for x in p[1:].split(',')]
        for c in clusters:
            if max(abs(a - b) for a, b in zip(c['v'], v)) <= 3:
                c['ids'].append(p)
                break
        else:
            clusters.append({'v': v, 'ids': [p]})
    clusters.sort(key=lambda c: (c['v'][2], c['v'][0], c['v'][1]))
    names = {}
    for k, c in enumerate(clusters, 1):
        for p in c['ids']:
            names[p] = (f'X{k}', c['v'])
    return names


def main():
    meta_file, extract_dir, catalog_file, structs_file, out_file = sys.argv[1:6]
    meta = json.load(open(meta_file))
    by_name = {}
    for r in meta:
        key = r['name'].lower()
        if key in by_name:
            raise SystemExit(f'two metadata files name room {r["name"]}')
        by_name[key] = r
    structs = json.load(open(structs_file))['structs']
    flag_names = {g: [p['name'] for p in structs[s]['props']] for g, s in FLAG_STRUCT.items()}

    # ---- per room, per door and per link usage from extract.ts
    room_rows = defaultdict(lambda: {'gens': set(), 'layouts': 0, 'placements': 0, 'min': None, 'max': 0, 'folders': set(),
                                     'unlinked': 0, 'tags': Counter(), 'hops': []})
    for r in read_tsv(os.path.join(extract_dir, 'rooms-*.tsv')):
        u = room_rows[r['room'].lower()]
        u['name'] = r['room']
        u['gens'].add(r['generator'])
        u['layouts'] += int(r['layouts'])
        u['placements'] += int(r['placements'])
        u['min'] = int(r['min_per_layout']) if u['min'] is None else min(u['min'], int(r['min_per_layout']))
        u['max'] = max(u['max'], int(r['max_per_layout']))
        u['folders'].update(f'{r["generator"]}/{f}' for f in r['folders'].split())
        u['unlinked'] += int(r['unlinked'])
        for item in r['tags'].split():
            t, c = item.rsplit(':', 1)
            u['tags'][t] += int(c)
        u['hops'].extend(hist_values(r['hops']))

    door_rows = defaultdict(Counter)  # (room, door id) -> state counts
    extra_points = defaultdict(set)
    for r in read_tsv(os.path.join(extract_dir, 'doors-*.tsv')):
        door_rows[(r['room'].lower(), r['door'])][r['state']] += int(r['placements'])
        if r['door'].startswith('@'):
            extra_points[r['room'].lower()].add(r['door'])
    link_rows = defaultdict(lambda: {'layouts': 0, 'placements': 0, 'folders': set(), 'gens': set()})
    for r in read_tsv(os.path.join(extract_dir, 'links-*.tsv')):
        for side in ('from_door', 'to_door'):
            room = r['from_room' if side == 'from_door' else 'to_room'].lower()
            if r[side].startswith('@'):
                extra_points[room].add(r[side])
        key = (r['generator'], r['kind'], r['from_room'], r['from_door'], r['door_type'], r['to_room'], r['to_door'], r['to_door_type'])
        u = link_rows[key]
        u['layouts'] += int(r['layouts'])
        u['placements'] += int(r['placements'])
        u['folders'].update(r['folders'].split())
    extra = {room: cluster_extra_doors(points) for room, points in extra_points.items()}

    def door_label(room, door):
        if door == '':
            return ''
        if door.startswith('@'):
            return extra[room.lower()][door][0]
        return f'D{door}'

    # ---- per folder and per file from the catalog, checked against extract.ts's room counts
    extract_rooms = {}
    for g in GENERATORS:
        for r in read_tsv(os.path.join(extract_dir, f'layouts-{g}.tsv')):
            extract_rooms[(g, r['file'], r['index'])] = int(r['rooms'])
    folder_stats = defaultdict(lambda: defaultdict(list))
    file_stats = defaultdict(lambda: defaultdict(list))
    mismatches = 0
    catalog_layouts = 0
    with open(catalog_file, newline='') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            catalog_layouts += 1
            g = r['generator']
            if extract_rooms.get((g, r['file'], r['index'])) != int(r['rooms']):
                mismatches += 1
            flags = r['flags']
            if g == 'Nightmare':
                flags = ''
            for target in (folder_stats[(g, flags)], file_stats[(g, flags, r['variant'], r['file'])]):
                target['rooms'].append(int(r['rooms']))
                for col in ('boss_hops', 'route_hops', 'boss_m', 'route_m', 'keys_tour'):
                    if r[col] != '':
                        target[col].append(int(float(r[col])))
    if mismatches or catalog_layouts != len(extract_rooms):
        raise SystemExit(f'catalog and extract disagree: {mismatches} room counts, {catalog_layouts} vs {len(extract_rooms)} layouts')

    combos = {}
    for r in read_tsv(os.path.join(extract_dir, 'combos-*.tsv')):
        combos[(r['generator'], '' if r['generator'] == 'Nightmare' else r['flags'])] = (int(r['layouts']), int(r['distinct_room_sets']))
    folder_rooms = defaultdict(list)
    for r in read_tsv(os.path.join(extract_dir, 'folders-*.tsv')):
        folder_rooms[(r['generator'], '' if r['generator'] == 'Nightmare' else r['flags'])].append(r)
    biome_layouts = Counter()
    for (g, _), (n, _) in combos.items():
        biome_layouts[g] += n

    def flags_set(g, flags):
        if g == 'Nightmare' or not flags or flags == 'Challenge':
            return ''
        names = flag_names.get(g)
        if not names:
            return ', '.join(f'flag {k + 1}' for k, d in enumerate(flags) if d == '1') or '(none)'
        if len(names) != len(flags):
            raise SystemExit(f'{g}/{flags}: {len(flags)} digits, {len(names)} flags')
        return ', '.join(n for n, d in zip(names, flags) if d == '1') or '(none)'

    # ---- workbook
    wb = Workbook()
    sheets = {}

    def sheet(title, header, widths):
        ws = wb.create_sheet(title)
        ws.append(header)
        for k, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(k)].width = w
        for c in ws[1]:
            c.font = Font(name=FONT, bold=True, color='FFFFFF')
            c.fill = HEAD_FILL
            c.alignment = Alignment(vertical='top', wrap_text=True)
        ws.freeze_panes = 'A2'
        sheets[title] = ws
        return ws

    def finish(ws, formats=None):
        for row in ws.iter_rows(min_row=2):
            for c in row:
                c.font = Font(name=FONT)
        for col, fmt in (formats or {}).items():
            for c in ws[col][1:]:
                c.number_format = fmt
        ws.auto_filter.ref = ws.dimensions

    # Rooms
    ws = sheet('Rooms', ['Biome', 'Room', 'Room type', 'Theme', 'Map', 'In shipped layouts', 'Layouts with it', 'Story states with it',
                         'Times placed', 'Copies per layout', 'Tagged main path', 'Rooms from start: min', 'median', 'max',
                         'Placed without a door link', 'Doors (metadata)', 'Door types (metadata)', 'Doors only in layouts',
                         'Max to place', 'Room attributes', 'Spawn points (metadata)', 'Metadata file'],
               [24, 34, 18, 14, 52, 10, 11, 11, 11, 10, 10, 10, 9, 9, 11, 9, 34, 10, 9, 36, 10, 36])
    used_rooms = set(room_rows)
    rows = []
    for r in meta:
        key = r['name'].lower()
        u = room_rows.get(key)
        gens = sorted(u['gens'], key=GENERATORS.index) if u else []
        biomes = []
        for g in gens:
            b = BIOME[g].split(',')[0]
            if b not in biomes:
                biomes.append(b)
        biome = ', '.join(biomes) if biomes else THEME_BIOME.get(r['theme'].lower(), 'Test or debug')
        dtypes = Counter(d['type'] for d in r['doors'])
        hmin, hmed, hmax = spread(u['hops']) if u else (None, None, None)
        rows.append([
            biome, r['name'], r['type'], r['theme'], r['map'], 'yes' if u else 'no',
            u['layouts'] if u else 0, len(u['folders']) if u else 0, u['placements'] if u else 0,
            (str(u['min']) if u['min'] == u['max'] else f'{u["min"]}-{u["max"]}') if u else '',
            (u['tags']['mainpath'] / u['placements']) if u else None,
            hmin, hmed, hmax, u['unlinked'] if u else None, len(r['doors']),
            ', '.join(f'{t} x{c}' for t, c in dtypes.most_common()), len({v[0] for v in extra.get(key, {}).values()}) or None,
            r['maxToPlace'], ', '.join(sorted(r['attributes'])), sum(r['locators'].values()), r['meta'],
        ])
    order = {b: k for k, b in enumerate(['Overgrown Ruins', 'Crimson Wastes', 'Derelict Citadel', 'Echoing Ruins', 'Fractured Wastes', 'Abyssal Scar', 'Tower of Sisyphus', 'Nightmare'])}
    rows.sort(key=lambda x: (x[5] == 'no', order.get(x[0].split(', ')[0], 99), x[0], x[1].lower()))
    for row in rows:
        ws.append(row)
    finish(ws, {'K': '0%', 'G': '#,##0', 'I': '#,##0', 'O': '#,##0'})

    # Doors
    ws = sheet('Doors', ['Room', 'Door', 'In metadata', 'Door object', 'Door type', 'Door attributes', 'Local x (m)', 'Local y (m)', 'Local z (m)',
                         'Facing (deg)', 'Used', 'Closed', 'Open', 'Not listed'],
               [34, 7, 10, 22, 16, 40, 10, 10, 10, 10, 12, 12, 9, 10])
    for r in sorted(meta, key=lambda m: m['name'].lower()):
        key = r['name'].lower()
        if key not in used_rooms:
            continue
        for d in r['doors']:
            s = door_rows.get((key, str(d['index'])), Counter())
            ws.append([r['name'], f'D{d["index"]}', 'yes', d['object'], d['type'],
                       ', '.join(f'{k}={v}' if v else k for k, v in d['attributes'].items()),
                       round(d['x'] / 100, 2), round(d['y'] / 100, 2), round(d['z'] / 100, 2), d['yaw'],
                       s['used'], s['closed'], s['open'], s['unlisted']])
        seen = {}
        for p, (label, v) in sorted(extra.get(key, {}).items(), key=lambda kv: int(kv[1][0][1:])):
            seen.setdefault(label, (v, Counter()))
            seen[label][1].update(door_rows.get((key, p), Counter()))
        for label, (v, s) in seen.items():
            ws.append([r['name'], label, 'no', '', '', '', round(v[0] / 100, 2), round(v[1] / 100, 2), round(v[2] / 100, 2), None,
                       s['used'], s['closed'], s['open'], s['unlisted']])
    finish(ws, {c: '#,##0' for c in 'KLMN'})

    # Links
    ws = sheet('Links', ['Biome', 'Link', 'From room', 'From door', 'Door type', 'To room', 'To door', 'To door type',
                         'Layouts with it', 'Share of the biome\'s layouts', 'Times placed', 'Story states with it'],
               [26, 9, 34, 8, 16, 34, 8, 16, 11, 11, 11, 11])
    rows = []
    for (g, kind, fr, fd, dt, to, td, tdt), u in link_rows.items():
        rows.append([BIOME[g], 'door' if kind == 'door' else 'inferred', fr, door_label(fr, fd), dt, to, door_label(to, td), tdt,
                     u['layouts'], u['layouts'] / biome_layouts[g], u['placements'], len(u['folders'])])
    rows.sort(key=lambda x: (GENERATORS.index(next(g for g, b in BIOME.items() if b == x[0])), x[2].lower(), x[3], x[5].lower(), x[6]))
    for row in rows:
        ws.append(row)
    finish(ws, {'I': '#,##0', 'J': '0.0%', 'K': '#,##0'})

    # Story states
    ws = sheet('Story states', ['Biome', 'Generator', 'Folder', 'Story flags set', 'Layout files', 'Layouts', 'Different room sets',
                                'Rooms: min', 'median', 'max', 'Rooms to boss: min', 'median', 'max',
                                'First-visit route rooms: min', 'median', 'max', 'Rooms in every layout', 'Rooms in some layouts'],
               [26, 22, 15, 60, 9, 9, 10, 8, 8, 8, 9, 8, 8, 10, 8, 8, 10, 10])
    files_per_folder = Counter((g, fl) for (g, fl, _, _) in file_stats)
    for (g, flags) in sorted(folder_stats, key=lambda k: (GENERATORS.index(k[0]), k[1] == 'Challenge', k[1])):
        st = folder_stats[(g, flags)]
        n, sets = combos[(g, flags)]
        rooms_here = folder_rooms[(g, flags)]
        always = sum(1 for x in rooms_here if int(x['layouts_with_room']) == n)
        route = st['route_hops'] if any(a != b for a, b in zip(st['route_hops'], st['boss_hops'])) else []
        ws.append([BIOME[g], g, flags or '(one file)', flags_set(g, flags) or ('challenge mode (candidate)' if flags == 'Challenge' else ''),
                   files_per_folder[(g, flags)], n, sets, *spread(st['rooms']), *spread(st['boss_hops']), *spread(route),
                   always, len(rooms_here) - always])
    finish(ws, {'F': '#,##0', 'G': '#,##0'})

    # Rooms by state
    ws = sheet('Rooms by state', ['Biome', 'Folder', 'Room', 'Room type', 'Layouts with it', 'Share of the state\'s layouts', 'Times placed', 'In every layout'],
               [26, 15, 34, 18, 11, 11, 11, 10])
    rows = []
    for (g, flags), items in folder_rooms.items():
        n = combos[(g, flags)][0]
        for x in items:
            m = by_name.get(x['room'].lower())
            k = int(x['layouts_with_room'])
            rows.append([BIOME[g], flags or '(one file)', x['room'], m['type'] if m else '', k, k / n, int(x['placements']), 'yes' if k == n else 'no'])
    rows.sort(key=lambda x: (GENERATORS.index(next(g for g, b in BIOME.items() if b == x[0])), x[1] == 'Challenge', x[1], -x[5], x[2].lower()))
    for row in rows:
        ws.append(row)
    finish(ws, {'E': '#,##0', 'F': '0.0%', 'G': '#,##0'})

    # Layout files
    ws = sheet('Layout files', ['Biome', 'Generator', 'Folder', 'Variant', 'File', 'Layouts', 'Rooms: min', 'median', 'max',
                                'Rooms to boss: min', 'median', 'max'],
               [26, 22, 15, 9, 30, 9, 8, 8, 8, 9, 8, 8])
    for (g, flags, variant, file_id) in sorted(file_stats, key=lambda k: (GENERATORS.index(k[0]), k[1] == 'Challenge', k[1], k[2], k[3])):
        st = file_stats[(g, flags, variant, file_id)]
        ws.append([BIOME[g], g, flags or '(one file)', variant, f'{file_id}-{len(st["rooms"])}.biolayout', len(st['rooms']),
                   *spread(st['rooms']), *spread(st['boss_hops'])])
    finish(ws, {'F': '#,##0'})

    # Rules
    ws = sheet('Rules', ['Rule', 'What it limits', 'Confidence', 'Source'], [70, 46, 20, 52])
    readme = 'research/cut-content/README.md'
    for row in RULES:
        ws.append([row[0], row[1], row[2], row[3].replace('README', readme)])
    finish(ws)
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(vertical='top', wrap_text=True)

    # Read me, first
    ws = wb['Sheet']
    ws.title = 'Read me'
    ws.column_dimensions['A'].width = 18
    ws.column_dimensions['B'].width = 120
    used = len(used_rooms)
    total_layouts = sum(biome_layouts.values())
    lines = [(t, x.format(used=used, rooms=len(meta), layouts=total_layouts, files=len(file_stats))) for t, x in README_ROWS]
    ws.append(['Returnal rooms, layouts and links', ''])
    ws['A1'].font = Font(name=FONT, bold=True, size=14)
    for title, text in lines:
        ws.append([title, text])
    for row in ws.iter_rows(min_row=2):
        row[0].font = Font(name=FONT, bold=True)
        row[1].font = Font(name=FONT)
        for c in row:
            c.alignment = Alignment(vertical='top', wrap_text=True)
    wb.move_sheet('Read me', offset=-len(sheets))
    wb.save(out_file)
    print(f'{out_file}: ' + ', '.join(f'{t} {ws.max_row - 1}' for t, ws in sheets.items()))


if __name__ == '__main__':
    main()
