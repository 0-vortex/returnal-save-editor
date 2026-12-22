#!/usr/bin/env python3
"""Follows a Blueprint event through its ubergraph and prints the statements it can reach.

    python3 -I bp-trace.py DUMP.txt [EventOrFunction ...] [--all] [--raw] [--max N]

DUMP.txt is the asset reader's listing with --bytecode. With no name, every event stub of the
package is traced (a stub is a function whose script only calls ExecuteUbergraph_<X>(offset)).
A name that is not a stub is traced as a function of its own.

Control flow as the listing prints it:
  goto mN                      jump
  if !(c) goto mN              both ways are followed
  push flow mN ... pop flow    a sequence: mN runs after the current branch ends
  LatentActionInfo{mN, ...}    a latent node (Delay and the like): mN runs when it completes
Statements are printed once, in the order a run would meet them when every condition holds, then
the branches not taken. Without --raw, arithmetic, conversions and array bookkeeping are left
out; --all keeps debug prints too.
"""
import re
import sys

STMT = re.compile(r'^    m *(\d+) d *\d+  (.*)$')
EXPORT = re.compile(r'^== Export \d+: (.+?) \(Function\)')
NOISE = re.compile(
    r'^(Temp_|CallFunc_(Add|Subtract|Multiply|Divide|Less|Greater|LessEqual|GreaterEqual|EqualEqual|NotEqual|Not_PreBool|'
    r'BooleanAND|BooleanOR|Array_Length|Array_Get|Array_LastIndex|Len|Conv_|MakeLiteral|GetValidValue|Max|Min|Select|IsValid)'
    r'|K2Node_(DynamicCast|SwitchEnum|SwitchName|SwitchInteger|MakeArray|Select)|Default__KismetArrayLibrary\.Array_(Get|Length))')
DEBUG = re.compile(r'^(PrintString|PrintWarning|PrintText)\(')


def functions(path):
    out, name = {}, None
    for line in open(path, errors='replace'):
        m = EXPORT.match(line)
        if m:
            name = m.group(1)
            out[name] = {}
            continue
        m = STMT.match(line.rstrip('\n'))
        if m and name:
            out[name][int(m.group(1))] = m.group(2)
    return out


def trace(code, entry, limit):
    order, seen = [], set()
    addresses = sorted(code)
    following = {a: b for a, b in zip(addresses, addresses[1:])}
    pending = [entry]
    while pending and len(order) < limit:
        at = pending.pop()
        while at is not None and at not in seen and at in code and len(order) < limit:
            seen.add(at)
            text = code[at]
            order.append((at, text))
            later = [int(x) for x in re.findall(r'LatentActionInfo\{m(\d+)', text)]
            m = re.match(r'push flow m(\d+)$', text)
            if m:
                later.append(int(m.group(1)))
            for target in later:
                pending.insert(0, target)
            m = re.match(r'goto m(\d+)$', text)
            if m:
                at = int(m.group(1))
                continue
            m = re.match(r'if !\(.*\) goto m(\d+)$', text)
            if m:
                pending.insert(0, int(m.group(1)))
                at = following.get(at)
                continue
            if text == 'pop flow' or text.startswith(('return', 'end of script', 'goto computed')):
                at = None
                continue
            at = following.get(at)
    return order


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    raw, keep_debug = '--raw' in sys.argv, '--all' in sys.argv
    limit = 400
    if '--max' in sys.argv:
        limit = int(sys.argv[sys.argv.index('--max') + 1])
        args = [a for a in args if a != str(limit)]
    if not args:
        raise SystemExit(__doc__)
    fns = functions(args[0])
    uber = next((n for n in fns if n.startswith('ExecuteUbergraph_')), None)
    stubs = {}
    for name, code in fns.items():
        for text in code.values():
            m = re.match(r'ExecuteUbergraph_\w+\((\d+)\)$', text)
            if m and uber:
                stubs[name] = int(m.group(1))
    wanted = args[1:] or sorted(stubs, key=lambda n: stubs[n])
    for name in wanted:
        if name in stubs:
            code, entry, where = fns[uber], stubs[name], f'{uber} m {stubs[name]}'
        elif name in fns:
            code, entry, where = fns[name], min(fns[name]), name
        else:
            print(f'== {name}: not in the dump')
            continue
        steps = trace(code, entry, limit)
        print(f'== {name}  ({where}, {len(steps)} statements)')
        for at, text in steps:
            if not raw:
                if text in ('pop flow',) or text.startswith(('push flow', 'goto m', 'return', 'end of script')):
                    continue
                if NOISE.match(text) and 'Concat_StrStr' not in text and '"' not in text:
                    continue
                if DEBUG.match(text) and not keep_debug:
                    continue
            print(f'  {at}: {text}')


if __name__ == '__main__':
    main()
