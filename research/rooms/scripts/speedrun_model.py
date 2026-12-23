"""What a layout's rooms hold, for layouts.xlsx (build-layouts.py) and the layout viewer (build-viewer.py).

A room's map content counts from its main level and the sublevels that always load in the biome. Room variants are
rolled each run (R08), so enemy spawn points and rooms with hazards are given as the lowest and highest a run can
roll: the variants the room's selector allows in the biome and story state. The layout's folder says which of the
biome's own story flags are set; other biomes' flags are taken as possibly set. Pickups are the layout's own (on
its locators) plus the fixed ones in the room maps; what a variant may add is not counted.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402  (CONTENT_RULES, NON_ROOM_TYPES, GENERATOR_DATA, TEMPLATES, read_tsv)

# generator -> (biome name, EBiome index: bit n of a selector's AllowedInBiomes)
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
# Other things worth a look, listed by class name. Left out: doors, blockers, portals, the shop's item boxes (the shops
# column counts shop rooms) and xeno-glyph samples (lore).
OTHER_RX = re.compile(r'^(Col(?!_XenoglyphSample)\w+|ItemBox|UnlockItemBox|RoomReward\w*|StatUpgradeShrine|ParasiteExtractor|Slotmachine|'
                      r'SacrificialArea|CD_OboliteNode|\w*GraverobberGrave\w*|Bedroll|Destructible_TreasureWall)$')

# The door actors a layout places, by class (every biome uses the AlienForestDoor... classes). First match wins.
DOOR_KINDS = [('door_boss', r'EmptyBossDoorway'), ('door_exit', r'DoorBiomeExit'), ('door_locked', r'DoorLocked'),
              ('door_arena', r'DoorArena'), ('door_optional', r'DoorSecondaryPath'), ('door_main', r'DoorMainPath')]
DOOR_LABELS = {'door_main': 'doors', 'door_optional': 'optional doors', 'door_locked': 'locked doors', 'door_arena': 'arena doors',
               'door_exit': 'biome exit doors', 'door_boss': 'boss doorways'}

COUNTS = [('fights', 'rooms that lock down'), ('fights_maybe', 'rooms that may lock down'), ('enemies_min', 'enemy spawn points, min'), ('enemies_max', 'enemy spawn points, max'),
          ('elites', 'elite enemy spots'), ('hazard_rooms_min', 'rooms with hazards, min'), ('hazard_rooms_max', 'rooms with hazards, max')] + \
         [(k, label) for k, label, _ in GROUPS] + \
         [('grapple', 'pickups on grapple spots'), ('reward_rooms', 'reward rooms'), ('shops', 'shops')]


def short(cls):
    return re.sub(r'^BP_', '', re.sub(r'_C$', '', cls))


def group_of(name):
    for key, rx in GROUP_RX:
        if rx.search(name):
            return key
    return None


def template_names(generator, folder, variant):
    """The templates of a variant folder, e.g. 'Vista + SwampSmall'."""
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


# Room overseers (the spawner classes): skipped as content. Whether a room locks down comes from the lockdown table.
LOCKDOWN_RX = re.compile(r'^BP_(RoomSpawner.*|TheiaEnemySpawner)_C$')

# Which rooms lock down, per biome (research/rooms/lockdown-rooms.tsv, a copy of the reverse-engineering session's
# table, RE-134 to RE-137 and research/reverse-engineering/lockdowns.md: read in the game's code, not tried in game).
# A room locks only while a carrier is in it (an enemy modifier, a materializer, an arena wave tracker); its spawner
# runs once per stay in the biome, so a room locks at most once on a route. A row's biome is the one its spawner runs
# in: Echoing Ruins' rows cover the AF rooms it borrows, Fractured Wastes' the CD rooms. Arena rows are under "other".
# A room the table doesn't list never locks.
TABLE_BIOME = {'AlienForest': 'AlienForest', 'CrimsonDesert_TE': 'CrimsonDesert', 'Citadel': 'Citadel', 'Swamp': 'Swamp',
               'IceComplex': 'IceComplex', 'UnderwaterRuins': 'UnderwaterRuins'}
LOCKDOWN_ORDER = ['', 'drawn', 'arena', 'seen', 'every']
# From the runners' play (the user, 23 Dec 2026): every relay room in Overgrown Ruins locks down, though the code
# reading has the 13 AF_Mainpath_* ones draw a template.
SEEN_LOCKING = {('AlienForest', 'BP_RoomSpawnerRoomClearRelay')}


# The score that ranks a layout's route (the user asked for lockdowns in the ranking, 23 Dec 2026; the weights are the
# toolkit session's assumptions): metres walked, plus 60 m per teleport (5 to 10 s) and 250 m per expected lockdown
# (about 30 s at 8 m/s).
TELEPORT_M = 60
LOCKDOWN_M = 250
TEMPLATES_RX = re.compile(r'(\d+) of (\d+) templates carry one')


def load_lockdowns(path=Path(__file__).resolve().parent.parent / 'lockdown-rooms.tsv'):
    """(table biome, room lower) -> (kind, what the table says, chance of locking on a visit). kind is every, arena,
    seen, drawn or ''. The chance is 1 for every, arena and seen, k/n for a draw where k of n templates carry a
    carrier (rough: the game drops some templates before drawing, RE-137), else 0. A room's highest row counts."""
    out = {}
    for r in build.read_tsv(str(path)):
        locks = r['locks'].strip()
        if r['canBeLockedDown'].strip().lower() != 'true' or locks.startswith('no'):
            kind = ''
        elif locks.startswith('every first visit'):
            kind = 'every'
        elif locks.startswith('every arena start'):
            kind = 'arena'
        else:
            kind = 'seen' if (r['biome'], r['spawner']) in SEEN_LOCKING else 'drawn'
        k_of_n = TEMPLATES_RX.search(r.get('basis', ''))
        chance = 1.0 if kind in ('every', 'arena', 'seen') else int(k_of_n[1]) / int(k_of_n[2]) if kind == 'drawn' and k_of_n else 0.0
        text = f"{locks}: {r['basis'].strip()}" if kind == 'drawn' and r.get('basis', '').strip() else locks
        key = (r['biome'], r['room'].lower())
        rank = (LOCKDOWN_ORDER.index(kind), chance)
        if key not in out or rank > (LOCKDOWN_ORDER.index(out[key][0]), out[key][2]):
            out[key] = (kind, text, chance)
    return out


class Model:
    """The room maps' content and the room selectors, read once."""

    def __init__(self, meta_file, contents_file, selectors_file):
        self.meta = {m['name'].lower(): m for m in json.load(open(meta_file))}
        rules = [(re.compile(rx), kind) for rx, kind, _ in build.CONTENT_RULES]
        self.level_vec = defaultdict(Counter)    # level (lower) -> key -> count
        self.level_other = defaultdict(Counter)  # level (lower) -> class -> count
        self.room_levels = defaultdict(set)      # room (lower) -> levels (lower)
        self.lockdowns = load_lockdowns()
        for r in build.read_tsv(contents_file):
            cls, n = r['class'], int(r['count'])
            if LOCKDOWN_RX.match(cls):
                continue
            kind = next((k for rx, k in rules if rx.match(cls)), None)
            if not kind:
                continue
            lv = r['level'].lower()
            self.room_levels[r['room'].lower()].add(lv)
            if kind == 'enemy spawns':
                self.level_vec[lv]['enemies'] += n
            elif kind == 'hazards':
                self.level_vec[lv]['hazards'] += n
            elif kind in ('pickups', 'items'):
                name = short(cls)
                g = group_of(name)
                if g:
                    self.level_vec[lv][g] += n
                elif OTHER_RX.match(name):
                    self.level_other[lv][name] += n
        self.selectors = defaultdict(list)
        for r in build.read_tsv(selectors_file):
            named = r['selector'].removeprefix('BP_').removesuffix('_Selector')
            room = named if named.lower() in self.meta else (r['room_level'] or named)
            self.selectors[room.lower()].append({**r, 'mask': int(r['allowed_in_biomes'] or 0),
                                                 'required': r['required_flags'].split(), 'forbidden': r['forbidden_flags'].split()})
        self.models = {}

    def lockdown(self, room, generator):
        """(kind, what the table says, chance) for a room in a biome: every, arena, seen, drawn, or '' when it never locks."""
        return (self.lockdowns.get((TABLE_BIOME[generator], room.lower()))
                or self.lockdowns.get(('other', room.lower())) or ('', '', 0.0))

    def score(self, rec, on_route):
        """(teleports, expected lockdowns, score) of a layout's route, from its record and its route tally."""
        teleports = rec.get('teleports') or 0
        expected = on_route['lockdowns_expected']
        metres = rec['routeMetres']
        return teleports, round(expected, 2), None if metres is None else round(metres + TELEPORT_M * teleports + LOCKDOWN_M * expected)

    def type_of(self, name):
        return (self.meta.get(name.lower()) or {}).get('type', '')

    def non_room(self, name):
        return self.type_of(name) in build.NON_ROOM_TYPES

    def room(self, room, generator, folder):
        """(fixed content, fixed other things, the set's options) of a room in a story state of its biome."""
        key = (room.lower(), generator, folder)
        if key in self.models:
            return self.models[key]
        bit = BIOMES[generator][1]
        names = [f.lower() for f in build.GENERATOR_DATA[generator]['flags']]
        is_set = {n for n, d in zip(names, folder) if d == '1'}
        unset = {n for n, d in zip(names, folder) if d == '0'}
        entries = self.selectors.get(room.lower(), [])
        in_selector = {e['sublevel'].lower() for e in entries}
        base, other, options = Counter(), Counter(), []
        for lv in self.room_levels.get(room.lower(), ()):
            if lv not in in_selector:
                base.update(self.level_vec[lv])
                other.update(self.level_other[lv])
        chance = ''
        for e in entries:
            if e['required_instance_flags'] or e['forbidden_instance_flags']:
                continue  # Tower phase entries
            allowed = ((e['mask'] == 0 or e['mask'] & (1 << bit))
                       and not {f.lower() for f in e['required']} & unset
                       and not {f.lower() for f in e['forbidden']} & is_set)
            if not allowed:
                continue
            lv = e['sublevel'].lower()
            if e['type'] == 'SingleVariation':
                options.append(self.level_vec.get(lv, Counter()))
                chance = e['selection_chance'] or chance
            else:  # always loads, or loads with the others
                base.update(self.level_vec.get(lv, Counter()))
                other.update(self.level_other.get(lv, Counter()))
        if options and chance and float(chance) < 100:
            options.append(Counter())
        kind, _, chance = self.lockdown(room, generator)
        base['fights'] = 1 if kind in ('every', 'arena', 'seen') else 0
        base['fights_maybe'] = 1 if kind == 'drawn' else 0
        base['lockdowns_expected'] = chance
        self.models[key] = (base, other, options)
        return self.models[key]

    def room_counts(self, room, generator, folder):
        """What one room's map holds in a story state: fixed counts, enemy spawn points and hazards as (min, max)."""
        base, other, options = self.room(room, generator, folder)
        vals = [o['enemies'] for o in options] or [0]
        return {
            'fights': base['fights'],
            'lockdown': self.lockdown(room, generator),
            'enemies': (base['enemies'] + min(vals), base['enemies'] + max(vals)),
            'hazards': (1 if base['hazards'] or (options and all(o['hazards'] for o in options)) else 0,
                        1 if base['hazards'] or any(o['hazards'] for o in options) else 0),
            'pickups': {k: base[k] for k, _, _ in GROUPS if base[k]},
            'other': ', '.join(f'{k} x{n}' if n > 1 else k for k, n in sorted(other.items(), key=lambda kv: (-kv[1], kv[0]))),
        }

    def tally(self, rec, rooms):
        """Counts over a set of room indices of one layout, and its other things as text."""
        names = rec['rooms']
        c, lo, hi, other = Counter(), Counter(), Counter(), Counter()
        for i in rooms:
            base, oth, options = self.room(names[i], rec['generator'], rec['folder'])
            c.update(base)
            other.update(oth)
            vals = [o['enemies'] for o in options] or [0]
            lo['enemies'] += min(vals)
            hi['enemies'] += max(vals)
            # a room with hazards: in its fixed content, or in every (min) or any (max) variant it may roll
            lo['hazard_rooms'] += 1 if base['hazards'] or (options and all(o['hazards'] for o in options)) else 0
            hi['hazard_rooms'] += 1 if base['hazards'] or any(o['hazards'] for o in options) else 0
            t = self.type_of(names[i])
            if re.search('reward', t, re.I) or re.search('_Reward', names[i], re.I):
                c['reward_rooms'] += 1
            if t == 'Shop' or re.search('Shop', names[i], re.I):
                c['shops'] += 1
        inside = set(rooms)
        for room, ltype, actor, *_ in rec['locators']:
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

    def locator_group(self, ltype, actor):
        """The viewer's group of one layout locator: a pickup group, 'elites', a door kind, 'other', or None (open
        doorways, blocked walls). Used by the viewer only; the sheet's counts don't use it."""
        if re.search('elite', ltype, re.I):
            return 'elites'
        name = short(actor)
        for key, rx in DOOR_KINDS:
            if re.search(rx, name):
                return key
        if name == 'RabbitHoleEntrance':
            return 'other'
        return group_of(name) or ('other' if OTHER_RX.match(name) else None)
