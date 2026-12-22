#!/bin/sh
# Disassembles one function of a game DLL, read-only, with imports and strings annotated.
#
#   sh fn.sh DLL SYMBOL            an exported symbol, e.g. '?GetRestartBiome@UBiomeManager@@QEBA?AW4EBiome@@XZ'
#   sh fn.sh DLL 0xSTART [BYTES]   from an address (a function the DLL doesn't export), BYTES default 0x600
#
# Output stops at the first int3 (MSVC pads between functions with int3). Set ALL=1 to keep going.
# Needs objdump (Xcode command line tools: llvm-objdump) and python3.
set -eu
dll=$1
what=$2
here=$(dirname "$0")
case $what in
  0x*)
    len=${3:-0x600}
    stop=$(printf '0x%x' $((what + len)))
    objdump -d --no-show-raw-insn --start-address="$what" --stop-address="$stop" "$dll" ;;
  *)
    objdump -d --no-show-raw-insn --disassemble-symbols="$what" "$dll" ;;
esac | awk -v all="${ALL:-0}" '
  /^Disassembly of section/ || /file format/ || /^$/ { next }
  /int3$/ { if (all != 1 && started) exit; next }
  { started = 1; print }' | python3 -I "$here/pe.py" "$dll" annotate
