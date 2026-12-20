// Lists console variables and commands a UE 4.25 Win64 module registers, by static analysis:
// each TAutoConsoleVariable / FAutoConsoleVariableRef / FAutoConsoleCommand constructor call
// loads the name (rdx) and help text (r8 or r9) with RIP-relative LEAs and passes the flags
// in [rsp+20h]. Nothing in the DLL is run.
//
//   node cvars.mjs DLL...    prints: dll, name, flags, default (bool/int, when found), help
//
// ECVF flags: 0x1 Cheat (not settable from ini in shipping), 0x4 ReadOnly, 0x20 Scalability.

import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const NAME = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/

function scan(data: Uint8Array): { name: string; flags: string; def: string; help: string }[] {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const u16 = (o: number) => dv.getUint16(o, true)
  const u32 = (o: number) => dv.getUint32(o, true)
  const i32 = (o: number) => dv.getInt32(o, true)
  const peOff = u32(0x3c)
  const coff = peOff + 4
  const nsec = u16(coff + 2)
  const optsize = u16(coff + 16)
  const opt = coff + 20
  const secs: { name: string; va: number; vsize: number; rawptr: number; rawsize: number }[] = []
  for (let i = 0, sh = opt + optsize; i < nsec; i++, sh += 40) {
    let name = ''
    for (let k = 0; k < 8 && data[sh + k]; k++) name += String.fromCharCode(data[sh + k]!)
    secs.push({ name, vsize: u32(sh + 8), va: u32(sh + 12), rawsize: u32(sh + 16), rawptr: u32(sh + 20) })
  }
  const text = secs.find((s) => s.name === '.text')!
  const rvaToOff = (rva: number): number | null => {
    const s = secs.find((x) => x.va <= rva && rva < x.va + Math.max(x.vsize, x.rawsize))
    if (!s) return null
    const d = rva - s.va
    return d < s.rawsize ? s.rawptr + d : null
  }
  const wide = (rva: number): string | null => {
    const o = rvaToOff(rva)
    if (o === null || o % 2) return null
    let s = ''
    for (let k = o; k + 1 < data.length && s.length < 600; k += 2) {
      const c = data[k]! | (data[k + 1]! << 8)
      if (c === 0) return s.length >= 2 ? s : null
      if (c < 0x20 && c !== 0x0a && c !== 0x09) return null
      if (c > 0x7e) return null
      s += String.fromCharCode(c)
    }
    return null
  }
  // every RIP-relative lea reg, [rip+disp32] in .text: [offsetInText, register, targetRva]
  const leas: [number, number, number][] = []
  for (let o = text.rawptr; o < text.rawptr + text.rawsize - 7; o++) {
    const rex = data[o]!
    if ((rex === 0x48 || rex === 0x4c) && data[o + 1] === 0x8d && (data[o + 2]! & 0xc7) === 0x05) {
      const reg = ((data[o + 2]! >> 3) & 7) + (rex === 0x4c ? 8 : 0)
      const rva = text.va + (o - text.rawptr) + 7 + i32(o + 3)
      leas.push([o, reg, rva])
    }
  }
  const RDX = 2, R8 = 8, R9 = 9
  const out: { name: string; flags: string; def: string; help: string }[] = []
  const seen = new Set<string>()
  for (let i = 0; i < leas.length; i++) {
    const [o, reg, rva] = leas[i]!
    if (reg !== RDX) continue
    const name = wide(rva)
    if (!name || !NAME.test(name)) continue
    // help text loaded into r8 or r9 within 48 bytes either side, before the call
    let help: string | null = null
    for (let j = Math.max(0, i - 6); j < Math.min(leas.length, i + 7); j++) {
      const [o2, reg2, rva2] = leas[j]!
      if (j === i || Math.abs(o2 - o) > 48 || (reg2 !== R8 && reg2 !== R9)) continue
      const h = wide(rva2)
      if (h && !NAME.test(h)) help = h
    }
    if (help === null) continue
    // The game registers through IConsoleManager::RegisterConsoleVariable(Name=rdx,
    // Default=r8, Help=r9, Flags=[rsp+20h]): the flags store comes just before the name.
    let flags = '?'
    for (let k = o - 8; k > o - 32; k--) {
      if (data[k] === 0xcc && data[k + 1] === 0xcc) break
      if (data[k] === 0xc7 && data[k + 1] === 0x44 && data[k + 2] === 0x24 && data[k + 3] === 0x20) {
        flags = `0x${u32(k + 4).toString(16)}`
        break
      }
      if (data[k] === 0x83 && data[k + 1] === 0x64 && data[k + 2] === 0x24 && data[k + 3] === 0x20 && data[k + 4] === 0) {
        flags = '0x0'
        break
      }
    }
    // default value in r8 for bool/int variables: xor r8d,r8d | mov r8b,imm8 | mov r8d,imm32
    let def = ''
    for (let k = o - 3; k > o - 32; k--) {
      if (data[k] === 0xcc && data[k + 1] === 0xcc) break
      if (data[k] === 0x45 && data[k + 1] === 0x33 && data[k + 2] === 0xc0) { def = '0'; break }
      if (data[k] === 0x41 && data[k + 1] === 0xb0) { def = String(data[k + 2]); break }
      if (data[k] === 0x41 && data[k + 1] === 0xb8) { def = String(i32(k + 2)); break }
    }
    const key = `${name}\t${help}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ name, flags, def, help: help.replace(/\s+/g, ' ').trim() })
  }
  return out
}

for (const dll of process.argv.slice(2)) {
  for (const c of scan(new Uint8Array(readFileSync(dll)))) console.log(`${basename(dll)}\t${c.name}\t${c.flags}\t${c.def}\t${c.help}`)
}
