"""Which reflected functions of a class still have code. Read-only; nothing is run or written.

    python3 -I alive.py DLL ATLAS.json CLASS [CLASS...]

DLL is the game module, ATLAS.json the map written by atlas.py, CLASS a reflected class name without
its prefix (TouristCheatManager). For every reflected function of the class it reads the first bytes
of the native code the map found for it:

    body     real instructions (the size is the map's)
    EMPTY    the first instruction is a return
    RET0     returns false or zero at once; RET1 returns true at once
    JMP      a single jump to other code
    no-impl  the map found no code behind the exec thunk: a Blueprint event, or a function compiled
             to nothing, whose thunk reads the arguments and calls the module's shared empty function

The functions without code are then listed by thunk, since empty ones share thunks. Read a thunk with
`atlas.py skel ATLAS.json --full 0xTHUNK` to see what it ends in before calling a function empty.
"""
import collections
import json
import struct
import sys


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    dll, atlas_path, classes = sys.argv[1], sys.argv[2], sys.argv[3:]
    atlas = json.load(open(atlas_path))
    data = open(dll, 'rb').read()
    pe = struct.unpack_from('<I', data, 0x3c)[0]
    count = struct.unpack_from('<H', data, pe + 6)[0]
    optional = struct.unpack_from('<H', data, pe + 20)[0]
    base = struct.unpack_from('<Q', data, pe + 24 + 24)[0]
    sections = []
    for i in range(count):
        at = pe + 24 + optional + 40 * i
        virtual_size, virtual_address, raw_size, raw_offset = struct.unpack_from('<IIII', data, at + 8)
        sections.append((virtual_address, virtual_size, raw_offset, raw_size))

    def kind(address):
        relative = address - base
        for virtual_address, virtual_size, raw_offset, raw_size in sections:
            if virtual_address <= relative < virtual_address + max(virtual_size, raw_size):
                first = data[raw_offset + relative - virtual_address:][:8]
                if first[0] == 0xc3 or first[:3] == b'\xc2\x00\x00':
                    return 'EMPTY'
                if first[:3] in (b'\x33\xc0\xc3', b'\x32\xc0\xc3'):
                    return 'RET0'
                if first[:3] == b'\xb0\x01\xc3':
                    return 'RET1'
                if first[0] == 0xe9 or first[:2] == b'\xff\x25' or first[:3] == b'\x48\xff\x25':
                    return 'JMP'
                return 'body'
        return 'outside'

    for name in classes:
        cls = atlas['classes'].get(name)
        if cls is None:
            print(f'no class {name}')
            continue
        rows = collections.defaultdict(list)
        thunks = collections.defaultdict(list)
        for function in cls['funcs']:
            implementation = function.get('impl')
            if not implementation:
                rows['no-impl'].append(function['name'])
                thunks[function.get('thunk')].append(function['name'])
                continue
            size = atlas['funcs'].get(f'{implementation:x}', {}).get('size', 0)
            found = kind(implementation)
            rows[found].append(f"{function['name']}({size})" if found == 'body' else function['name'])
        print(f"== {cls['cpp']}: {len(cls['funcs'])} functions, " + ', '.join(f'{len(v)} {k}' for k, v in sorted(rows.items())))
        for found in sorted(rows):
            print(f'  {found}: ' + ', '.join(sorted(rows[found])))
        for thunk, names in sorted(thunks.items(), key=lambda item: -len(item[1])):
            where = f'thunk {thunk:#x}' if thunk else 'no thunk (Blueprint event)'
            print(f'  {where}: ' + ', '.join(sorted(names)))


if __name__ == '__main__':
    main()
