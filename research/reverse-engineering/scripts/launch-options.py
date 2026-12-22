#!/usr/bin/env python3
"""Lists the command-line options a game module parses, by static analysis. Read-only.

    python3 -I launch-options.py MODULE.dll|MODULE.exe ...

It disassembles each module with objdump and reports every call to one of UE's command-line
parsers together with the option text passed to it:

    FParse::Param(Stream, "Name")              a switch:  -Name
    FParse::Value(Stream, "Name=", Out...)     a value:   -Name=value
    FParse::Bool(Stream, "Name=", Out)         a boolean: -Name=true
    UHMQGameBlueprintLibrary::HasHMQCommandLineOption / TryParseHMQCommandLineOption (the game's
    own wrappers over the two above)

The option text is the last string loaded into rdx (the second argument) before the call. A
parser called with a text built at run time shows as "?". FParse is also used on strings that
are not the command line (config lines, URLs), so every hit needs a look at its function.
Output: module, address of the call, parser, option, and the function start (see xref.py).
"""
import importlib.util
import os
import re
import subprocess
import sys

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('pe', os.path.join(here, 'pe.py'))
assert spec is not None and spec.loader is not None
pe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pe)

PARSERS = re.compile(r'\?(Param|Value|Bool|Line|Token)@FParse@@|\?(HasHMQCommandLineOption|TryParseHMQCommandLineOption)@UHMQGameBlueprintLibrary@@')
LINE = re.compile(r'^\s*([0-9a-f]+):\s+(.*)$')
LABEL = re.compile(r'^([0-9a-f]{16}) <(.*)>:$')
LEA_RDX = re.compile(r'leaq\s+.*\(%rip\), %rdx\s+# 0x([0-9a-f]+)')
LEA_RCX = re.compile(r'leaq\s+.*\(%rip\), %rcx\s+# 0x([0-9a-f]+)')
CALL_SLOT = re.compile(r'(?:callq|jmpq)\s+\*.*# 0x([0-9a-f]+)')


def text_at(p, va):
    off = p.off(va)
    if off is None:
        return None
    w = p.wstr(off)
    if 1 <= len(w) <= 80 and all(32 <= ord(c) < 127 for c in w):
        return w
    return None


def scan(path):
    p = pe.PE(path)
    slots = {}
    for slot, _, name in p.imports():
        m = PARSERS.search(name)
        if m:
            slots[slot] = m.group(1) or m.group(2)
    exports = {va: name for name, va in p.exports()} if p.dirs[0][0] else {}
    if not slots and not exports:
        return
    # the parsers this module exports itself and calls directly (Core, HMQGame)
    own = {va: m.group(1) or m.group(2) for va, name in exports.items() for m in [PARSERS.search(name)] if m}
    proc = subprocess.Popen(['objdump', '-d', '--no-show-raw-insn', path], stdout=subprocess.PIPE, text=True, errors='replace')
    start, pad, ended = 0, True, False
    rdx = rcx = None
    assert proc.stdout is not None
    for raw in proc.stdout:
        m = LABEL.match(raw.rstrip())
        if m:
            start, pad = int(m.group(1), 16), False
            rdx = rcx = None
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
            rdx = rcx = None
        ended = text.startswith(('retq', 'jmp'))
        m = LEA_RDX.search(text)
        if m:
            rdx = int(m.group(1), 16)
            continue
        m = LEA_RCX.search(text)
        if m:
            rcx = int(m.group(1), 16)
            continue
        kind = None
        m = CALL_SLOT.search(text)
        if m and int(m.group(1), 16) in slots:
            kind = slots[int(m.group(1), 16)]
        else:
            m = re.search(r'(?:callq|jmp)\s+0x([0-9a-f]+)', text)
            if m and int(m.group(1), 16) in own:
                kind = own[int(m.group(1), 16)]
        if kind:
            # the HMQ wrappers take the option as their first argument (an FString built from rdx or rcx)
            opt = text_at(p, rdx) if rdx else None
            if opt is None and rcx:
                opt = text_at(p, rcx)
            print(f'{os.path.basename(path)}\t{addr:x}\t{kind}\t{opt or "?"}\tfn {start:x}')
            rdx = rcx = None
    proc.wait()


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    for path in sys.argv[1:]:
        scan(path)


if __name__ == '__main__':
    main()
