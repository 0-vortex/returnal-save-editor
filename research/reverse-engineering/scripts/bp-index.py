#!/usr/bin/env python3
"""An index of the game's Blueprints, built from the asset reader's dumps (with --bytecode). Read-only.

  python3 -I bp-index.py build DUMP_DIR OUT.json   one pass over the dumps (a `~`-joined path per file)
  python3 -I bp-index.py stats OUT.json            packages, functions and bytecode, by folder
  python3 -I bp-index.py who OUT.json NAME...      Blueprint functions that call a function named NAME
                                                   (`Func`, or `Class:Func` for a native one)
  python3 -I bp-index.py pkg OUT.json NAME...      one package: parent, functions, what each calls
  python3 -I bp-index.py sheet OUT.json [--notes NOTES.tsv] NAME...
                                                   a sheet per package in markdown; NOTES.tsv has
                                                   `Package:Function<TAB>status<TAB>text` for what was read
  python3 -I bp-index.py children OUT.json CLASS   Blueprints that derive from a class, directly or not
  python3 -I bp-index.py natives OUT.json CLASS    the native functions of a class that Blueprints call, with counts

What it holds per package: its class and parent class, every function with its bytecode size, and for each
function the native functions (`/Script/Module.Class:Func`) and Blueprint functions it calls (`?:Func` for a
call on another object by name alone). The native
names come from the package's import table, so they are exact; which function makes the call is read from
the bytecode lines by name.
"""
import collections
import json
import os
import re
import sys

IMPORT = re.compile(r'^\s+-\d+\s+(\S+)\s+(\S+)')
CLASS = re.compile(r'^  class (\S+) \((\w+)\) super=(\S+)')
EXPORT = re.compile(r'^== Export \d+: (\S+) \(Function\)')
SCRIPT = re.compile(r'^\s+script: \d+ B on disk, (\d+) B in memory')
CALL = re.compile(r'([A-Za-z_][A-Za-z0-9_]*)\(')
CODE = re.compile(r'^\s+m\s*\d+ d\s*\d+\s+(.*)$')
VIRTUAL = re.compile(r'[A-Za-z0-9_\])]\.([A-Za-z_][A-Za-z0-9_]*)\(')


def parse(path):
    pkg: dict = {'class': None, 'super': None, 'kind': None, 'funcs': {}, 'natives': [], 'refs': []}
    native = {}          # simple function name -> [full names]
    section, fn = None, None
    with open(path, errors='replace') as fh:
        for line in fh:
            if line.startswith('== '):
                m = EXPORT.match(line)
                fn = m.group(1) if m else None
                section = 'export' if line.startswith('== Export ') else line[3:].split(' (')[0].strip()
                if fn:
                    pkg['funcs'][fn] = {'size': 0, 'calls': []}
                continue
            if section == 'Imports':
                m = IMPORT.match(line)
                if m:
                    kind, name = m.groups()
                    simple = re.split(r'[:.]', name)[-1]
                    if kind == 'Function' and name.startswith('/Script/'):
                        pkg['natives'].append(name)
                        native.setdefault(simple, []).append(name)
                    elif kind == 'Function':
                        native.setdefault(simple, []).append(name)
                    elif kind.endswith('GeneratedClass') or kind == 'Class':
                        pkg['refs'].append(name)
            elif section == 'Classes and functions':
                m = CLASS.match(line)
                if m and not pkg['class']:
                    pkg['class'], pkg['kind'], pkg['super'] = m.groups()
            elif fn:
                m = SCRIPT.match(line)
                if m:
                    pkg['funcs'][fn]['size'] = int(m.group(1))
                    continue
                m = CODE.match(line)
                if m:
                    calls = pkg['funcs'][fn]['calls']
                    code = m.group(1)
                    for name in CALL.findall(code):
                        for full in native.get(name, [name] if name in pkg['funcs'] else []):
                            if full not in calls:
                                calls.append(full)
                    # a call on another object by name alone (a Blueprint function of another class)
                    for name in VIRTUAL.findall(code):
                        if name not in native and name not in pkg['funcs'] and '?:' + name not in calls:
                            calls.append('?:' + name)
    return pkg


def build(dump_dir, out):
    pkgs = {}
    for f in sorted(os.listdir(dump_dir)):
        if f.endswith('.txt'):
            pkgs[f[:-4].replace('~', '/')] = parse(os.path.join(dump_dir, f))
    json.dump(pkgs, open(out, 'w'))
    nf = sum(len(p['funcs']) for p in pkgs.values())
    nb = sum(f['size'] for p in pkgs.values() for f in p['funcs'].values())
    print(f'{len(pkgs):,} packages, {nf:,} functions, {nb / 1048576:.1f} MB of bytecode, '
          f'{len({n for p in pkgs.values() for n in p["natives"]}):,} native functions called')


def short(full):
    return full.split('.', 1)[1] if full.startswith('/Script/') else full.rsplit('/', 1)[-1]


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'build':
        return build(sys.argv[2], sys.argv[3])
    P = json.load(open(sys.argv[2]))
    args = sys.argv[3:]
    if cmd == 'stats':
        agg = collections.defaultdict(lambda: [0, 0, 0])
        for path, p in P.items():
            parts = path.split('/')
            key = '/'.join(parts[:2]) if parts[0] == 'Gameplay' and len(parts) > 2 else parts[0]
            g = agg[key]
            g[0] += 1
            g[1] += len(p['funcs'])
            g[2] += sum(f['size'] for f in p['funcs'].values())
        print('| Folder | Packages | Functions | Bytecode |\n|---|---|---|---|')
        for k, g in sorted(agg.items(), key=lambda kv: -kv[1][2]):
            print(f'| `{k}` | {g[0]:,} | {g[1]:,} | {g[2] / 1024:,.0f} KB |')
    elif cmd == 'who':
        for want in args:
            hits = []
            for path, p in P.items():
                for fn, f in p['funcs'].items():
                    for c in f['calls']:
                        if c.endswith(':' + want.split(':')[-1]) and (':' not in want or short(c) == want) or c == want:
                            hits.append((path, fn, c))
            print(f'{want}: {len(hits)} calls in {len({h[0] for h in hits})} packages')
            for path, fn, c in hits[:60]:
                print(f'  {path}  {fn}  -> {short(c)}')
    elif cmd == 'pkg':
        for want in args:
            for path, p in P.items():
                if path.rsplit('/', 1)[-1] == want or path == want:
                    print(f'{path}: class {p["class"]} ({p["kind"]}), parent {p["super"]}')
                    for fn, f in sorted(p['funcs'].items(), key=lambda kv: -kv[1]['size']):
                        calls = [short(c) for c in f['calls'] if 'Kismet' not in c]
                        print(f'  {fn} ({f["size"]} B): ' + ', '.join(calls[:40]) + (' …' if len(calls) > 40 else ''))
    elif cmd == 'sheet':
        notes = {}
        if args and args[0] == '--notes':
            for line in open(args[1], encoding='utf-8'):
                if line.strip() and not line.startswith('#'):
                    k, st, txt = (line.rstrip('\n').split('\t') + ['', ''])[:3]
                    notes[k] = (st, txt)
            args = args[2:]
        for want in args:
            for path, p in sorted(P.items()):
                if path.rsplit('/', 1)[-1] != want and path != want:
                    continue
                name = path.rsplit('/', 1)[-1]
                print(f'## {name}\n\n`{path}`, parent `{short(p["super"] or "?").split(".")[-1]}`.\n')
                print('| Function | Bytecode | Calls (extracted) | Read | What it does |\n|---|---|---|---|---|')
                for fn, f in sorted(p['funcs'].items(), key=lambda kv: -kv[1]['size']):
                    calls = [short(c) for c in f['calls'] if 'Kismet' not in c]
                    txt = ', '.join(calls[:16]) + (' …' if len(calls) > 16 else '')
                    st, what = notes.get(f'{name}:{fn}', ('', ''))
                    print(f'| `{fn}` | {f["size"]} | {txt} | {st} | {what} |')
                print()
    elif cmd == 'children':
        want = args[0]
        kids = collections.defaultdict(list)
        for path, p in P.items():
            if p['super']:
                kids[p['super'].rsplit('.', 1)[-1]].append((p['class'], path))
        todo, seen = [want], set()
        while todo:
            c = todo.pop()
            for k, path in kids.get(c, []):
                if k not in seen:
                    seen.add(k)
                    print(f'{k}  ({path})  parent {c}')
                    todo.append(k)
    elif cmd == 'natives':
        want = args[0]
        count = collections.Counter()
        for p in P.values():
            for f in p['funcs'].values():
                for c in f['calls']:
                    if c.startswith('/Script/') and c.split('.', 1)[1].startswith(want + ':'):
                        count[c.rsplit(':', 1)[1]] += 1
        for n, k in count.most_common():
            print(f'{k:5d}  {n}')
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
