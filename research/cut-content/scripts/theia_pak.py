"""Build the Theia patch pak: the Nightmare layout with the Theia arena as its only room, plus the
Theia room's metadata with a RoomName the game's start-room search accepts.

    python3 -I theia_pak.py LAYOUT META_UASSET META_UEXP OUTDIR

LAYOUT is the patched 2273789153-1.biolayout (room path META_NM_Start -> META_NM_Theia_00, made by
the asset session's theia_layout.py). META_UASSET/META_UEXP are META_NM_Theia_00 as unpacked from
pakchunk1_s6. Reads those files only; writes OUTDIR/META_NM_Theia_00.uexp and
OUTDIR/zz_ReturnalTheiaLayout_P.pak.

Why the rename (Returnal-Returnal-Win64-Shipping.dll, disassembly):
  ULevelGenCache::LoadLevelGen_Internal picks the start room as the first room whose
  ULevelGenRoomInfo::RoomName contains "Start" (FString::Find, ignore case), unless a start room name
  is already set. It then calls ULevelGenMap::RebaseStartRoom(Name, Location, Rotation), which
  looks the room up by RoomName (case-insensitive compare) and moves the map so that room sits at
  the biome's start transform. EnterBiome_Async passes bTeleportPlayerToStartRoom = true.
  META_NM_Start's RoomName is "NM_Start"; META_NM_Theia_00's is "NM_Theia_00", so no start room
  is found, the map is not moved and the player is not teleported. "Theia_Start" has the same
  length, so the package's sizes and offsets stay valid. StreamInfo (the level to stream) is
  untouched.
"""

import hashlib
import os
import struct
import sys

LAYOUT_PATH = 'Returnal/Content/LevelGen/Default__BP_AngenLevelGen_Nightmare_C/2273789153-1.biolayout'
META_DIR = 'Returnal/Content/Maps/Metadata/'
ROOMNAME_AT = 444            # value of the RoomName StrProperty in META_NM_Theia_00.uexp
ROOMNAME_TAG = (33, 0, 40, 0, 16, 0)   # name #33 RoomName, type #40 StrProperty, size 16, index 0
OLD, NEW = b'NM_Theia_00\0', b'Theia_Start\0'


def fstring(s: str) -> bytes:
    b = s.encode('ascii') + b'\0'
    return struct.pack('<i', len(b)) + b


def record(offset: int, data: bytes) -> bytes:
    # offset, size, uncompressed size, method 0 (stored), sha1, flags (not encrypted), block size
    return (struct.pack('<qqqI', offset, len(data), len(data), 0) + hashlib.sha1(data).digest()
            + struct.pack('<BI', 0, 0))


def patch_roomname(uexp: bytes) -> bytes:
    tag = ROOMNAME_AT - 4 - 25
    fields = struct.unpack_from('<iiiiii', uexp, tag)
    assert fields == ROOMNAME_TAG and uexp[tag + 24] == 0, ('unexpected RoomName tag', fields)
    assert struct.unpack_from('<i', uexp, ROOMNAME_AT - 4)[0] == len(OLD)
    assert uexp[ROOMNAME_AT:ROOMNAME_AT + len(OLD)] == OLD, 'RoomName is not NM_Theia_00'
    assert len(NEW) == len(OLD)
    return uexp[:ROOMNAME_AT] + NEW + uexp[ROOMNAME_AT + len(OLD):]


def build_pak(entries: list[tuple[str, bytes]]) -> bytes:
    body = b''
    index_records = b''
    for path, data in entries:
        offset = len(body)
        body += record(0, data) + data          # inline copy carries offset 0, like the game's paks
        index_records += fstring(path) + record(offset, data)
    index = fstring('../../../') + struct.pack('<i', len(entries)) + index_records
    footer = (bytes(16) + b'\0' + struct.pack('<Ii', 0x5A6F12E1, 9)
              + struct.pack('<qq', len(body), len(index)) + hashlib.sha1(index).digest() + b'\0'
              + b''.join(n.encode().ljust(32, b'\0') for n in ['Zlib', '', '', '', '']))
    return body + index + footer


def main() -> None:
    layout_file, uasset_file, uexp_file, out = sys.argv[1:5]
    layout = open(layout_file, 'rb').read()
    uasset = open(uasset_file, 'rb').read()
    uexp = patch_roomname(open(uexp_file, 'rb').read())
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, 'META_NM_Theia_00.uexp'), 'wb').write(uexp)
    pak = build_pak([
        (LAYOUT_PATH, layout),
        (META_DIR + 'META_NM_Theia_00.uasset', uasset),
        (META_DIR + 'META_NM_Theia_00.uexp', uexp),
    ])
    pak_file = os.path.join(out, 'zz_ReturnalTheiaLayout_P.pak')
    open(pak_file, 'wb').write(pak)
    print(f'RoomName NM_Theia_00 -> Theia_Start at {ROOMNAME_AT}; wrote {pak_file} ({len(pak)} bytes, 3 entries)')


if __name__ == '__main__':
    main()
