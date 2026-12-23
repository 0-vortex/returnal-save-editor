#!/usr/bin/env python3
"""Who uses an imported symbol. Read-only; nothing is run or written.

    python3 -I iatrefs.py DLL TEXT [TEXT...]

For a Win64 PE file, prints the import-table slot of every import whose name contains one of
the TEXTs, then every place in the executable sections whose trailing rel32 points at such a
slot (a RIP-relative load of the slot, as in "movq 0x...(%rip), %rcx"). Disassemble around a hit
with fn.sh to see whether it adds a listener, removes one or calls through the slot.

A symbol the DLL itself exports is not reached through the import table; for that, take its
address from "pe.py DLL export NAME" and search a full listing with xref.py.
"""
import array
import struct
import sys


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    path, needles = sys.argv[1], sys.argv[2:]
    d = open(path, 'rb').read()
    pe = struct.unpack_from('<I', d, 0x3C)[0]
    if d[pe:pe + 4] != b'PE\0\0':
        raise SystemExit('not a PE file')
    nsec = struct.unpack_from('<H', d, pe + 6)[0]
    optsz = struct.unpack_from('<H', d, pe + 20)[0]
    opt = pe + 24
    base = struct.unpack_from('<Q', d, opt + 24)[0]
    imp_rva = struct.unpack_from('<I', d, opt + 112 + 8)[0]
    secs = []
    for i in range(nsec):
        o = opt + optsz + 40 * i
        vsize, va, rsize, raw = struct.unpack_from('<IIII', d, o + 8)
        secs.append((va, vsize, raw, rsize, struct.unpack_from('<I', d, o + 36)[0]))

    def off(rva):
        for va, vs, raw, rs, _ in secs:
            if va <= rva < va + max(vs, rs):
                return raw + rva - va
        raise ValueError(hex(rva))

    slots = {}
    o = off(imp_rva)
    while True:
        ilt, _, _, name_rva, iat = struct.unpack_from('<IIIII', d, o)
        if not name_rva:
            break
        dll = d[off(name_rva):d.index(b'\0', off(name_rva))].decode()
        t = off(ilt or iat)
        k = 0
        while True:
            v = struct.unpack_from('<Q', d, t + 8 * k)[0]
            if not v:
                break
            if not v >> 63:  # imported by name, not by ordinal
                n = off(v & 0x7fffffff) + 2
                name = d[n:d.index(b'\0', n)].decode()
                if any(x in name for x in needles):
                    slots[base + iat + 8 * k] = dll + '!' + name
            k += 1
        o += 20
    for va, name in sorted(slots.items()):
        print(f'slot {va:x}  {name}')
    hits = []
    for va, vs, raw, rs, chars in secs:
        if not chars & 0x20000000:  # executable sections only
            continue
        code = d[raw:raw + min(vs, rs)]
        for al in range(4):
            n = (len(code) - al) // 4
            a = array.array('i')
            a.frombytes(code[al:al + 4 * n])
            end = base + va + al + 4  # address after the first rel32 of this alignment
            for i, v in enumerate(a):
                if end + 4 * i + v in slots:
                    hits.append((end + 4 * i - 4, slots[end + 4 * i + v]))
    for at, name in sorted(hits):
        print(f'  rel32 at {at:x} -> {name.split("!")[1]}')


main()
