#!/usr/bin/env python3
"""A map of a UE 4.25 game module, built from its bytes and a full objdump listing. Read-only.

  python3 -I atlas.py build DLL LISTING.asm OUT.json   build the map (about a minute)
  python3 -I atlas.py areas OUT.json                   reflected classes by area, with counts
  python3 -I atlas.py sheet OUT.json [--notes NOTES.tsv] [--names NAMES.tsv] CLASS...
                                                       a class sheet in markdown for each class
  python3 -I atlas.py fn OUT.json 0xADDR...            what one function calls and names
  python3 -I atlas.py skel OUT.json [--full|--brief] 0xADDR...
                                                       a function's listing without the bookkeeping: calls by
                                                       name, tests and jumps, field and string uses; --brief
                                                       keeps calls, tests against constants or fields, stores
                                                       to fields and strings only
  python3 -I atlas.py enum OUT.json NAME...            an enum's names and values
  python3 -I atlas.py find OUT.json TEXT               classes, structs, enums and functions named like TEXT

What the map holds, all of it read out of the file and nothing interpreted:
  - reflected classes (FClassParams): super class, config, properties with type and byte offset,
    functions with flags and parameters, each native function's exec thunk and the code it calls;
  - reflected structs (FStructParams) and enums (FEnumParams, with their values);
  - every function of the module (unwind table, exports, call targets): size, the functions it calls,
    the imports it calls and the strings it refers to, taken from the listing.
LISTING.asm is `objdump -d --no-show-raw-insn DLL`. NOTES.tsv holds what a person read: one line per
function, `0xADDR<TAB>status<TAB>text`; the sheet shows it next to the extracted facts. NAMES.tsv gives
names to functions the module does not name, `0xADDR<TAB>name`; they are shown with a leading ~.
"""
import bisect
import collections
import json
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pe import GEN_TYPES, PE  # noqa: E402

IDENT = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')
FUNC_FLAGS = [(0x200, 'Exec'), (0x400, 'Native'), (0x800, 'Event'), (0x40, 'Net'), (0x200000, 'NetServer'),
              (0x1000000, 'NetClient'), (0x4000, 'NetMulticast'), (0x2000, 'Static'),
              (0x4000000, 'BlueprintCallable'), (0x8000000, 'BlueprintEvent'), (0x10000000, 'BlueprintPure')]
NOISE = re.compile(r'FString@@|FMemory@@|FName@@|GetCurrentThreadId|GIsGameThread|GGameThreadId|FWeakObjectPtr@@|'
                   r'FText@@|__security|_CxxThrow|memcpy|memset|memmove|FOutputDevice|IsChildOf@UStruct|'
                   r'GetPrivateStaticClass|FScriptArray|FDelegateHandle|FGenericPlatformString|GUObjectArray')


def demangle(name):
    """A light reading of an MSVC name: Class::Method for methods, the bare name otherwise."""
    m = re.match(r'^\?\?0(\w+)@@', name)
    if m:
        return f'{m.group(1)}::{m.group(1)}'
    m = re.match(r'^\?\?1(\w+)@@', name)
    if m:
        return f'{m.group(1)}::~{m.group(1)}'
    m = re.match(r'^\?\?_7(\w+)@@6B', name)
    if m:
        return f'{m.group(1)}::vtable'
    m = re.match(r'^\?(\w+)@(\w+)@@', name)
    if m:
        return f'{m.group(2)}::{m.group(1)}'
    m = re.match(r'^\?(\w+)@@', name)
    return m.group(1) if m else name


class Module:
    def __init__(self, path):
        self.pe = pe = PE(path)
        self.d = d = pe.data
        self.base = pe.base
        self.sec = {s[0]: (pe.base + s[1], pe.base + s[1] + max(s[2], s[4])) for s in pe.secs}
        self.text = self.sec['.text']
        self.exports = collections.defaultdict(list)
        for name, va in pe.exports():
            self.exports[va].append(name)
        self.cpp_classes = {n.split('@')[1] for ns in self.exports.values() for n in ns if n.startswith('?GetPrivateStaticClass@')}
        self.iat = {slot: f'{dll.replace("Returnal-", "").replace("-Win64-Shipping.dll", "")}!{name}'
                    for slot, dll, name in pe.imports()}

    def q(self, o):
        return struct.unpack_from('<Q', self.d, o)[0]

    def i32(self, o):
        return struct.unpack_from('<i', self.d, o)[0]

    def u32(self, o):
        return struct.unpack_from('<I', self.d, o)[0]

    def in_text(self, va):
        return self.text[0] <= va < self.text[1]

    def in_data(self, va):
        return any(self.sec[n][0] <= va < self.sec[n][1] for n in ('.rdata', '.data') if n in self.sec)

    def cstr(self, va, ident=True):
        o = self.pe.off(va) if va else None
        if o is None:
            return None
        e = self.d.find(b'\0', o, o + 200)
        if e < 0:
            return None
        s = self.d[o:e].decode('latin1')
        return s if (not ident or IDENT.match(s)) else None

    def text_at(self, va):
        """A printable UTF-16 or ASCII string at va, or None."""
        o = self.pe.off(va)
        if o is None:
            return None
        w = self.pe.wstr(o)
        if len(w) >= 2 and all(32 <= ord(c) < 127 for c in w):
            return w[:90]
        e = self.d.find(b'\0', o, o + 120)
        a = self.d[o:e].decode('latin1') if e > 0 else ''
        return a[:90] if len(a) >= 4 and all(32 <= ord(c) < 127 for c in a) else None

    def thunk_import(self, va):
        """The import a `jmp *slot(%rip)` stub at va leads to, or None."""
        o = self.pe.off(va)
        if o is not None and self.d[o:o + 2] == b'\xff\x25':
            return self.iat.get(va + 6 + self.i32(o + 2))
        return None

    def sym(self, va):
        """A name for a code address: an export, or the import a stub jumps to."""
        if va in self.exports:
            return self.exports[va][0]
        imp = self.thunk_import(va) if self.in_text(va) else None
        return imp.split('!', 1)[1] if imp else None

    def type_name(self, fn):
        """The type a Z_Construct function builds, by its exported or imported name."""
        s = self.sym(fn) if fn else None
        for pat in (r'Z_Construct_UClass_(\w+?)(?:_NoRegister)?@@', r'Z_Construct_UScriptStruct_(\w+?)@@',
                    r'Z_Construct_UEnum_[A-Za-z0-9]+_(\w+?)@@', r'Z_Construct_UDelegateFunction_(\w+?)__DelegateSignature@@'):
            m = re.search(pat, s or '')
            if m:
                return m.group(1)
        return None

    def lea_targets(self, fva, limit=200, depth=0):
        o = self.pe.off(fva)
        if o is None:
            return []
        d = self.d
        if d[o] == 0xE9 and depth < 2:
            return self.lea_targets(fva + 5 + self.i32(o + 1), limit, depth + 1)
        out = []
        for i in range(min(limit, len(d) - o) - 7):
            if d[o + i] in (0x48, 0x4C) and d[o + i + 1] in (0x8D, 0x8B) and (d[o + i + 2] & 0xC7) == 0x05:
                out.append(fva + i + 7 + self.i32(o + i + 3))
        return out

    def class_name(self, noreg):
        """The reflected name of the class whose StaticClass function is at noreg (no U or A prefix)."""
        seen, todo = set(), [noreg]
        for _ in range(4):
            nxt = []
            for f in todo:
                if f in seen or not self.in_text(f):
                    continue
                seen.add(f)
                o = self.pe.off(f)
                if self.d[o] == 0xE9:
                    nxt.append(f + 5 + self.i32(o + 1))
                    continue
                for i in range(min(200, len(self.d) - o) - 5):
                    if self.d[o + i] in (0xE8, 0xE9):
                        nxt.append(f + i + 5 + self.i32(o + i + 1))
                for t in self.lea_targets(f):
                    to = self.pe.off(t)
                    w = self.pe.wstr(to) if to is not None else ''
                    if IDENT.match(w or '') and w != 'Script' and len(w) > 2:
                        return w
            todo = nxt
        return None

    def bool_offset(self, fn):
        """Offset and mask a bool property's SetBit function writes, for the common encodings."""
        o = self.pe.off(fn) if fn and self.in_text(fn) else None
        if o is None:
            return None
        b = self.d[o:o + 8]
        if b[0] == 0x80 and b[1] == 0x49:           # or byte [rcx+d8], imm8
            return b[2], b[3]
        if b[0] == 0x80 and b[1] == 0x89:           # or byte [rcx+d32], imm8
            return self.i32(o + 2), b[6]
        if b[0] == 0xC6 and b[1] == 0x41:           # mov byte [rcx+d8], imm8
            return b[2], None
        if b[0] == 0xC6 and b[1] == 0x81:           # mov byte [rcx+d32], imm8
            return self.i32(o + 2), None
        if b[0] == 0x80 and b[1] == 0x09:           # or byte [rcx], imm8
            return 0, b[2]
        if b[0] == 0xC6 and b[1] == 0x01:           # mov byte [rcx], imm8
            return 0, None
        return None

    def props(self, arr, n):
        """A generated property list: [{name, type, offset, of, dim, flags}], containers folded."""
        base = self.pe.off(arr) if arr and n else None
        if base is None:
            return []
        raw = []
        for k in range(n):
            p = self.pe.off(self.q(base + 8 * k))
            if p is None:
                continue
            t = self.d[p + 24] & 0x1F
            kind = GEN_TYPES[t] if t < len(GEN_TYPES) else f'?{t}'
            e = {'name': self.cstr(self.q(p)), 'type': kind, 'flags': self.q(p + 16)}
            if kind == 'Bool':
                bo = self.bool_offset(self.q(p + 48))
                if bo:
                    e['offset'] = bo[0]
                    if bo[1] is not None:
                        e['mask'] = bo[1]
            else:
                e['offset'] = self.i32(p + 36)
                if self.i32(p + 32) != 1:
                    e['dim'] = self.i32(p + 32)
            if kind in ('Struct', 'Object', 'Class', 'Enum', 'Byte', 'SoftObject', 'SoftClass', 'WeakObject',
                        'Interface', 'Delegate', 'InlineMulticastDelegate', 'SparseMulticastDelegate'):
                # Class and SoftClass carry the meta class second; the first pointer is enough here
                of = self.type_name(self.q(p + 40))
                if of:
                    e['of'] = of
            raw.append(e)
        raw.reverse()  # the generated lists run from the last declared property to the first
        out = []
        for e in raw:
            if e['name'] == 'UnderlyingType':
                continue
            if out and e['name'] and (e['name'] == out[-1]['name'] or e['name'] == out[-1]['name'] + '_Key'
                                      or out[-1]['name'] == (e['name'] or '') + '_Key'):
                prev = out[-1]
                cont, elem = (prev, e) if prev['type'] in ('Array', 'Map', 'Set') else (e, prev)
                if cont['type'] in ('Array', 'Map', 'Set'):
                    inner = elem.get('of') or elem['type']
                    cont['of'] = f"{cont['of']}, {inner}" if cont.get('of') else inner
                    out[-1] = cont
                    continue
            out.append(e)
        return out


def scan_reflection(m):
    d, pe = m.d, m.pe
    classes, structs, enums = {}, {}, {}
    ranges = [(pe.off(m.sec[n][0]), n) for n in ('.rdata', '.data') if n in m.sec]
    t0, t1 = m.text
    for start, secname in ranges:
        rsz = next(s[4] for s in pe.secs if s[0] == secname)
        for o in range(start, start + rsz - 80, 8):
            a = m.q(o)
            if not t0 <= a < t1:
                continue
            # ---- FClassParams
            cfg = m.q(o + 8)
            if (not cfg or m.cstr(cfg)) and m.in_data(m.q(o + 16)):
                ndeps, nfuncs, nprops, nif = m.i32(o + 56), m.i32(o + 60), m.i32(o + 64), m.i32(o + 68)
                if 0 <= nprops < 3000 and 0 <= nfuncs < 5000 and 0 < ndeps < 100 and 0 <= nif < 50:
                    farr = pe.off(m.q(o + 32)) if nfuncs else 0
                    if farr is not None and (not nfuncs or m.in_data(m.q(o + 32))):
                        fns, ok = [], True
                        for k in range(nfuncs):
                            create, name = m.q(farr + 16 * k), m.cstr(m.q(farr + 16 * k + 8))
                            if not m.in_text(create) or not name:
                                ok = False
                                break
                            fp = None
                            for t in m.lea_targets(create):
                                to = pe.off(t)
                                if to is not None and m.in_data(t) and m.cstr(m.q(to + 16)) == name and m.in_text(m.q(to)):
                                    fp = to
                                    break
                            f = {'name': name}
                            if fp is not None:
                                raw = m.u32(fp + 64)
                                f['flags'] = [n for b, n in FUNC_FLAGS if raw & b]
                                ps = m.props(m.q(fp + 48), m.i32(fp + 56))
                                f['params'] = [{k2: v for k2, v in p.items() if k2 in ('name', 'type', 'of')}
                                               | ({'ret': True} if p['flags'] & 0x400 else {})
                                               | ({'out': True} if p['flags'] & 0x100 and not p['flags'] & 0x400 else {})
                                               for p in ps]
                            fns.append(f)
                        deps = pe.off(m.q(o + 24))
                        if ok and deps is not None:
                            name = m.class_name(a)
                            if name:
                                sup = m.type_name(m.q(deps))
                                cpp = re.search(r'\?StaticClass@(\w+)@@', m.sym(a) or '')
                                cpp = cpp.group(1) if cpp else next((x + name for x in 'UA' if x + name in m.cpp_classes), name)
                                classes[name] = {'params': pe.va_of_off(o), 'deps': m.q(o + 24), 'cpp': cpp, 'super': sup, 'config': m.cstr(cfg) if cfg else None,
                                                 'flags': m.u32(o + 72), 'props': m.props(m.q(o + 40), nprops), 'funcs': fns}
                                continue
            # ---- FStructParams: Outer, Super, StructOps, Name, SizeOf, AlignOf, PropertyArray, NumProperties
            nm = m.cstr(m.q(o + 24))
            if nm and nm[0].isupper():
                size, align, n = m.q(o + 32), m.q(o + 40), m.i32(o + 56)
                if 0 < size < 1 << 20 and align in (1, 2, 4, 8, 16, 32, 64) and 0 <= n < 2000 and (not n or m.in_data(m.q(o + 48))):
                    sup = m.q(o + 8)
                    if (not sup or m.in_text(sup)) and 'F' + nm not in structs:
                        structs['F' + nm] = {'super': m.type_name(sup) if sup else None, 'size': size,
                                             'props': m.props(m.q(o + 48), n)}
                        continue
            # ---- FEnumParams: Outer, DisplayNameFn, Name, CppType, Enumerators, Num
            nm = m.cstr(m.q(o + 16))
            if nm and nm[0] == 'E' and m.cstr(m.q(o + 24)) and m.in_data(m.q(o + 32)):
                n = m.i32(o + 40)
                eo = pe.off(m.q(o + 32))
                if 0 < n < 2000 and eo is not None:
                    vals = []
                    for k in range(n):
                        en = m.cstr(m.q(eo + 16 * k), ident=False)
                        if not en:
                            vals = None
                            break
                        vals.append([en.split('::')[-1], struct.unpack_from('<q', d, eo + 16 * k + 8)[0]])
                    if vals:
                        enums[nm] = vals
    return classes, structs, enums


def native_tables(m):
    """Runs of {name pointer, code pointer} pairs: the StaticRegisterNatives tables."""
    d, pe = m.d, m.pe
    lo, hi = m.sec['.rdata']
    start = pe.off(lo)
    size = next(s[4] for s in pe.secs if s[0] == '.rdata')
    tables, cur = [], []
    o = start
    while o < start + size - 16:
        name = m.cstr(m.q(o)) if lo <= m.q(o) < hi else None
        fn = m.q(o + 8)
        if name and m.in_text(fn):
            cur.append((name, fn))
            o += 16
            continue
        if cur:
            tables.append((pe.va_of_off(o - 16 * len(cur)), cur))
            cur = []
        o += 8
    return tables


def unwind_functions(m):
    """The unwind table: primary functions {begin: size, fragments included} and {fragment begin: (end, primary)}."""
    pe, d = m.pe, m.d
    rva, size = pe.dirs[3]
    o = pe.off(m.base + rva)
    ends, parent = {}, {}
    for i in range(size // 12):
        b, e, u = struct.unpack_from('<III', d, o + 12 * i)
        if not b:
            continue
        ends[m.base + b] = m.base + e
        uo = pe.off(m.base + (u & ~1))
        if uo is not None and (d[uo] >> 3) & 4:  # UNW_FLAG_CHAININFO: this entry continues another
            po = uo + 4 + 2 * ((d[uo + 2] + 1) & ~1)
            parent[m.base + b] = m.base + struct.unpack_from('<I', d, po)[0]
    prim, frag = {}, {}
    for b, e in ends.items():
        p, hops = b, 0
        while p in parent and hops < 16:
            p, hops = parent[p], hops + 1
        if p == b or p not in ends:
            prim[b] = prim.get(b, 0) + e - b
        else:
            frag[b] = (e, p)
            prim[p] = prim.get(p, 0) + e - b
    return prim, frag, ends


def build(dll, listing, out):
    m = Module(dll)
    classes, structs, enums = scan_reflection(m)
    tables = native_tables(m)
    prim, frag, ends = unwind_functions(m)

    # ---- natives: give each class the table whose names are its native functions
    windows = collections.defaultdict(list)  # (first name, size) -> [(run, index)]
    for r, (_, pairs) in enumerate(tables):
        for i, (n, _) in enumerate(pairs):
            windows[n].append((r, i))
    used = set()
    for name in sorted(classes, key=lambda c: classes[c]['params']):
        c = classes[name]
        want = frozenset(f['name'] for f in c['funcs'] if 'Native' in f.get('flags', []))
        if not want:
            continue
        for first in want:
            hit = None
            for r, i in windows.get(first, []):
                pairs = tables[r][1][i:i + len(want)]
                if (r, i) not in used and len(pairs) == len(want) and frozenset(n for n, _ in pairs) == want:
                    hit = (r, i, pairs)
                    break
            if hit:
                used.add(hit[:2])
                thunks = dict(hit[2])
                for f in c['funcs']:
                    if f['name'] in thunks:
                        f['thunk'] = thunks[f['name']]
                break

    # ---- function starts: unwind primaries, exports in code, thunks
    starts = dict(prim)  # begin -> size, None when the unwind table has no entry
    for va in m.exports:
        if m.in_text(va) and va not in starts and va not in frag:
            starts[va] = None
    for c in classes.values():
        for f in c['funcs']:
            if 'thunk' not in f:
                continue
            t = f['thunk']
            if t not in starts:
                starts[t] = None
            o, size = m.pe.off(t), ends.get(t, t + 0x60) - t
            for i in range(size - 4):
                if m.d[o + i] in (0xE8, 0xE9):
                    tgt = t + i + 5 + m.i32(o + i + 1)
                    if m.in_text(tgt) and tgt not in starts and tgt not in frag and not t <= tgt < t + size:
                        starts[tgt] = None
    order = sorted(starts)
    frag_starts = sorted(frag)
    funcs = {a: {'calls': [], 'imports': [], 'strings': [], 'size': starts[a], 'last': a, 'at': []} for a in order}

    def owner(a):
        i = bisect.bisect_right(order, a) - 1
        if i < 0:
            return None
        f = order[i]
        j = bisect.bisect_right(frag_starts, a) - 1
        if j >= 0 and frag_starts[j] > f and a < frag[frag_starts[j]][0]:
            return frag[frag_starts[j]][1] if frag[frag_starts[j]][1] in funcs else f
        return f

    strcache = {}
    need_super = {c['deps']: c for c in classes.values() if not c['super']}
    last_import = None
    pos = 0
    with open(listing, 'rb') as fh:
        for raw in fh:
            here, pos = pos, pos + len(raw)
            if len(raw) < 12 or raw[9:10] != b':':
                continue
            line = raw.decode('latin1')
            try:
                a = int(line[:9], 16)
            except ValueError:
                continue
            parts = line.rstrip('\n').split('\t')
            if len(parts) < 2:
                continue
            if len(parts) < 3:
                parts.append('')
            if parts[1] == 'movq' and '# 0x' in parts[2]:
                r = int(parts[2][parts[2].index('# 0x') + 4:].split()[0], 16)
                if r in m.iat:
                    last_import = m.iat[r]
                elif r in need_super and last_import:
                    t = re.search(r'Z_Construct_UClass_(\w+?)(?:_NoRegister)?@@', last_import)
                    if t:
                        need_super.pop(r)['super'] = t.group(1)
            f = owner(a)
            if f is None:
                continue
            rec = funcs[f]
            if rec['size'] is None:
                rec['last'] = a
            if a == f or a in frag:
                rec['at'].append([a, here])
            mn, op = parts[1], parts[2]
            if mn in ('callq', 'jmp') and op.startswith('0x'):
                t = int(op[2:11], 16)
                if owner(t) != f or t == f and mn == 'callq':
                    if (mn == 'callq' or t in funcs) and t not in rec['calls'] and len(rec['calls']) < 80:
                        rec['calls'].append(t)
            k = op.find('# 0x')
            if k >= 0:
                r = int(op[k + 4:k + 13].split()[0].rstrip('>').split('<')[0], 16)
                if mn in ('callq', 'jmpq', 'jmp') and '*' in op:
                    imp = m.iat.get(r)
                    if imp and imp not in rec['imports'] and len(rec['imports']) < 60:
                        rec['imports'].append(imp)
                elif not m.in_text(r):
                    if r not in strcache:
                        strcache[r] = m.text_at(r) if m.in_data(r) else None
                    s = strcache[r]
                    if s and s not in rec['strings'] and len(rec['strings']) < 40:
                        rec['strings'].append(s)

    # ---- thunk -> implementation: the call a thunk makes that few other thunks make
    freq = collections.Counter()
    thunk_of = {}
    for c in classes.values():
        for f in c['funcs']:
            if 'thunk' in f and f['thunk'] in funcs:
                thunk_of[f['thunk']] = f
                freq.update(set(funcs[f['thunk']]['calls']))
    for t, f in thunk_of.items():
        cands = [c for c in funcs[t]['calls'] if freq[c] <= 3]
        named = [c for c in cands if any(f'?{f["name"]}@' in n for n in m.exports.get(c, []))]
        pick = (named or cands[-1:] or [None])[0]
        if pick:
            f['impl'] = pick

    # classes the module does not export get their C++ prefix from the super class: A for actors, else U
    bycpp = {c['cpp']: c for c in classes.values()}
    for _ in range(12):
        for name, c in classes.items():
            if c['cpp'] == name and c['super']:
                sup = bycpp.get(c['super'], {'cpp': c['super']})['cpp']
                if sup[:1] in 'AU' and sup != c['super'][1:] and (sup in m.cpp_classes or sup not in classes):
                    c['cpp'] = sup[0] + name
                    bycpp[c['cpp']] = c
    for c in classes.values():
        for f in c['funcs']:
            pass

    names = {}
    for va, ns in m.exports.items():
        if m.in_text(va):
            distinct = sorted({demangle(n) for n in ns})
            names[va] = distinct[0] if len(distinct) == 1 else f'{distinct[0]} [+{len(distinct) - 1} folded]'
    for c in classes.values():
        for f in c['funcs']:
            if 'thunk' in f:
                names.setdefault(f['thunk'], f'{c["cpp"]}::exec{f["name"]}')
            if 'impl' in f:
                names.setdefault(f['impl'], f'{c["cpp"]}::{f["name"]}')
    json.dump({'module': os.path.basename(dll), 'classes': classes, 'structs': structs, 'enums': enums,
               'names': {f'{k:x}': v for k, v in names.items()},
               'funcs': {f'{k:x}': {'size': v['size'] or v['last'] + 1 - k, 'calls': [f'{c:x}' for c in v['calls']],
                                    'imports': v['imports'], 'strings': v['strings'], 'at': v['at']} for k, v in funcs.items()},
               'ends': {f'{b:x}': e for b, e in ends.items()}, 'listing': os.path.abspath(listing), 'dll': os.path.abspath(dll)},
              open(out, 'w'))
    nf = sum(len(c['funcs']) for c in classes.values())
    nt = sum(1 for c in classes.values() for f in c['funcs'] if 'thunk' in f)
    ni = sum(1 for c in classes.values() for f in c['funcs'] if 'impl' in f)
    print(f'{len(classes):,} classes ({nf:,} functions, {nt:,} with a thunk, {ni:,} with an implementation found), '
          f'{len(structs):,} structs, {len(enums):,} enums, {len(funcs):,} code functions')


# ---------------------------------------------------------------- output

def load(path):
    return json.load(open(path))


BOILER = re.compile(r'::(GetPrivateStaticClass|StaticRegisterNatives\w*|StaticClass|__DefaultConstructor|__VTableCtorCaller|vtable|'
                    r'StaticStruct|StaticPackage|StaticClassCastFlags|GetLifetimeReplicatedProps|ValidateGeneratedRepEnums|exec\w+)$')


def label(A, a):
    return A['names'].get(a) or f'sub_{a}'


def add_names(A, path):
    """Names given by a person to functions the module does not name: `0xADDR<TAB>name`. Shown with a leading ~."""
    for line in open(path, encoding='utf-8'):
        if line.strip() and not line.startswith('#'):
            a, n = line.rstrip('\n').split('\t')[:2]
            A['names'].setdefault(a.lower().replace('0x', ''), '~' + n)


def facts(A, a, width=260):
    f = A['funcs'].get(a)
    if not f:
        return ''
    calls = [label(A, c) for c in f['calls']]
    calls = [c for c in calls if not NOISE.search(c)]
    imps = [demangle(i.split('!', 1)[1]) for i in f['imports'] if not NOISE.search(i)]
    bits = []
    if calls:
        bits.append('calls ' + ', '.join(calls[:14]) + (' …' if len(calls) > 14 else ''))
    if imps:
        bits.append('engine ' + ', '.join(imps[:8]) + (' …' if len(imps) > 8 else ''))
    if f['strings']:
        bits.append('names ' + ', '.join(f'"{s}"' for s in f['strings'][:6]) + (' …' if len(f['strings']) > 6 else ''))
    s = '; '.join(bits)
    return s if len(s) <= width else s[:width - 1] + '…'


SKIP = re.compile(r'^(push|pop|nop|int3|vzeroupper|cltq|cltd|cqto|cdqe|leave)')
REGS = r'%(?:[re]?[abcd]x|[re]?[sd]il?|[re]?[sb]pl?|r\d+[dwb]?|[abcd][lh]|[xy]mm\d+)'
REGONLY = re.compile(rf'^{REGS}(?:, {REGS})*$')


QUIET = re.compile(r'FString|FMemory|FName::FName|FWeakObjectPtr|FSoftObjectPath|__security|sub_18008[78]|sub_1800f[3-5]|'
                   r'sub_1808959|Memcpy|GetCurrentThreadId|FText::|~FText|FScriptArray|sub_180893df0')


def skel(A, addr, full=False, brief=False):
    """A function's listing with the bookkeeping left out: calls by name, tests and jumps, field and string uses."""
    f = A['funcs'].get(addr)
    if not f or not f['at']:
        raise SystemExit(f'{addr}: not a known function start')
    iat, strs = None, {}
    m = Module(A['dll'])
    start = int(addr, 16)
    out = [f'{label(A, addr)} at 0x{addr}, {f["size"]} bytes']
    last_kind = ''
    # the function's pieces in the listing, joined where one ends as the next begins
    pieces = []
    for a0, off in sorted(f['at']):
        end = A['ends'].get(f'{a0:x}') or start + f['size']
        if pieces and a0 <= pieces[-1][1] + 16:
            pieces[-1][1] = max(pieces[-1][1], end)
        else:
            pieces.append([a0, end, off])

    def inside(t):
        return any(x <= t < e for x, e, _ in pieces)

    with open(A['listing'], 'rb') as fh:
        for n, (a0, end, off) in enumerate(pieces):
            fh.seek(off)
            if n:
                out.append(f'  -- continues at 0x{a0:x}')
            for raw in fh:
                if raw[9:10] != b':':
                    continue
                a = int(raw[:9], 16)
                if a >= end:
                    break
                parts = raw.decode('latin1').rstrip('\n').split('\t')
                if len(parts) < 2:
                    continue
                mn, op = parts[1], parts[2] if len(parts) > 2 else ''
                note = ''
                k = op.find('# 0x')
                ref = int(op[k + 4:].split()[0], 16) if k >= 0 else None
                op = re.sub(r'\s*#.*$', '', op).strip()
                op = re.sub(r' <[^>]*>', '', op)
                if mn in ('callq', 'jmp', 'jmpq') or mn.startswith('j'):
                    if op.startswith('0x'):
                        t = int(op, 16)
                        tl = f'{t:x}'
                        if mn == 'callq' or not inside(t):
                            op = label(A, tl)
                        else:
                            op = f'-> +0x{t - start:x}' if t >= start else f'-> fragment 0x{t:x}'
                            if t <= a and t >= start:
                                op += ' (back)'
                    elif ref is not None:
                        op = demangle(m.iat[ref].split('!', 1)[1]) if ref in m.iat else f'*0x{ref:x}'
                    mn = 'call' if mn == 'callq' else mn
                elif not full:
                    if SKIP.match(mn) or REGONLY.match(op) and not re.match(r'cmp|test|set', mn):
                        continue
                    if re.search(r'\(%r[sb]p[,)]', op) and not op.startswith('$') and ref is None:
                        continue
                    if mn in ('subq', 'addq') and op.endswith('%rsp'):
                        continue
                if ref is not None and not (mn in ('call', 'jmp', 'jmpq') or mn.startswith('j')):
                    if ref in m.iat:
                        note = '  ; ' + demangle(m.iat[ref].split('!', 1)[1])
                    else:
                        if ref not in strs:
                            strs[ref] = m.text_at(ref) if m.in_data(ref) else None
                        note = f'  ; "{strs[ref]}"' if strs[ref] else f'  ; 0x{ref:x}'
                    op = re.sub(r'0x[0-9a-f]+\(%rip\)', '[rip]', op)
                if brief:
                    is_jcc = mn.startswith('j') and mn not in ('jmp', 'jmpq')
                    if mn in ('call', 'jmp', 'jmpq'):
                        keep = not QUIET.search(op) and not op.startswith('->')
                    elif is_jcc:
                        keep = last_kind == 'cmp'
                    elif re.match(r'cmp|test', mn):
                        keep = '$' in op or '(' in op or '[rip]' in op
                    elif mn == 'retq':
                        keep = last_kind != 'ret'
                    elif note:
                        keep = True
                    else:
                        keep = bool(re.search(r', (0x[0-9a-f]+)?\(%r', op)) and not mn.startswith('v') and not mn.startswith('lea')
                    if not keep:
                        continue
                    last_kind = 'cmp' if re.match(r'cmp|test', mn) else 'ret' if mn == 'retq' else 'other'
                out.append(f'  +0x{a - start:<5x} {mn:<8} {op}{note}' if a >= start else f'  0x{a:x} {mn:<8} {op}{note}')
    return '\n'.join(out)


def ptype(p):
    t = p['type'] + (f"<{p['of']}>" if p.get('of') else '')
    return t + (f"[{p['dim']}]" if p.get('dim') else '')


def sheet(A, cname, notes):
    c = A['classes'].get(cname) or next((v for v in A['classes'].values() if v['cpp'] == cname), None)
    if not c:
        raise SystemExit(f'no reflected class {cname}')
    cname = c['cpp']
    out = [f'## {cname}', '',
           f"Super class `{c['super']}`" + (f", config `{c['config']}`" if c['config'] else '') + '.', '']
    if c['props']:
        out += ['| Offset | Property | Type |', '|---|---|---|']
        for p in sorted(c['props'], key=lambda p: (p.get('offset', 1 << 30), p['name'] or '')):
            off = f"`+0x{p['offset']:x}`" if 'offset' in p else '?'
            if 'mask' in p:
                off += f" bit 0x{p['mask']:02x}"
            out.append(f"| {off} | `{p['name']}` | {ptype(p)} |")
        out.append('')
    rows, seen = [], set()
    for f in c['funcs']:
        if 'impl' in f and A['funcs'].get(f"{f['impl']:x}", {}).get('size', 9) <= 2:
            f = {k: v for k, v in f.items() if k != 'impl'}  # a bare return: the work is in the thunk itself
        a = f.get('impl') or f.get('thunk')
        ps = ', '.join(f"{p['name']}: {ptype(p)}" for p in f.get('params', []) if not p.get('ret'))
        ret = next((ptype(p) for p in f.get('params', []) if p.get('ret')), None)
        sig = f"`{f['name']}({ps})`" + (f' → {ret}' if ret else '')
        flags = ' '.join(x for x in f.get('flags', []) if x not in ('Native',))
        key = f'{a:x}' if a else None
        where = f"`0x{f['impl']:x}`" if 'impl' in f else (f"thunk `0x{f['thunk']:x}`" if 'thunk' in f else 'Blueprint only' if 'Native' not in f.get('flags', []) else '?')
        rows.append((sig, flags, where, key))
        if key:
            seen.add(key)
    pre = re.compile(r'^' + re.escape(cname) + r'::')
    extra = sorted((a, n) for a, n in A['names'].items() if pre.match(n.lstrip('~')) and a not in seen and not BOILER.search(n)
                   and not re.search(r'::~?' + re.escape(cname) + '$', n))
    out += ['| Function | Flags | Code | Size | Calls and names (extracted) | Read | What it does |', '|---|---|---|---|---|---|---|']
    for sig, flags, where, key in sorted(rows, key=lambda r: r[0].lower()):
        st, txt = notes.get(key, ('', '')) if key else ('', '')
        size = A['funcs'].get(key, {}).get('size', '') if key else ''
        out.append(f"| {sig} | {flags} | {where} | {size} | {facts(A, key) if key else ''} | {st} | {txt} |")
    for a, n in extra:
        st, txt = notes.get(a, ('', ''))
        out.append(f"| `{n.split('::', 1)[1]}` (not reflected) | | `0x{a}` | {A['funcs'].get(a, {}).get('size', '')} | {facts(A, a)} | {st} | {txt} |")
    return '\n'.join(out) + '\n'


def read_notes(path):
    notes = {}
    if path:
        for line in open(path, encoding='utf-8'):
            if line.strip() and not line.startswith('#'):
                a, st, txt = (line.rstrip('\n').split('\t') + ['', ''])[:3]
                notes[a.lower().replace('0x', '')] = (st, txt)
    return notes


AREAS = [('Level generation', r'LevelGen|Angen|WaveGen|RoomConnector|Biolayout|OpenArea'), ('Biomes', r'Biome'),
         ('Rooms and overseers', r'Room|Overseer|Spawner|Spawn'), ('Saves and suspend', r'Save|Suspend|SusRes'),
         ('Game framework', r'^[AU]Tourist(Game|Player|Cheat|Helper|Level|World|Debug)'), ('Weapons', r'Weapon|Gun|Bullet|Projectile|Barrel|AltFire|Trait|Recoil|Melee'),
         ('Enemies and AI', r'Enemy|Behavior|Behaviour|EnvQuery|BT|Boss|Threat|Elite'), ('Items and loot', r'Collectible|Consumable|Artefact|Artifact|Loot|Item|Inventory|Parasite|Pickup|Currency'),
         ('Social and challenge', r'Social|Challenge|Ghost|Leaderboard|Session|Party|Entitlement'), ('Player', r'Player|Suit|Adrenaline|Proficiency|Hookshot|HookShot|Dash'),
         ('UI', r'Widget|Menu|HUD|Hud|Screen|Minimap|Notification|Prompt'), ('Audio', r'Audio|Ak|Music|Sound'),
         ('Animation and camera', r'Anim|Camera|Locomotion|Montage'), ('Cinematics and story', r'Cinematic|House|Story|Sequence|Xenoglyph|Scout')]


def area_of(name):
    for area, pat in AREAS:
        if re.search(pat, name):
            return area
    return 'Other'


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'build':
        return build(*sys.argv[2:5])
    A = load(sys.argv[2])
    args = sys.argv[3:]
    notes = {}
    while args and args[0] in ('--notes', '--names'):
        if args[0] == '--notes':
            notes = read_notes(args[1])
        else:
            add_names(A, args[1])
        args = args[2:]
    if cmd == 'areas':
        agg = collections.defaultdict(lambda: [0, 0, 0, 0])
        for c in A['classes'].values():
            g = agg[area_of(c['cpp'])]
            g[0] += 1
            g[1] += len(c['props'])
            g[2] += len(c['funcs'])
            g[3] += sum(A['funcs'].get(f'{f["impl"]:x}', {}).get('size', 0) for f in c['funcs'] if 'impl' in f)
        print('| Area | Classes | Properties | Reflected functions |\n|---|---|---|---|')
        for area in [a for a, _ in AREAS] + ['Other']:
            g = agg[area]
            print(f'| {area} | {g[0]} | {g[1]:,} | {g[2]:,} |')
    elif cmd == 'sheet':
        for c in args:
            print(sheet(A, c, notes))
    elif cmd == 'skel':
        full = bool(args and args[0] == '--full')
        brief = bool(args and args[0] == '--brief')
        for a in args[1 if full or brief else 0:]:
            print(skel(A, a.lower().replace('0x', ''), full, brief))
    elif cmd == 'fn':
        for a in args:
            a = a.lower().replace('0x', '')
            f = A['funcs'].get(a)
            print(f'{a} {label(A, a)}: ' + (f"{f['size']} bytes; {facts(A, a, 2000)}" if f else 'not a known function start'))
    elif cmd == 'enum':
        for e in args:
            for name, vals in A['enums'].items():
                if name == e or e.lower() in name.lower() and e != name and e not in A['enums']:
                    print(name + ': ' + ', '.join(f'{v} {n}' for n, v in vals))
    elif cmd == 'find':
        t = args[0].lower()
        for kind in ('classes', 'structs', 'enums'):
            hits = [n for n in A[kind] if t in n.lower()]
            if hits:
                print(f'{kind}: ' + ', '.join(sorted(hits)[:80]))
        hits = sorted((a, n) for a, n in A['names'].items() if t in n.lower())
        for a, n in hits[:80]:
            print(f'0x{a} {n} ({A["funcs"].get(a, {}).get("size", "?")} bytes)')
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
