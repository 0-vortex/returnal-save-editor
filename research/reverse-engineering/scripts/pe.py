#!/usr/bin/env python3
"""Read-only lookups in a Win64 PE file (the game's DLLs). Nothing is run or written.

    python3 -I pe.py DLL str VA        UTF-16 string at VA (falls back to ASCII)
    python3 -I pe.py DLL ascii VA      ASCII string at VA
    python3 -I pe.py DLL u32 VA [N]    N little-endian u32 at VA (default 1)
    python3 -I pe.py DLL u64 VA [N]    N little-endian u64 at VA (default 1)
    python3 -I pe.py DLL f32 VA        float at VA
    python3 -I pe.py DLL hex VA [N]    N bytes at VA (default 64)
    python3 -I pe.py DLL iat VA        which import an import-table slot holds (DLL!name)
    python3 -I pe.py DLL export NAME   address of an exported symbol (substring match)
    python3 -I pe.py DLL find-str TEXT addresses of a UTF-16 and an ASCII string
    python3 -I pe.py DLL prop NAME     reflected properties named NAME (UE 4.25 FPropertyParams):
                                       type, byte offset in the owner, array dim, and the names of
                                       the other properties in the same generated list (the owner)
    python3 -I pe.py DLL prop-at OFFSET every reflected property stored at byte OFFSET (hex) of its owner,
                                       with the owner's property list
    python3 -I pe.py DLL native NAME   exec thunks registered for a UFunction named NAME (the
                                       StaticRegisterNatives name/pointer pairs), for classes
                                       whose methods the DLL doesn't export
    objdump ... | python3 -I pe.py DLL annotate
                                       adds to each "# 0x..." operand what is there: an import
                                       (DLL!name), or a UTF-16 / ASCII string

VA is hex, with or without 0x, as objdump prints it (image base included).
"""
import re
import struct
import sys


class PE:
    def __init__(self, path):
        self.data = open(path, 'rb').read()
        d = self.data
        pe = struct.unpack_from('<I', d, 0x3C)[0]
        if d[pe:pe + 4] != b'PE\0\0':
            raise SystemExit('not a PE file')
        nsec = struct.unpack_from('<H', d, pe + 6)[0]
        optsz = struct.unpack_from('<H', d, pe + 20)[0]
        opt = pe + 24
        if struct.unpack_from('<H', d, opt)[0] != 0x20B:
            raise SystemExit('not PE32+')
        self.base = struct.unpack_from('<Q', d, opt + 24)[0]
        self.dirs = [struct.unpack_from('<II', d, opt + 112 + 8 * i) for i in range(16)]
        self.secs = []
        for i in range(nsec):
            o = opt + optsz + i * 40
            name = d[o:o + 8].rstrip(b'\0').decode('latin1')
            vsz, va, rsz, rptr = struct.unpack_from('<IIII', d, o + 8)
            self.secs.append((name, va, vsz, rptr, rsz))

    def off(self, va):
        rva = va - self.base
        for _, sva, vsz, rptr, rsz in self.secs:
            if sva <= rva < sva + max(vsz, rsz):
                d = rva - sva
                return rptr + d if d < rsz else None
        return None

    def va_of_off(self, off):
        for _, sva, _, rptr, rsz in self.secs:
            if rptr <= off < rptr + rsz:
                return self.base + sva + off - rptr
        return None

    def cstr(self, off):
        return self.data[off:self.data.index(b'\0', off)].decode('latin1')

    def wstr(self, off):
        out = []
        while off + 1 < len(self.data):
            ch = struct.unpack_from('<H', self.data, off)[0]
            if ch == 0:
                break
            out.append(chr(ch))
            off += 2
        return ''.join(out)

    def imports(self):
        rva, _ = self.dirs[1]
        dd = self.off(self.base + rva)
        while dd is not None:
            oft, _, _, name, ft = struct.unpack_from('<IIIII', self.data, dd)
            if name == 0:
                break
            dll = self.cstr(self.off(self.base + name))
            t = self.off(self.base + (oft or ft))
            i = 0
            while True:
                e = struct.unpack_from('<Q', self.data, t + 8 * i)[0]
                if e == 0:
                    break
                slot = self.base + ft + 8 * i
                if e >> 63:
                    yield slot, dll, f'#{e & 0xFFFF}'
                else:
                    yield slot, dll, self.cstr(self.off(self.base + (e & 0x7FFFFFFF)) + 2)
                i += 1
            dd += 20

    def exports(self):
        rva, _ = self.dirs[0]
        o = self.off(self.base + rva)
        _, nnames, afun, anames, aords = struct.unpack_from('<IIIII', self.data, o + 20)
        fo, no, oo = self.off(self.base + afun), self.off(self.base + anames), self.off(self.base + aords)
        for i in range(nnames):
            name = self.cstr(self.off(self.base + struct.unpack_from('<I', self.data, no + 4 * i)[0]))
            ordi = struct.unpack_from('<H', self.data, oo + 2 * i)[0]
            yield name, self.base + struct.unpack_from('<I', self.data, fo + 4 * ordi)[0]


GEN_TYPES = [
    'Byte', 'Int8', 'Int16', 'Int', 'Int64', 'UInt16', 'UInt32', 'UInt64', 'UnsizedInt', 'UnsizedUInt', 'Float',
    'Double', 'Bool', 'SoftClass', 'WeakObject', 'LazyObject', 'SoftObject', 'Class', 'Object', 'Interface', 'Name',
    'Str', 'Array', 'Map', 'Set', 'Struct', 'Delegate', 'InlineMulticastDelegate', 'SparseMulticastDelegate', 'Text',
    'Enum', 'FieldPath',
]
IDENT = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')


def props(pe, name):
    """FPropertyParamsBase: NameUTF8 @0, RepNotify @8, PropertyFlags @16 (u64), gen flags @24 (u8, low 5 bits
    the type), ObjectFlags @28, ArrayDim @32, Offset @36 (all but bools; see UObjectGlobals.h in UE 4.25)."""
    d = pe.data
    name_vas = [pe.va_of_off(i) for i in find_all(d, name.encode() + b'\0') if i == 0 or d[i - 1] == 0]
    data_secs = [s for s in pe.secs if s[0] in ('.rdata', '.data')]

    def param_name(va):
        o = pe.off(va)
        if o is None or o + 40 > len(d):
            return None
        np = struct.unpack_from('<Q', d, o)[0]
        no = pe.off(np) if np else None
        if no is None:
            return None
        try:
            s = pe.cstr(no)
        except ValueError:
            return None
        return s if IDENT.match(s) else None

    for nva in name_vas:
        needle = struct.pack('<Q', nva)
        for _, _, _, rptr, rsz in data_secs:
            i = d.find(needle, rptr, rptr + rsz)
            while i >= 0:
                if (i - rptr) % 8 == 0:
                    pva = pe.va_of_off(i)
                    t = d[i + 24] & 0x1F
                    dim, offset = struct.unpack_from('<ii', d, i + 32)
                    flags = struct.unpack_from('<Q', d, i + 16)[0]
                    kind = GEN_TYPES[t] if t < len(GEN_TYPES) else f'?{t}'
                    # the owner's generated list: an array of pointers to params; find the slot, walk it
                    slot = d.find(struct.pack('<Q', pva))
                    sib = []
                    while slot >= 0:
                        if slot % 8 == 0 and pe.va_of_off(slot) is not None:
                            k = slot
                            while param_name(struct.unpack_from('<Q', d, k - 8)[0]):
                                k -= 8
                            while len(sib) < 400:
                                n = param_name(struct.unpack_from('<Q', d, k)[0])
                                if not n:
                                    break
                                sib.append(n)
                                k += 8
                            break
                        slot = d.find(struct.pack('<Q', pva), slot + 1)
                    off_txt = 'n/a (bool)' if kind == 'Bool' else f'0x{offset:x}'
                    print(f'{pva:x} {name}: {kind} offset {off_txt} dim {dim} flags 0x{flags:x}')
                    if sib:
                        print(f'    list ({len(sib)}): {", ".join(sib)}')
                i = d.find(needle, i + 1, rptr + rsz)


def props_at(pe, offset):
    """Every reflected property stored at byte OFFSET of its owner, with the owner's property list.
    Scans the data sections for FPropertyParams entries (see props) whose Offset field matches."""
    d = pe.data

    def name_at(i):
        np = struct.unpack_from('<Q', d, i)[0]
        no = pe.off(np) if np else None
        if no is None:
            return None
        try:
            s = pe.cstr(no)
        except ValueError:
            return None
        return s if IDENT.match(s) and len(s) > 1 else None

    def param_name(va):
        o = pe.off(va)
        if o is None or o + 40 > len(d):
            return None
        return name_at(o)

    want = struct.pack('<ii', 1, offset)  # ArrayDim 1, Offset
    for sec in pe.secs:
        if sec[0] not in ('.rdata', '.data'):
            continue
        rptr, rsz = sec[3], sec[4]
        i = d.find(want, rptr, rptr + rsz)
        while i >= 0:
            base = i - 32
            if base >= rptr and (base - rptr) % 8 == 0:
                name = name_at(base)
                t = d[base + 24] & 0x1F
                if name and t < len(GEN_TYPES) and GEN_TYPES[t] != 'Bool':
                    pva = pe.va_of_off(base)
                    sib = []
                    slot = d.find(struct.pack('<Q', pva))
                    while slot >= 0:
                        if slot % 8 == 0 and pe.va_of_off(slot) is not None:
                            k = slot
                            while param_name(struct.unpack_from('<Q', d, k - 8)[0]):
                                k -= 8
                            while len(sib) < 400:
                                n = param_name(struct.unpack_from('<Q', d, k)[0])
                                if not n:
                                    break
                                sib.append(n)
                                k += 8
                            break
                        slot = d.find(struct.pack('<Q', pva), slot + 1)
                    if sib:
                        print(f'{pva:x} {name}: {GEN_TYPES[t]} offset 0x{offset:x}')
                        print(f'    list ({len(sib)}): {", ".join(sib)}')
            i = d.find(want, i + 1, rptr + rsz)


def find_all(data, needle):
    i = data.find(needle)
    while i >= 0:
        yield i
        i = data.find(needle, i + 1)


def annotate(pe):
    iat = {slot: f'{dll}!{name}' for slot, dll, name in pe.imports()}
    for line in sys.stdin:
        line = line.rstrip('\n')
        m = re.search(r'# 0x([0-9a-f]+)', line)
        if m:
            va = int(m.group(1), 16)
            note = iat.get(va)
            if note is None:
                off = pe.off(va)
                if off is not None:
                    w = pe.wstr(off)
                    if len(w) >= 2 and all(32 <= ord(c) < 127 for c in w):
                        note = f'u"{w[:80]}"'
                    else:
                        try:
                            a = pe.cstr(off)
                        except ValueError:
                            a = ''
                        if len(a) >= 3 and all(32 <= ord(c) < 127 for c in a):
                            note = f'"{a[:80]}"'
            if note:
                line = f'{line}  ; {note}'
        print(line)


def main():
    if len(sys.argv) == 3 and sys.argv[2] == 'annotate':
        annotate(PE(sys.argv[1]))
        return
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    pe, cmd, arg = PE(sys.argv[1]), sys.argv[2], sys.argv[3]
    n = int(sys.argv[4]) if len(sys.argv) > 4 else None
    if cmd == 'prop-at':
        props_at(pe, int(sys.argv[3], 16))
        return
    if cmd == 'prop':
        props(pe, arg)
        return
    if cmd == 'native':
        # FNameNativePtrPair {const char* NameUTF8; FNativeFuncPtr Pointer;} in a class's
        # StaticRegisterNatives table: the exec thunk Blueprints and the console call.
        d = pe.data
        for i in find_all(d, arg.encode() + b'\0'):
            if i and d[i - 1] != 0:
                continue
            needle = struct.pack('<Q', pe.va_of_off(i))
            j = d.find(needle)
            while j >= 0:
                if j % 8 == 0:
                    fn = struct.unpack_from('<Q', d, j + 8)[0]
                    sec = next((s[0] for s in pe.secs if s[1] <= fn - pe.base < s[1] + s[2]), None)
                    if sec == '.text':
                        print(f'{fn:x} exec{arg} (pair at {pe.va_of_off(j):x})')
                j = d.find(needle, j + 1)
        return
    if cmd in ('export', 'find-str'):
        if cmd == 'export':
            for name, va in pe.exports():
                if arg in name:
                    print(f'{va:x} {name}')
        else:
            for enc in ('utf-16-le', 'latin1'):
                needle = arg.encode(enc) + (b'\0\0' if enc == 'utf-16-le' else b'\0')
                i = pe.data.find(needle)
                while i >= 0:
                    print(f'{pe.va_of_off(i):x} {enc}')
                    i = pe.data.find(needle, i + 1)
        return
    va = int(arg, 16)
    if cmd == 'iat':
        for slot, dll, name in pe.imports():
            if slot == va:
                print(f'{dll}!{name}')
                return
        print('not an import slot')
        return
    off = pe.off(va)
    if off is None:
        raise SystemExit('address not in the file')
    if cmd == 'str':
        s = pe.wstr(off)
        print(s if len(s) > 1 and all(32 <= ord(c) < 0x3000 for c in s) else pe.cstr(off))
    elif cmd == 'ascii':
        print(pe.cstr(off))
    elif cmd == 'u32':
        print(' '.join(str(x) for x in struct.unpack_from(f'<{n or 1}I', pe.data, off)))
    elif cmd == 'u64':
        print(' '.join(f'{x:x}' for x in struct.unpack_from(f'<{n or 1}Q', pe.data, off)))
    elif cmd == 'f32':
        print(struct.unpack_from('<f', pe.data, off)[0])
    elif cmd == 'hex':
        print(pe.data[off:off + (n or 64)].hex(' '))
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
