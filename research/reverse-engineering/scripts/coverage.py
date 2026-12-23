#!/usr/bin/env python3
"""How much of the game the findings point into. Read-only.

  python3 -I coverage.py DLL [--tree UNPACKED_DIR] [--notes classes/notes.tsv] FINDINGS.md [MORE.md ...]

Four counts, all against the text of the findings files:
  1. native functions: the module's functions from its unwind table (.pdata: every function with a
     stack frame); one counts as cited when a finding names an address (0x18xxxxxxx) inside it;
  2. reflected classes and functions (the module's exported StaticClass getters and exec thunks)
     whose name appears in the findings;
  3. with --tree: Blueprint-named packages (BP_, WBP_, BPC_, ...) of the unpacked tree whose name appears;
  4. the findings of the first file's index tables, by status;
  5. with --notes: the functions of the class sheets marked read or partly.
A cited function may be read only in part, and code can be read without being cited: these are rough
bounds on what was read, not a measure of what is understood. Only "confirmed in game" is that.
"""
import bisect, collections, os, re, struct, sys


def module(path):
    d = open(path, 'rb').read()
    pe = struct.unpack_from('<I', d, 0x3c)[0]
    nsec = struct.unpack_from('<H', d, pe + 6)[0]
    opt = struct.unpack_from('<H', d, pe + 20)[0]
    base = struct.unpack_from('<Q', d, pe + 24 + 24)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + opt + 40 * i
        vs, va, rs, ro = struct.unpack_from('<IIII', d, o + 8)
        secs.append((d[o:o + 8].rstrip(b'\0').decode(), va, max(vs, rs), ro))
    ex_rva, ex_size = struct.unpack_from('<II', d, pe + 24 + 112 + 8 * 3)  # data directory 3: exceptions
    o = next(ro + ex_rva - va for _, va, size, ro in secs if va <= ex_rva < va + size)
    funcs = sorted((base + b, base + e) for b, e, _ in struct.iter_unpack('<III', d[o:o + ex_size // 12 * 12]) if b)
    text = next((base + va, base + va + size) for name, va, size, _ in secs if name == '.text')
    names = {m.group(0).decode() for m in re.finditer(rb'\?[A-Za-z_0-9]+@[A-Za-z_0-9]+@@', d)}
    return funcs, text, names


def pct(n, total):
    return f'{n:,} of {total:,} ({100 * n / total:.1f}%)'


def main():
    args = sys.argv[1:]
    tree = None
    if '--tree' in args:
        i = args.index('--tree')
        tree = args[i + 1]
        del args[i:i + 2]
    notes = None
    if '--notes' in args:
        i = args.index('--notes')
        notes = args[i + 1]
        del args[i:i + 2]
    dll, files = args[0], args[1:]
    docs = ''.join(open(f, encoding='utf-8', errors='replace').read() for f in files)
    funcs, text, names = module(dll)

    starts = [f[0] for f in funcs]
    cited = set()
    for m in re.finditer(r'0x(18[0-9a-f]{7})\b', docs):
        a = int(m.group(1), 16)
        i = bisect.bisect_right(starts, a) - 1
        if text[0] <= a < text[1] and i >= 0 and a < funcs[i][1]:
            cited.add(i)
    size = sum(e - b for b, e in funcs)
    read = sum(funcs[i][1] - funcs[i][0] for i in cited)
    print(f'native functions cited:      {pct(len(cited), len(funcs))}; by size {100 * read / size:.1f}% of {size / 1048576:.1f} MB')

    classes = sorted({n.split('@')[1] for n in names if n.startswith('?GetPrivateStaticClass@')})
    execs = sorted({n.split('@')[0][5:] for n in names if n.startswith('?exec')})
    hit = [c for c in classes if re.search(r'\b' + re.escape(c) + r'\b', docs) or re.search(r'\b' + re.escape(c[1:]) + r'[:.]', docs)]
    print(f'reflected classes named:     {pct(len(hit), len(classes))}')
    hit = [e for e in execs if re.search(r'\b' + re.escape(e) + r'\b', docs)]
    print(f'reflected function names:    {pct(len(hit), len(execs))}')

    if tree:
        pk, total = set(), 0
        for _, _, fs in os.walk(os.path.join(tree, 'Returnal', 'Content')):
            names_here = [os.path.splitext(f)[0] for f in fs if f.endswith(('.uasset', '.umap'))]
            total += len(names_here)
            pk.update(names_here)
        bp = [b for b in pk if re.match(r'^(W?BP[A-Z]{0,3}|ABP)_', b)]
        hit = [b for b in bp if re.search(r'\b' + re.escape(b) + r'\b', docs)]
        print(f'Blueprint packages named:    {pct(len(hit), len(bp))}; all game packages: {total:,}')

    if notes:
        read = collections.Counter()
        for line in open(notes, encoding='utf-8'):
            cols = line.rstrip('\n').split('\t')
            if len(cols) >= 2 and cols[0].startswith('0x'):
                read[cols[1]] += 1
                i = bisect.bisect_right(starts, int(cols[0], 16)) - 1
                if i >= 0 and cols[1] == 'read':
                    cited.add(i)
        print(f'functions in the class notes: ' + ', '.join(f'{v} {k}' for k, v in read.most_common())
              + f'; with the findings {pct(len(cited), len(funcs))}')

    status = {}
    for line in open(files[0], encoding='utf-8'):
        m = re.match(r'^\| \[?(RE-\d{3})\]?(?:\(#re-\d{3}\))? \| .*? \| (.*?) \|', line)
        if m:
            status.setdefault(m.group(1), m.group(2).lower())

    def kind(s):
        if re.search(r'(?<!not )confirmed in game', s):
            return 'confirmed in game, in whole or in part'
        if s.startswith('refuted'):
            return 'refuted'
        return 'hypothesis' if s.startswith('hypothesis') else 'read in code or files only'
    count = collections.Counter(kind(s) for s in status.values())
    print(f'findings:                    {len(status)} (' + ', '.join(f'{v} {k}' for k, v in count.most_common()) + ')')


if __name__ == '__main__':
    main()
