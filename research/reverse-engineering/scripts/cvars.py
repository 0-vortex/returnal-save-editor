"""Console variables a game module registers in its static initialisers. Read-only; nothing is run or written.

    python3 -I cvars.py DLL ATLAS.json [PREFIX...]

Prints one line per variable (all of them, or those whose name starts with a prefix), tab-separated:
name, type, default, flags, help text. ATLAS.json is the map from atlas.py: it gives the initialisers and
their strings. The default is read from the registration call's argument: an immediate, a float constant in
the module, or for a string variable the literal built just before. Flags 0x1 is ECVF_Cheat. A "?" means the
value was not found in the first 0x110 bytes of the initialiser. Needs objdump.
"""
import sys, json, struct, subprocess, re
dll_path = sys.argv[1]; dll = open(dll_path, 'rb').read(); A = json.load(open(sys.argv[2])); prefixes = tuple(sys.argv[3:]) or ('',)
pe = struct.unpack_from('<I', dll, 0x3c)[0]; nsec = struct.unpack_from('<H', dll, pe + 6)[0]; opt = struct.unpack_from('<H', dll, pe + 20)[0]
base = struct.unpack_from('<Q', dll, pe + 24 + 24)[0]; secs = []
for i in range(nsec):
    o = pe + 24 + opt + 40 * i; vs, va, rs, ro = struct.unpack_from('<IIII', dll, o + 8); secs.append((va, vs, ro, rs))
def off(v):
    r = v - base
    for va, vs, ro, rs in secs:
        if va <= r < va + max(vs, rs): return ro + r - va
    return None
def wstr(v):
    o = off(v)
    if o is None: return None
    e = o
    while e < len(dll) - 1 and dll[e:e + 2] != b'\0\0' and e - o < 1200: e += 2
    try: s = dll[o:e].decode('utf-16-le')
    except UnicodeDecodeError: return None
    return s if s and all(31 < ord(c) < 0x2000 for c in s) else None
NAME = re.compile(r'^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$')
rows = {}
for a, f in A['funcs'].items():
    v = int(a, 16)
    if not any(NAME.match(s) for s in f['strings']): continue
    out = subprocess.run(['objdump', '-d', '--no-show-raw-insn', f'--start-address={v:#x}', f'--stop-address={v + 0x110:#x}', dll_path], capture_output=True, text=True).stdout
    if 'Singleton@IConsoleManager' not in subprocess.run(['python3', '-I', __file__.replace('cvars.py', 'pe.py'), dll_path, 'annotate'], input=out, capture_output=True, text=True).stdout:
        continue
    name = help_ = None; default = typ = '?'; flags = '?'; literal = None
    for l in out.splitlines():
        m = re.search(r'leaq\s+0x[0-9a-f]+\(%rip\), %(rdx|r9|r8)\s+# (0x[0-9a-f]+)', l)
        if m:
            s = wstr(int(m.group(2), 16))
            if s is None: continue
            if NAME.match(s) and name is None: name = s
            elif ' ' in s and help_ is None and m.group(1) in ('r9', 'r8'): help_ = s
            elif name is None and literal is None and m.group(1) == 'rdx': literal = s
        if name is None or True:
            m = re.search(r'movb\s+\$(0x[0-9a-f]+), %r8b', l)
            if m: default, typ = str(int(m.group(1), 16)), 'bool'
            m = re.search(r'movl\s+\$(0x[0-9a-f]+), %r8d', l)
            if m and name is None or (m and typ == '?'): default, typ = str(struct.unpack('<i', struct.pack('<I', int(m.group(1), 16)))[0]), 'int'
            if re.search(r'xorl\s+%r8d, %r8d', l) and typ == '?': default, typ = '0', 'int'
            if re.search(r'xorb\s+%r8b, %r8b', l) and typ == '?': default, typ = '0', 'bool'
            m = re.search(r'vmovss\s+0x[0-9a-f]+\(%rip\), %xmm2\s+# (0x[0-9a-f]+)', l)
            if m and off(int(m.group(1), 16)) is not None: default, typ = ('%g' % struct.unpack_from('<f', dll, off(int(m.group(1), 16)))[0]), 'float'
            if re.search(r'vxorps\s+%xmm2, %xmm2, %xmm2', l): default, typ = '0', 'float'
            m = re.search(r'movl\s+\$(0x[0-9a-f]+), 0x20\(%rsp\)', l)
            if m: flags = m.group(1)
        if 'callq' in l and name and re.search(r'callq\s+\*0x[0-9a-f]+\(%rax\)', l): break
    if literal is not None and name: default, typ = '"' + literal + '"', 'string'
    if name and name.startswith(prefixes): rows[name] = (name, typ, default, flags, help_ or '')
for n in sorted(rows, key=str.lower): print('\t'.join(rows[n]))
