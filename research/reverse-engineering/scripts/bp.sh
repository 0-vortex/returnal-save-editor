#!/bin/sh
# Prints one Blueprint function's bytecode from an asset dump (uasset.mjs --bytecode), one
# statement per line as "<offset in memory>: <statement>". Read-only.
#
#   sh bp.sh DUMP.txt FunctionName [max columns]
f=$1; name=$2; cols=${3:-230}
[ -f "$f" ] && [ -n "$name" ] || { echo "usage: sh bp.sh DUMP.txt FunctionName [max columns]" >&2; exit 2; }
n=$(awk -v nm="$name" 'NR>7 && $0 ~ "^== Export [0-9]+: " nm " \\(Function\\)"{print NR; exit}' "$f")
[ -z "$n" ] && { echo "no function $name in $f" >&2; exit 1; }
awk -v n="$n" 'NR>n && /^== Export/{exit} NR>=n' "$f" | /usr/bin/grep -E '^== Export|^    m *[0-9]+ d' | sed -E 's/^    m *([0-9]+) d *[0-9]+  /\1: /' | cut -c1-"$cols"
