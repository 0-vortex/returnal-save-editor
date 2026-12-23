"""Writes the layout viewer's data: one script per biome under VIEWER_DIR/data, and data/index.js.

  python3 research/rooms/scripts/build-viewer.py VIEWER.jsonl ROOMS_META.json CONTENTS.tsv SELECTORS.tsv VIEWER_DIR

VIEWER_DIR is public/layouts: the page ships with the site (https://0-vortex.github.io/returnal-save-editor/layouts/).

VIEWER.jsonl comes from speedrun.ts with the story-state defaults of story-defaults.py as its EXTRA list. The data are
plain scripts (not JSON fetched at run time), so the page also works opened from disk. Each biome's script sets
SRV.biomes[slug]; numbers are the ones layouts.xlsx has (speedrun_model.py), coordinates are world centimetres.
It also writes VIEWER_DIR/nicknames.js once, with every room on a first-visit route, for the runners to name.
"""
import json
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


def main():
    if len(sys.argv) != 6:
        raise SystemExit(__doc__)
    jsonl, meta_file, contents_file, selectors_file, out_dir = sys.argv[1:]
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
                's': r['seed'], 'st': r['folder'], 'x': 1 if r['extra'] else 0,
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
        data = {'name': biome, 'generator': generator, 'names': names, 'types': [m.type_of(n) for n in names],
                'walk': [0 if m.non_room(n) else 1 for n in names], 'classes': classes, 'content': content, 'layouts': layouts}
        s = slug(biome)
        text = ('// Generated by research/rooms/scripts/build-viewer.py: the layouts of ' + biome + '.\n'
                '(window.SRV = window.SRV || { biomes: {} }).biomes[' + json.dumps(s) + '] = '
                + json.dumps(data, separators=(',', ':')) + ';\n')
        (out / 'data' / f'{s}.js').write_text(text)
        index['biomes'].append({'slug': s, 'name': biome, 'layouts': len(layouts),
                                'firstVisits': sum(1 for x in layouts if not x['x']), 'defaults': sum(1 for x in layouts if x['x']),
                                'bytes': len(text)})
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
        print(f"{b['name']}: {b['layouts']} layouts ({b['firstVisits']} first visits, {b['defaults']} story-state defaults), {b['bytes'] / 1e6:.1f} MB")


if __name__ == '__main__':
    main()
