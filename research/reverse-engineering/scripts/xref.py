#!/usr/bin/env python3
"""Cross-references in a full objdump listing of a game DLL. Read-only.

    objdump -d --no-show-raw-insn DLL > DLL.asm
    python3 -I xref.py DLL.asm VA [VA...]

For each VA (hex), prints every instruction that calls or jumps to it, or loads it
RIP-relative (objdump's "# 0x..." note: strings, globals, vtables), with the start of the
function it sits in. A function start is taken to be an exported symbol's label, the first
instruction after int3 padding, or a 16-byte-aligned instruction right after a ret or jmp (a
heuristic: MSVC aligns functions to 16 bytes). objdump names a non-exported function after
the closest export before it, e.g. <?Foo@UBar@@...+0x690>.
"""
import re
import sys

LINE = re.compile(r'^\s*([0-9a-f]+):\s+(.*)$')
LABEL = re.compile(r'^([0-9a-f]{16}) <(.*)>:$')


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    targets = {int(a, 16): a for a in sys.argv[2:]}
    pats = {va: re.compile(rf'(?:call|jmp|j[a-z]+)q?\s+0x{va:x}\b|# 0x{va:x}\b') for va in targets}
    start = None
    label = None
    label_va = None
    ended = False
    pad = True
    hits = []
    with open(sys.argv[1], errors='replace') as f:
        for raw in f:
            m = LABEL.match(raw.rstrip())
            if m:
                start, label, pad = int(m.group(1), 16), m.group(2), False
                label_va = start
                continue
            m = LINE.match(raw)
            if not m:
                continue
            addr, text = int(m.group(1), 16), m.group(2).strip()
            if text == 'int3':
                pad = True
                continue
            if pad or (ended and addr % 16 == 0):
                start, pad = addr, False
            ended = text.startswith(('retq', 'jmp'))
            for va, p in pats.items():
                if p.search(text):
                    hits.append((va, start, label if start == label_va else f'not exported, after {label}', addr, text))
    for va, start, label, addr, text in hits:
        print(f'{targets[va]}  fn {start:x} ({label})  at {addr:x}: {text}')


if __name__ == '__main__':
    main()
