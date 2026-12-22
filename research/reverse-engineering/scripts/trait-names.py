#!/usr/bin/env python3
"""Builds weapon-traits-names.md: the in-game English name and description of every weapon,
trait and alt-fire the trait roll can give. Read-only on its inputs.

    python3 -I trait-names.py JSON_DIR LOCRES_DIR > weapon-traits-names.md

JSON_DIR holds the asset reader's --json output (one file per package, named after it) for
EGunTraitType, GunTraitSpawnDataTable, AltFireDataTable, BP_PlayerWeaponWithTraits, each
BP_Player_<Weapon>_WithTraits and each BP_ColWpn_<Weapon>_WithTraits. LOCRES_DIR is the unpacked
Returnal/Content/Localization/Game folder (en/Game.locres is the text used; en-US and en-GB are
compared with it).

A trait's texts are an FText in the weapon's own WeaponTraitsData map: a namespace and key, plus
the developers' source string. The game shows the localisation entry for that namespace and key.
A weapon class stores only its differences from the parent class (keys removed, entries added or
changed), so the map is rebuilt as parent minus removed plus entries.
"""
import json
import os
import struct
import sys

MAGIC = bytes.fromhex('0e147475674a03fc4a15909dc3377f1b')


def locres(path):
    """{(namespace, key): text} of a UE4 .locres file, versions 0 to 3."""
    d = open(path, 'rb').read()
    pos = 0

    def fstr():
        nonlocal pos
        n = struct.unpack_from('<i', d, pos)[0]
        pos += 4
        if n == 0:
            return ''
        if n > 0:
            s = d[pos:pos + n - 1].decode('latin-1')
            pos += n
        else:
            s = d[pos:pos + (-n - 1) * 2].decode('utf-16-le')
            pos += -n * 2
        return s

    version = 0
    if d[:16] == MAGIC:
        version = d[16]
        pos = 17
    strings = []
    if version >= 1:
        offset = struct.unpack_from('<q', d, pos)[0]
        pos += 8
        if version >= 2:
            pos += 4
        keep = pos
        pos = offset
        count = struct.unpack_from('<i', d, pos)[0]
        pos += 4
        for _ in range(count):
            strings.append(fstr())
            if version >= 2:
                pos += 4
        pos = keep
    out = {}
    namespaces = struct.unpack_from('<i', d, pos)[0]
    pos += 4
    for _ in range(namespaces):
        if version >= 2:
            pos += 4
        ns = fstr()
        keys = struct.unpack_from('<i', d, pos)[0]
        pos += 4
        for _ in range(keys):
            if version >= 2:
                pos += 4
            key = fstr()
            pos += 4
            if version >= 1:
                out[(ns, key)] = strings[struct.unpack_from('<i', d, pos)[0]]
                pos += 4
            else:
                out[(ns, key)] = fstr()
    return out


def load(folder, name):
    return json.load(open(os.path.join(folder, name + '.json')))


def props(struct_value):
    """{short name: value} of a decoded struct; a Blueprint struct's names carry _<n>_<GUID>."""
    out = {}
    for p in struct_value.get('props', []):
        out[p['name'].split('_')[0]] = p['value']
    return out


def cdo_props(package):
    for e in package['data']:
        if e.get('isCDO'):
            return {p['name']: p['value'] for p in e.get('properties', [])}
    return {}


def trait_map(value):
    """(removed keys, {enumerator: struct}) of a decoded WeaponTraitsData value."""
    if isinstance(value, dict):
        return value.get('removed', []), {e['key']: e['value'] for e in value.get('entries', [])}
    return [], {e['key']: e['value'] for e in (value or [])}


def cell(text):
    return text.replace('\n\n', ' ').replace('\n', ' ').replace('|', '\\|')


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    folder, loc_dir = sys.argv[1], sys.argv[2]
    en = locres(os.path.join(loc_dir, 'en', 'Game.locres'))
    others = {}
    for lang in ('en-US', 'en-GB'):
        path = os.path.join(loc_dir, lang, 'Game.locres')
        if os.path.exists(path):
            others[lang] = locres(path)

    used = []

    def text(ftext):
        """(in-game text, source text, localised?) of a decoded FText."""
        if not isinstance(ftext, dict):
            return '', '', False
        source = ftext.get('text', '')
        key = (ftext.get('namespace', ''), ftext.get('key', ''))
        if key in en:
            used.append(key)
            return en[key], source, True
        return source, source, False

    enum_pkg = load(folder, 'EGunTraitType')
    enum_export = next(e for e in enum_pkg['data'] if e.get('enum'))
    value_of = {name: value for name, value in enum_export['enum']['names']}
    display = {}
    for p in enum_export['properties']:
        if p['name'] == 'DisplayNameMap':
            for entry in p['value']:
                display['EGunTraitType::' + entry['key']] = entry['value']['text']

    table = next(e for e in load(folder, 'GunTraitSpawnDataTable')['data'] if e.get('dataTable'))['dataTable']['rows']
    alt_rows = next(e for e in load(folder, 'AltFireDataTable')['data'] if e.get('dataTable'))['dataTable']['rows']

    pickups = {}
    for name in sorted(os.listdir(folder)):
        if name.startswith('BP_ColWpn_') and name.endswith('.json'):
            c = cdo_props(json.load(open(os.path.join(folder, name))))
            weapon_class = str(c.get('WeaponClass', '')).split('.')[-1]
            if weapon_class and name.count('_WithTraits') and not name.endswith(('_Improved.json', '_Shop.json')):
                pickups[weapon_class] = c

    _, base = trait_map(cdo_props(load(folder, 'BP_PlayerWeaponWithTraits')).get('WeaponTraitsData'))

    print('# Weapon traits: the names and texts the game shows\n')
    print('Generated by `scripts/trait-names.py` from the decoded weapon Blueprints, the two trait tables and')
    print('`Localization/Game/en/Game.locres` (Steam build of 25 Apr 2023). It is the same data as')
    print('[`weapon-traits.md`](weapon-traits.md), with the English text in place of the developers\' enum names.\n')
    print('- **Type** is the `EGunTraitType` value: the `Type` byte of a saved trait and the value a mod passes.')
    print('- **Enum name** is the developers\' name for that value. It is not shown in game and often does not match.')
    print('- **In game** and **Description** are the English localisation of the texts in that weapon\'s own')
    print('  `WeaponTraitsData`. The same type can have a different name on another weapon.')
    print('- A trait has one name and one description: the localisation holds exactly those two entries per trait,')
    print('  nothing per level.')
    print('- How the roll uses the tiers is in [`README.md`](README.md), RE-064: tier 1 always, tiers 2, 3 and 4 from')
    print('  weapon level 5, 15 and 25; one trait per tier, each entry equally likely among those the profile has unlocked.\n')

    missing = []
    for row in table:
        weapon_class = row['name']
        package = load(folder, weapon_class[:-2])
        removed, own = trait_map(cdo_props(package).get('WeaponTraitsData'))
        traits = {k: v for k, v in base.items() if k not in removed}
        traits.update(own)
        pickup = pickups.get(weapon_class, {})
        name, name_source, _ = text(pickup.get('DisplayName'))
        description, _, _ = text(pickup.get('DescriptionText'))
        print(f'## {name}\n')
        print(f'Class `{weapon_class}`; developers\' name "{name_source}". {cell(description)}\n')
        print('| Tier | Type | Enum name | In game | Description |\n|---|---:|---|---|---|')
        pools = {p['name'].split('_')[0]: p['value']['items'] for p in row['props']}
        for tier in ('Tier1', 'Tier2', 'Tier3', 'Tier4'):
            for item in pools.get(tier, []):
                enumerator = props(item)['Type']
                data = traits.get(enumerator)
                if data is None:
                    missing.append((weapon_class, enumerator))
                    print(f'| {tier[-1]} | {value_of[enumerator]} | {display.get(enumerator, "?")} | (no data on this weapon) | |')
                    continue
                d = props(data)
                shown, _, localised = text(d.get('DisplayName'))
                blurb, _, _ = text(d.get('DisplayDescription'))
                note = '' if localised else ' (not localised)'
                print(f'| {tier[-1]} | {value_of[enumerator]} | {display.get(enumerator, "?")} | {cell(shown)}{note} | {cell(blurb)} |')
        print()

    in_pools = set()
    for row in table:
        for p in row['props']:
            if p['name'].startswith('AltFire_'):
                in_pools.update(props(item)['Type'] for item in p['value']['items'])
    print('## Alt-fires\n')
    print('Every weapon row has the same eleven alt-fires. A weapon gets one. "Needs" is the biome whose first')
    print('visit adds the alt-fire to the pool (RE-066).\n')
    print('| Type | Enum name | In game | Description | Needs | In the pools |\n|---:|---|---|---|---|---|')
    for row in alt_rows:
        d = props(row)
        enumerator = d['TraitType']
        shown, _, localised = text(d.get('DisplayName'))
        blurb, _, _ = text(d.get('DisplayDescription'))
        note = '' if localised else ' (not localised)'
        biome = str(d.get('LockedUntilBiome', '')).split('::')[-1]
        needs = ''
        if biome not in ('NoBiome', ''):
            shown_biome = en.get(('Menu', 'Biome.' + biome))
            needs = f'{shown_biome.title()} ({biome})' if shown_biome else biome
        if display.get(enumerator) == 'AltFire_BreakShot':
            needs += ' and the melee ability'
        print(f'| {value_of[enumerator]} | {display.get(enumerator, "?")} | {cell(shown)}{note} | {cell(blurb)} | {needs} | {"yes" if enumerator in in_pools else "no"} |')
    print()

    print('## Notes\n')
    differs = []
    for lang, table_ in others.items():
        n = sum(1 for k in set(used) if k in table_ and table_[k] != en[k])
        differs.append(f'`{lang}` changes {n} of the {len(set(used))} texts used here')
    print(f'- Other English files: {"; ".join(differs)}.')
    if missing:
        for weapon_class, enumerator in missing:
            print(f'- `{weapon_class}` has no trait data for {display.get(enumerator)} ({value_of[enumerator]}): `GiveTrait` drops it.')
    else:
        print('- Every tier entry of every weapon has trait data on that weapon.')
    print('- "(not localised)" marks a text with no localisation entry: the game would show the developers\' string.')


if __name__ == '__main__':
    main()
