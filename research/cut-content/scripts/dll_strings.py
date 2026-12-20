"""Print printable ASCII and UTF-16LE strings (min length 4) from binaries, one per line,
prefixed with the encoding: 'a' for ASCII, 'w' for UTF-16LE. Read-only.

    python3 -I dll_strings.py FILE... > strings.txt
"""
import re
import sys

ASCII = re.compile(rb"[\x20-\x7e]{4,}")
WIDE = re.compile(rb"(?:[\x20-\x7e]\x00){4,}")

for path in sys.argv[1:]:
    data = open(path, "rb").read()
    name = path.rsplit("/", 1)[-1]
    for m in ASCII.finditer(data):
        print(f"{name}\ta\t{m.start():x}\t{m.group().decode()}")
    for m in WIDE.finditer(data):
        print(f"{name}\tw\t{m.start():x}\t{m.group().decode('utf-16-le')}")
