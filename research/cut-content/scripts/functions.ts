// Lists the UFunctions of every reflected class in a UE 4.25 Win64 module, with their
// EFunctionFlags and parameters, by static analysis of the DLL bytes (nothing is run).
// Same approach and struct layouts as src/lib/game/reflect.ts, which reads properties only.
//
//   node functions.mjs OUT.json DLL...
//
// Exec functions (FUNC_Exec, 0x200) are the ones the console can call, on the player
// controller, its pawn, HUD, cheat manager, game mode or game instance.

import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'

const TYPES = [
  'Byte', 'Int8', 'Int16', 'Int', 'Int64', 'UInt16', 'UInt32', 'UInt64', 'UnsizedInt', 'UnsizedUInt', 'Float',
  'Double', 'Bool', 'SoftClass', 'WeakObject', 'LazyObject', 'SoftObject', 'Class', 'Object', 'Interface', 'Name',
  'Str', 'Array', 'Map', 'Set', 'Struct', 'Delegate', 'InlineMulticastDelegate', 'SparseMulticastDelegate', 'Text',
  'Enum', 'FieldPath',
]
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/

const FUNC_FLAGS: [number, string][] = [
  [0x200, 'Exec'], [0x400, 'Native'], [0x800, 'Event'], [0x40, 'Net'], [0x200000, 'NetServer'],
  [0x1000000, 'NetClient'], [0x4000, 'NetMulticast'], [0x2000, 'Static'], [0x4000000, 'BlueprintCallable'],
  [0x8000000, 'BlueprintEvent'], [0x10000000, 'BlueprintPure'], [0x20000000, 'EditorOnly'],
]

interface Param { name: string | null; type: string; out: boolean; ret: boolean }
interface Fn { name: string; flags: string[]; rawFlags: string; params: Param[] }

interface Cls { config: string | null; classFlags: string; functions: Fn[] }

function scan(data: Uint8Array): Record<string, Cls> {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const u16 = (o: number) => dv.getUint16(o, true)
  const u32 = (o: number) => dv.getUint32(o, true)
  const i32 = (o: number) => dv.getInt32(o, true)
  const q = (o: number) => dv.getUint32(o, true) + dv.getUint32(o + 4, true) * 2 ** 32
  const peOff = u32(0x3c)
  const coff = peOff + 4
  const nsec = u16(coff + 2)
  const optsize = u16(coff + 16)
  const opt = coff + 20
  const IB = q(opt + 24)
  const secs: { name: string; va: number; vsize: number; rawptr: number; rawsize: number }[] = []
  for (let i = 0, sh = opt + optsize; i < nsec; i++, sh += 40) {
    let name = ''
    for (let k = 0; k < 8 && data[sh + k]; k++) name += String.fromCharCode(data[sh + k]!)
    secs.push({ name, vsize: u32(sh + 8), va: u32(sh + 12), rawsize: u32(sh + 16), rawptr: u32(sh + 20) })
  }
  const SEC = new Map(secs.map((s) => [s.name, s]))
  const secOf = (v: number) => {
    const rva = v - IB
    return secs.find((s) => s.va <= rva && rva < s.va + Math.max(s.vsize, s.rawsize))
  }
  const off = (v: number): number | null => {
    const s = secOf(v)
    if (!s) return null
    const d = v - IB - s.va
    return d < s.rawsize ? s.rawptr + d : null
  }
  const inText = (v: number) => secOf(v)?.name === '.text'
  const inDataish = (v: number) => ['.rdata', '.data'].includes(secOf(v)?.name ?? '')
  const cstr = (v: number): string | null => {
    if (!v) return null
    const o = off(v)
    if (o === null) return null
    let e = o
    while (e < data.length && data[e] !== 0 && e - o < 200) e++
    let s = ''
    for (let k = o; k < e; k++) s += String.fromCharCode(data[k]!)
    return IDENT.test(s) ? s : null
  }
  const leaTargets = (fva: number, limit = 160, depth = 0): number[] => {
    const o = off(fva)
    if (o === null) return []
    if (data[o] === 0xe9 && depth < 2) return leaTargets(fva + 5 + i32(o + 1), limit, depth + 1)
    const out: number[] = []
    const len = Math.min(limit, data.length - o)
    for (let i = 0; i < len - 7; i++) {
      const b0 = data[o + i]!, b1 = data[o + i + 1]!, b2 = data[o + i + 2]!
      if ((b0 === 0x48 || b0 === 0x4c) && (b1 === 0x8d || b1 === 0x8b) && (b2 & 0xc7) === 0x05) out.push(fva + i + 7 + i32(o + i + 3))
    }
    return out
  }
  const utf16Ident = (v: number): string | null => {
    const o = off(v)
    if (o === null) return null
    let e = o
    while (e + 1 < data.length && !(data[e] === 0 && data[e + 1] === 0) && e - o < 200) e += 2
    let s = ''
    for (let k = o; k < e; k += 2) s += String.fromCharCode(data[k]! | (data[k + 1]! << 8))
    return IDENT.test(s) ? s : null
  }
  const className = (noreg: number): string | null => {
    const seen = new Set<number>()
    let todo = [noreg]
    for (let round = 0; round < 4; round++) {
      const next: number[] = []
      for (const f of todo) {
        if (seen.has(f) || !inText(f)) continue
        seen.add(f)
        const o = off(f)!
        if (data[o] === 0xe9) {
          next.push(f + 5 + i32(o + 1))
          continue
        }
        const len = Math.min(200, data.length - o)
        for (let i = 0; i < len - 5; i++) if (data[o + i] === 0xe8 || data[o + i] === 0xe9) next.push(f + i + 5 + i32(o + i + 1))
        for (const t of leaTargets(f, 200)) {
          const nm = utf16Ident(t)
          if (nm && nm !== 'Script') return nm
        }
      }
      todo = next
    }
    return null
  }
  // FFunctionParams: Outer, Super, Name, OwningClassName, DelegateName, StructureSize,
  // PropertyArray, NumProperties(i32), ObjectFlags(u32), FunctionFlags(u32), RPCId, RPCResponseId
  const funcParams = (create: number, name: string): number | null => {
    for (const t of leaTargets(create, 200)) {
      const o = off(t)
      if (o === null || !inDataish(t)) continue
      if (cstr(q(o + 16)) === name && inText(q(o))) return o
    }
    return null
  }
  const params = (parr: number, n: number): Param[] => {
    const base = off(parr)
    if (base === null || !n) return []
    const out: Param[] = []
    for (let k = 0; k < n; k++) {
      const po = off(q(base + 8 * k))
      if (po === null) continue
      const pflags = dv.getBigUint64(po + 16, true)
      const t = data[po + 24]! & 0x1f
      out.push({
        name: cstr(q(po)),
        type: TYPES[t] ?? `?${t}`,
        out: (pflags & 0x100n) !== 0n,
        ret: (pflags & 0x400n) !== 0n,
      })
    }
    return out.reverse()
  }
  const out: Record<string, Cls> = {}
  for (const sname of ['.rdata', '.data']) {
    const s = SEC.get(sname)
    if (!s) continue
    for (let o = s.rawptr; o < s.rawptr + s.rawsize - 80; o += 8) {
      const noreg = q(o)
      if (!inText(noreg)) continue
      const cfg = q(o + 8)
      if (cfg && cstr(cfg) === null) continue
      if (!inDataish(q(o + 16))) continue
      const ndeps = i32(o + 56), nfuncs = i32(o + 60), nprops = i32(o + 64), nifaces = i32(o + 68)
      if (!(nprops >= 0 && nprops < 3000 && nfuncs >= 0 && nfuncs < 5000 && ndeps >= 0 && ndeps < 100 && nifaces >= 0 && nifaces < 50)) continue
      const farr = nfuncs ? off(q(o + 32)) : 0
      if (farr === null || (nfuncs && !inDataish(q(o + 32)))) continue
      const fns: Fn[] = []
      let ok = true
      for (let k = 0; k < nfuncs; k++) {
        const create = q(farr + 16 * k)
        const name = cstr(q(farr + 16 * k + 8))
        if (!inText(create) || !name) {
          ok = false
          break
        }
        const fp = funcParams(create, name)
        const raw = fp === null ? 0 : u32(fp + 64)
        fns.push({
          name,
          flags: FUNC_FLAGS.filter(([b]) => raw & b).map(([, n]) => n),
          rawFlags: fp === null ? '?' : `0x${raw.toString(16)}`,
          params: fp === null ? [] : params(q(fp + 48), i32(fp + 56)),
        })
      }
      if (!ok) continue
      const cname = className(noreg) ?? `class@0x${(IB + s.va + (o - s.rawptr)).toString(16)}`
      out[cname] = { config: cfg ? cstr(cfg) : null, classFlags: `0x${u32(o + 72).toString(16)}`, functions: fns }
    }
  }
  return out
}

const [outPath, ...dlls] = process.argv.slice(2)
if (!outPath || !dlls.length) throw new Error('usage: functions OUT.json DLL...')
const all: Record<string, Record<string, Cls>> = {}
for (const dll of dlls) all[basename(dll)] = scan(new Uint8Array(readFileSync(dll)))
writeFileSync(outPath, JSON.stringify(all, null, 1))
for (const [dll, classes] of Object.entries(all)) {
  const n = Object.values(classes).reduce((a, c) => a + c.functions.length, 0)
  console.log(`${dll}: ${Object.keys(classes).length} classes, ${n} functions`)
}
