"""Writes the layout viewer's data under VIEWER_DIR/data: list.js (every layout's numbers, for the list page), one map
script per biome (map.html), and index.js.

  python3 research/rooms/scripts/build-viewer.py VIEWER.jsonl ROOMS_META.json CONTENTS.tsv SELECTORS.tsv VIEWER_DIR [OUTLINES.json]

VIEWER_DIR is public/layouts: the page ships with the site (https://0-vortex.github.io/returnal-save-editor/layouts/).

VIEWER.jsonl comes from speedrun.ts with the story-state defaults of story-defaults.py as its EXTRA list. The data are
plain scripts (not JSON fetched at run time), so the page also works opened from disk. Each biome's script sets
SRV.biomes[slug]; numbers are the ones layouts.xlsx has (speedrun_model.py), coordinates are world centimetres.
OUTLINES.json is room-outlines.json from research/reverse-engineering/scripts/room-outlines.mjs (RE-113): each room's
floor seen from above, in room space. The map files keep it per room as shapes[name id] = [1, label point, loop...];
points are room-space decimetres, loops flat [x0, y0, x1, y1, ...], outer loops counter-clockwise and holes clockwise
(fill even-odd). Rooms with no map mesh get null: the game builds its map from that mesh, so the page draws them
around their doors and pickups instead of as their room volume (the Derelict Citadel boss arena's is 1.5 km wide).
It also writes VIEWER_DIR/nicknames.js once, with every room on a first-visit route, for the runners to name.
"""
import json
import math
import re
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402
from speedrun_model import BIOMES, COUNTS, DOOR_KINDS, DOOR_LABELS, GROUPS, Model, template_names  # noqa: E402

DOORS = ['door_main', 'door_optional', 'door_locked', 'door_arena', 'door_exit', 'door_boss']
assert sorted(DOORS) == sorted(k for k, _ in DOOR_KINDS)
LOCATOR_GROUPS = [k for k, _, _ in GROUPS] + ['elites'] + DOORS + ['other']
LABELS = {k: label for k, label, _ in GROUPS} | {'elites': 'elite enemy spots', 'other': 'other things'} | DOOR_LABELS


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


# The list's categories, in the order a run plays them: Overgrown Ruins' tutorial (its first visit) and true biome 1
# (story state 100100000000, FirstPlay and ChaserIntro: the cycle after the tutorial), each other biome's first visit,
# then the SpeedrunKit defaults of every other story state.
TUTORIAL, TRUE_1 = ('AlienForest', '000000000000'), ('AlienForest', '100100000000')


def category(r):
    if r['extra']:
        return 'other'
    return {TUTORIAL: 'tutorial', TRUE_1: 'true1'}.get((r['generator'], r['folder']), 'first')


SIMPLIFY_CM = 50   # outline tolerance: the outlines are 25 cm rasters
MIN_LOOP_CM2 = 2e4  # floor islands under 2 m² are left out


def area(p):
    return sum(p[k][0] * p[(k + 1) % len(p)][1] - p[(k + 1) % len(p)][0] * p[k][1] for k in range(len(p))) / 2


def simplify(pts, tol):
    """Ramer-Douglas-Peucker on a closed loop, split at the point farthest from the first."""
    if len(pts) < 5:
        return pts

    def run(seq):
        stack, keep = [(0, len(seq) - 1)], {0, len(seq) - 1}
        while stack:
            a, b = stack.pop()
            (x1, y1), (x2, y2) = seq[a], seq[b]
            length = math.hypot(x2 - x1, y2 - y1) or 1e-9
            far, at = -1.0, None
            for k in range(a + 1, b):
                x0, y0 = seq[k]
                d = abs((y2 - y1) * x0 - (x2 - x1) * y0 + x2 * y1 - y2 * x1) / length
                if d > far:
                    far, at = d, k
            if at is not None and far > tol:
                keep.add(at)
                stack += [(a, at), (at, b)]
        return [seq[k] for k in sorted(keep)]

    b = max(range(len(pts)), key=lambda k: (pts[k][0] - pts[0][0]) ** 2 + (pts[k][1] - pts[0][1]) ** 2)
    first, second = run(pts[:b + 1]), run(pts[b:] + pts[:1])
    out = first[:-1] + second[:-1]
    return out if len(out) >= 3 else pts


def inside(x, y, loops):
    c = False
    for p in loops:
        for k in range(len(p)):
            (x1, y1), (x2, y2) = p[k], p[k - 1]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                c = not c
    return c


def edge_distance(x, y, loops):
    best = math.inf
    for p in loops:
        for k in range(len(p)):
            (x1, y1), (x2, y2) = p[k - 1], p[k]
            dx, dy = x2 - x1, y2 - y1
            t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / ((dx * dx + dy * dy) or 1e-9)))
            best = min(best, math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)))
    return best


def label_point(loops):
    """A point well inside the shape for the room's name and marks: the biggest loop's centroid when it is inside,
    otherwise the point of a coarse grid farthest from any edge."""
    outer = max((p for p in loops if area(p) > 0), key=area, default=None) or max(loops, key=lambda p: abs(area(p)))
    a = area(outer)
    cx = sum((outer[k][0] + outer[k - 1][0]) * (outer[k - 1][0] * outer[k][1] - outer[k][0] * outer[k - 1][1]) for k in range(len(outer))) / (6 * a)
    cy = sum((outer[k][1] + outer[k - 1][1]) * (outer[k - 1][0] * outer[k][1] - outer[k][0] * outer[k - 1][1]) for k in range(len(outer))) / (6 * a)
    if inside(cx, cy, loops) and edge_distance(cx, cy, loops) > 300:
        return cx, cy
    xs, ys = [q[0] for q in outer], [q[1] for q in outer]
    best, at = -1.0, (cx, cy)
    for i in range(1, 16):
        for j in range(1, 16):
            x = min(xs) + (max(xs) - min(xs)) * i / 16
            y = min(ys) + (max(ys) - min(ys)) * j / 16
            if inside(x, y, loops):
                d = edge_distance(x, y, loops)
                if d > best:
                    best, at = d, (x, y)
    return at


def shape_of(room):
    """[1, label point, loop...] for a room of room-outlines.json, in room-space decimetres; None with no floor."""
    kind, loops = 1, [lp['points'] for lp in room.get('floor') or [] if abs(area(lp['points'])) >= MIN_LOOP_CM2]
    if not loops:
        return None
    loops = [simplify([tuple(q) for q in p], SIMPLIFY_CM) for p in loops]
    lx, ly = label_point(loops)
    dm = lambda v: int(round(v / 10))
    return [kind, [dm(lx), dm(ly)]] + [[dm(v) for q in p for v in q] for p in loops]


def main():
    if len(sys.argv) not in (6, 7):
        raise SystemExit(__doc__)
    jsonl, meta_file, contents_file, selectors_file, out_dir = sys.argv[1:6]
    outlines = {}
    if len(sys.argv) == 7:
        outlines = {r['room']: r for r in json.load(open(sys.argv[6]))['rooms']}
    out = Path(out_dir)
    (out / 'data').mkdir(parents=True, exist_ok=True)
    m = Model(meta_file, contents_file, selectors_file)
    records = [json.loads(line) for line in open(jsonl) if line.strip()]
    file_size = defaultdict(int)
    for r in records:
        if not r['extra']:
            file_size[(r['generator'], r['folder'], r['variant'], r['file'])] += 1

    index = {'built': f'{date.today():%d %b %Y}', 'biomes': [],
             'groups': [{'key': k, 'label': LABELS[k]} for k in LOCATOR_GROUPS],
             'counts': [{'key': k, 'label': label} for k, label in COUNTS]}
    route_rooms = defaultdict(set)
    listing = {'biomes': [], 'sets': [], 'layouts': []}
    for bi, (generator, (biome, _)) in enumerate(BIOMES.items()):
        if generator == TUTORIAL[0]:
            listing['sets'] += [
                {'key': f'{slug(biome)}-tutorial', 'label': f'{biome}: tutorial', 'b': bi, 'c': 'tutorial',
                 'title': f'The first visit, story state {TUTORIAL[1]} (no story flags set): the tutorial cycle'},
                {'key': slug(biome), 'label': f'{biome}: true biome 1', 'b': bi, 'c': 'true1',
                 'title': f'Story state {TRUE_1[1]} (FirstPlay, ChaserIntro): the cycle after the tutorial'}]
        else:
            listing['sets'].append({'key': slug(biome), 'label': biome, 'b': bi, 'c': 'first', 'title': 'The first visit (no story flags set)'})
    listing['sets'].append({'key': 'other-states', 'label': 'Other story states', 'b': -1, 'c': 'other',
                            'title': 'For every other story state of biomes 1 to 6, the one layout SpeedrunKit gives it by default'})
    set_of = {(x['b'], x['c']): k for k, x in enumerate(listing['sets'])}
    shape_cache = {}
    missing = defaultdict(set)
    for generator, (biome, _) in BIOMES.items():
        recs = [r for r in records if r['generator'] == generator]
        names, name_at = [], {}
        classes, class_at = [], {}
        content = {}

        def name_id(n):
            if n not in name_at:
                name_at[n] = len(names)
                names.append(n)
            return name_at[n]

        def class_id(c):
            if c not in class_at:
                class_at[c] = len(classes)
                classes.append(c)
            return class_at[c]

        flag_names = build.GENERATOR_DATA[generator]['flags']
        layouts = []
        for r in recs:
            ids = [name_id(n) for n in r['rooms']]
            for i, n in enumerate(r['rooms']):
                key = f'{ids[i]}|{r["folder"]}'
                if key not in content:
                    c = m.room_counts(n, generator, r['folder'])
                    content[key] = {'f': c['fights'], 'e': list(c['enemies']), 'h': list(c['hazards']), 'p': c['pickups'], 'o': c['other']}
            on_route, route_other = m.tally(r, sorted(set(r['route'])))
            whole, whole_other = m.tally(r, range(len(r['rooms'])))
            loc = []
            for room, ltype, actor, x, y, z in r['locators']:
                g = m.locator_group(ltype, actor)
                if g is None:
                    continue
                loc.append([room, LOCATOR_GROUPS.index(g), class_id(re.sub(r'^BP_', '', actor) or ltype), x, y, z, 1 if ltype == 'HookShotBonus' else 0])
            size = file_size.get((r['generator'], r['folder'], r['variant'], r['file']))
            rnd = lambda v: None if v is None else int(round(v))
            layouts.append({
                's': r['seed'], 'st': r['folder'], 'x': 1 if r['extra'] else 0, 'c': category(r),
                'sf': ', '.join(n for n, d in zip(flag_names, r['folder']) if d == '1'),
                'v': r['variant'], 't': template_names(generator, r['folder'], r['variant']),
                'f': f"{r['file']}-{size}.biolayout" if size else f"{r['file']}", 'i': r['index'],
                'n': ids, 'g': r['geo']['rooms'], 'l': r['geo']['links'],
                'r': r['route'], 'via': r['via'], 'a': r['start'], 'b': -1 if r['boss'] is None else r['boss'],
                'mp': r['mainpath'], 'ex': [[e['room'], e['hops'], rnd(e['metres'])] for e in r['exits']],
                'loc': loc,
                'k': {'rooms': sum(1 for n in r['rooms'] if not m.non_room(n)), 'mainpath': len(r['mainpath']),
                      'bossHops': r['bossHops'], 'bossMetres': rnd(r['bossMetres']),
                      'routeHops': r['routeHops'], 'routeMetres': rnd(r['routeMetres']),
                      'route': {k: on_route[k] for k, _ in COUNTS}, 'layout': {k: whole[k] for k, _ in COUNTS},
                      'routeOther': route_other, 'layoutOther': whole_other},
            })
            if not r['extra']:
                route_rooms[biome].update(r['rooms'][i] for i in r['route'])
            seen, order = set(), []
            for i in r['route']:
                if i not in seen:
                    seen.add(i)
                    order.append(ids[i])
            k = layouts[-1]['k']
            bi = len(listing['biomes'])
            listing['layouts'].append({
                'b': bi, 'c': set_of[(-1, 'other')] if r['extra'] else set_of[(bi, category(r))], 's': r['seed'], 'st': r['folder'], 'x': 1 if r['extra'] else 0,
                'sf': layouts[-1]['sf'], 't': layouts[-1]['t'], 'v': r['variant'], 'rt': order,
                'k': [k['rooms'], k['mainpath'], k['bossHops'], k['bossMetres'], k['routeHops'], k['routeMetres']],
                'cr': [k['route'][c] for c, _ in COUNTS], 'cl': [k['layout'][c] for c, _ in COUNTS]})
        shapes = []
        for n in names:
            if n not in shape_cache:
                shape_cache[n] = shape_of(outlines[n]) if n in outlines else None
            if outlines and shape_cache[n] is None and not m.non_room(n):
                missing[biome].add(n)  # no map mesh: drawn around its doors and pickups
            shapes.append(shape_cache[n])
        data = {'name': biome, 'generator': generator, 'names': names, 'types': [m.type_of(n) for n in names],
                'walk': [0 if m.non_room(n) else 1 for n in names], 'shapes': shapes, 'classes': classes, 'content': content,
                'layouts': layouts}
        s = slug(biome)
        listing['biomes'].append({'slug': s, 'name': biome, 'names': names, 'types': data['types']})
        text = ('// Generated by research/rooms/scripts/build-viewer.py: the layouts of ' + biome + '.\n'
                '(window.SRV = window.SRV || { biomes: {} }).biomes[' + json.dumps(s) + '] = '
                + json.dumps(data, separators=(',', ':')) + ';\n')
        (out / 'data' / f'{s}.js').write_text(text)
        index['biomes'].append({'slug': s, 'name': biome, 'layouts': len(layouts),
                                'listed': sum(1 for x in layouts if not x['x']), 'defaults': sum(1 for x in layouts if x['x']),
                                'bytes': len(text)})
    listing['k'] = ['rooms', 'mainpath', 'bossHops', 'bossMetres', 'routeHops', 'routeMetres']
    listing['counts'] = [c for c, _ in COUNTS]
    text = ('// Generated by research/rooms/scripts/build-viewer.py: every layout\'s numbers, for the list page.\n'
            '(window.SRV = window.SRV || { biomes: {} }).list = ' + json.dumps(listing, separators=(',', ':')) + ';\n')
    (out / 'data' / 'list.js').write_text(text)
    print(f'list: {len(listing["layouts"])} layouts, {len(text) / 1e6:.2f} MB')
    for biome, names_missing in missing.items():
        print(f'{biome}: no map mesh for {len(names_missing)} rooms: {", ".join(sorted(names_missing))}')
    (out / 'data' / 'index.js').write_text('// Generated by research/rooms/scripts/build-viewer.py.\n'
                                           '(window.SRV = window.SRV || { biomes: {} }).index = ' + json.dumps(index, indent=1) + ';\n')
    nick = out / 'nicknames.js'
    if not nick.exists():
        lines = ['// Room nicknames for the layout viewer: fill in the names runners use ("AF_Tiny_02": "Pool").',
                 '// Rooms on a first-visit route, by biome. An empty name shows the room name only.',
                 'window.SRV_NICKNAMES = {']
        for biome in BIOMES.values():
            lines.append(f'  // {biome[0]}')
            lines += [f'  {json.dumps(n)}: "",' for n in sorted(route_rooms[biome[0]], key=str.lower)]
        lines.append('};')
        nick.write_text('\n'.join(lines) + '\n')
    for b in index['biomes']:
        print(f"{b['name']}: {b['layouts']} layouts ({b['listed']} in full story states, {b['defaults']} story-state defaults), {b['bytes'] / 1e6:.1f} MB")


if __name__ == '__main__':
    main()
