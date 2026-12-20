// Reads UE 4.25 reflection data (structs, enums, class properties) out of a Win64
// module (Returnal-Returnal-Win64-Shipping.dll) and derives the save schema.
// Static analysis of the bytes only: nothing in the DLL is run.

import type { Field, Schema } from '../save/editor'

const TYPES = [
  'Byte', 'Int8', 'Int16', 'Int', 'Int64', 'UInt16', 'UInt32', 'UInt64', 'UnsizedInt', 'UnsizedUInt', 'Float',
  'Double', 'Bool', 'SoftClass', 'WeakObject', 'LazyObject', 'SoftObject', 'Class', 'Object', 'Interface', 'Name',
  'Str', 'Array', 'Map', 'Set', 'Struct', 'Delegate', 'InlineMulticastDelegate', 'SparseMulticastDelegate', 'Text',
  'Enum', 'FieldPath',
]

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/
const LOOSE = /^[A-Za-z_][A-Za-z0-9_:]*$/

export interface ReflectedProp {
  name: string | null
  type: string
  flags?: string
  dim?: number
  struct?: string | null
  enum?: string
  inner?: ReflectedProp
  key?: ReflectedProp
  value?: ReflectedProp
  underlying?: string
  error?: string
}

export interface Reflection {
  structs: Record<string, { super: string | null; sizeof: number; props: ReflectedProp[] }>
  enums: Record<string, [string, number][]>
  classes: Record<string, { props: ReflectedProp[] }>
}

interface Section { name: string; va: number; vsize: number; rawptr: number; rawsize: number }

export function reflect(data: Uint8Array): Reflection {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const u16 = (o: number) => dv.getUint16(o, true)
  const u32 = (o: number) => dv.getUint32(o, true)
  const i32 = (o: number) => dv.getInt32(o, true)
  // pointers stay well under 2^53, so a plain number is exact
  const q = (o: number) => dv.getUint32(o, true) + dv.getUint32(o + 4, true) * 2 ** 32

  const peOff = u32(0x3c)
  if (u32(peOff) !== 0x4550) throw new Error('Not a Windows PE file')
  const coff = peOff + 4
  const nsec = u16(coff + 2)
  const optsize = u16(coff + 16)
  const opt = coff + 20
  if (u16(opt) !== 0x20b) throw new Error('Not a 64-bit PE file')
  const IB = q(opt + 24)
  const secs: Section[] = []
  for (let i = 0, sh = opt + optsize; i < nsec; i++, sh += 40) {
    let name = ''
    for (let k = 0; k < 8 && data[sh + k]; k++) name += String.fromCharCode(data[sh + k]!)
    secs.push({ name, vsize: u32(sh + 8), va: u32(sh + 12), rawsize: u32(sh + 16), rawptr: u32(sh + 20) })
  }
  const SEC = new Map(secs.map((s) => [s.name, s]))
  if (!SEC.has('.rdata') || !SEC.has('.data')) throw new Error('No .rdata/.data sections')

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
  const inDataish = (v: number) => {
    const n = secOf(v)?.name
    return n === '.rdata' || n === '.data'
  }

  const cstr = (v: number, loose = false, maxlen = 200): string | null => {
    if (!v) return null
    const o = off(v)
    if (o === null) return null
    let e = o
    const lim = Math.min(o + maxlen, data.length)
    while (e < lim && data[e] !== 0) e++
    if (e >= lim || e === o) return null
    let s = ''
    for (let k = o; k < e; k++) s += String.fromCharCode(data[k]!)
    return (loose ? LOOSE : IDENT).test(s) ? s : null
  }

  // every FStructParams in .rdata/.data
  const structsByVa = new Map<number, { name: string; sizeof: number; parr: number; n: number; sup: number }>()
  for (const sname of ['.rdata', '.data']) {
    const s = SEC.get(sname)!
    for (let o = s.rawptr; o < s.rawptr + s.rawsize - 72; o += 8) {
      const alignof = q(o + 40)
      const sizeof = q(o + 32)
      if (![1, 2, 4, 8, 16].includes(alignof) || !(sizeof > 0 && sizeof < 1 << 20)) continue
      if (!inText(q(o))) continue
      const sup = q(o + 8)
      const ops = q(o + 16)
      if ((sup && !inText(sup)) || (ops && !inText(ops))) continue
      const n = i32(o + 56)
      if (!(n >= 0 && n < 3000)) continue
      const parr = q(o + 48)
      if (n && !inDataish(parr)) continue
      const name = cstr(q(o + 24))
      if (!name) continue
      structsByVa.set(IB + s.va + (o - s.rawptr), { name, sizeof, parr, n, sup })
    }
  }

  // RIP-relative lea/mov targets near the start of a function, following one jmp thunk
  const leaTargets = (fva: number, limit = 160, depth = 0): number[] => {
    const o = off(fva)
    if (o === null) return []
    const len = Math.min(limit, data.length - o)
    if (data[o] === 0xe9 && depth < 2) return leaTargets(fva + 5 + i32(o + 1), limit, depth + 1)
    const out: number[] = []
    for (let i = 0; i < len - 7; i++) {
      const b0 = data[o + i]!
      const b1 = data[o + i + 1]!
      const b2 = data[o + i + 2]!
      if ((b0 === 0x48 || b0 === 0x4c) && (b1 === 0x8d || b1 === 0x8b) && (b2 & 0xc7) === 0x05) {
        out.push(fva + i + 7 + i32(o + i + 3))
      }
    }
    return out
  }

  const structFromFunc = (fva: number): string | null => {
    for (const t of leaTargets(fva)) {
      const s = structsByVa.get(t)
      if (s) return s.name
    }
    return null
  }

  const enumCache = new Map<number, { name: string; values: [string, number][] } | null>()
  const enumFromFunc = (fva: number) => {
    if (enumCache.has(fva)) return enumCache.get(fva)!
    let res: { name: string; values: [string, number][] } | null = null
    for (const t of leaTargets(fva, 400)) {
      const o = off(t)
      if (o === null || !inDataish(t)) continue
      let namep: number, enp: number, num: number
      try {
        namep = q(o + 16)
        enp = q(o + 32)
        num = i32(o + 40)
      } catch {
        continue
      }
      const name = cstr(namep)
      if (!name || !(num > 0 && num < 2000) || !inDataish(enp)) continue
      const eo = off(enp)
      if (eo === null) continue
      const values: [string, number][] = []
      let ok = true
      for (let k = 0; k < num; k++) {
        const s = cstr(q(eo + 16 * k), true)
        if (s === null) {
          ok = false
          break
        }
        values.push([s, Number(dv.getBigInt64(eo + 16 * k + 8, true))])
      }
      if (ok) {
        res = { name, values }
        break
      }
    }
    enumCache.set(fva, res)
    return res
  }

  const enums: Reflection['enums'] = {}

  const readProp = (pva: number): ReflectedProp => {
    const o = off(pva)
    if (o === null) throw new Error(`property params at 0x${pva.toString(16)} are outside the file`)
    const t = data[o + 24]! & 0x1f // 0x20 marks native bools
    const p: ReflectedProp = {
      name: cstr(q(o)),
      type: TYPES[t] ?? `?${t}`,
      flags: `0x${dv.getBigUint64(o + 16, true).toString(16)}`,
      dim: i32(o + 32),
    }
    if (p.type === 'Struct') {
      p.struct = structFromFunc(q(o + 40))
    } else if (p.type === 'Enum' || p.type === 'Byte') {
      const f = q(o + 40)
      if (f && inText(f)) {
        const e = enumFromFunc(f)
        if (e) {
          p.enum = e.name
          enums[e.name] = e.values
        }
      }
    }
    return p
  }

  // generated property arrays list a container before its inner/key/value/underlying
  // props, and a type's members in reverse declaration order
  const build = (parr: number, n: number): ReflectedProp[] => {
    const base = off(parr)
    if (base === null) throw new Error(`property array at 0x${parr.toString(16)} is outside the file`)
    const ptrs = Array.from({ length: n }, (_, k) => q(base + 8 * k))
    const one = (i: number): [ReflectedProp, number] => {
      const p = readProp(ptrs[i]!)
      i++
      if ((p.type === 'Array' || p.type === 'Set') && i < n) {
        ;[p.inner, i] = one(i)
      } else if (p.type === 'Map' && i + 1 < n) {
        ;[p.key, i] = one(i)
        ;[p.value, i] = one(i)
      } else if (p.type === 'Enum' && i < n) {
        const [u, j] = one(i)
        p.underlying = u.type
        i = j
      }
      return [p, i]
    }
    const props: ReflectedProp[] = []
    for (let i = 0; i < n;) {
      const [p, j] = one(i)
      props.push(p)
      i = j
    }
    return props.reverse()
  }

  const out: Reflection = { structs: {}, enums, classes: {} }
  for (const s of structsByVa.values()) {
    let props: ReflectedProp[]
    try {
      props = s.n ? build(s.parr, s.n) : []
    } catch (e) {
      props = [{ error: String(e) } as ReflectedProp]
    }
    out.structs[s.name] = { super: s.sup ? structFromFunc(s.sup) : null, sizeof: s.sizeof, props }
  }

  // FClassParams; the class name is a UTF-16 literal reached from its StaticClass()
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
        const len = Math.min(200, data.length - o)
        if (data[o] === 0xe9) {
          next.push(f + 5 + i32(o + 1))
          continue
        }
        for (let i = 0; i < len - 5; i++) {
          if (data[o + i] === 0xe8 || data[o + i] === 0xe9) next.push(f + i + 5 + i32(o + i + 1))
        }
        for (const t of leaTargets(f, 200)) {
          const nm = utf16Ident(t)
          if (nm && nm !== 'Script') return nm
        }
      }
      todo = next
    }
    return null
  }

  for (const sname of ['.rdata', '.data']) {
    const s = SEC.get(sname)!
    for (let o = s.rawptr; o < s.rawptr + s.rawsize - 80; o += 8) {
      const noreg = q(o)
      if (!inText(noreg)) continue
      const cfg = q(o + 8)
      if (cfg && cstr(cfg) === null) continue
      if (!inDataish(q(o + 16))) continue
      const ndeps = i32(o + 56)
      const nfuncs = i32(o + 60)
      const nprops = i32(o + 64)
      const nifaces = i32(o + 68)
      if (!(nprops >= 0 && nprops < 3000 && nfuncs >= 0 && nfuncs < 5000 && ndeps >= 0 && ndeps < 100 && nifaces >= 0 && nifaces < 50)) continue
      const parr = q(o + 40)
      if (nprops && !inDataish(parr)) continue
      let props: ReflectedProp[]
      try {
        props = nprops ? build(parr, nprops) : []
      } catch (e) {
        props = [{ error: String(e) } as ReflectedProp]
      }
      const name = className(noreg) ?? `class@0x${(IB + s.va + (o - s.rawptr)).toString(16)}`
      out.classes[name] = { props }
    }
  }
  return out
}

// ------------------------------------------------------------------ save schema

const ROOTS = ['TouristSaveGame', 'SusResSaveGame', 'SusResValidSaveGame']
/** CoreUObject structs this module's scan cannot resolve, named by the field that uses them. */
const NATIVE_BY_FIELD: Record<string, string> = {
  TimeStamp: 'DateTime', LastClarityChangeTime: 'DateTime', ResumePointCreationTime: 'DateTime',
  RoomRelativeLocation: 'Vector', RelativeLocation: 'Vector', CorpseLocation: 'Vector',
  SafeLocation: 'Vector', SafeRotation: 'Rotator',
}
/** Enums the save indexes by without naming them in a property type. */
const EXTRA_ENUMS = ['EInventoryKeyType', 'EShopCurrencyType', 'ECollectibleType']

export function saveSchema(full: Reflection): Schema {
  for (const r of ROOTS) if (!full.classes[r]) throw new Error(`${r} not found: is this Returnal-Returnal-Win64-Shipping.dll?`)
  const out: Schema = { classes: {}, structs: {}, enums: {} }
  const todo: string[] = []
  const visit = (p: ReflectedProp): void => {
    if (p.type === 'Struct') {
      const s = p.struct || NATIVE_BY_FIELD[p.name ?? '']
      if (s) {
        p.struct = s
        if (full.structs[s] && !out.structs[s]) todo.push(s)
      }
    }
    if (p.enum) out.enums[p.enum] = (full.enums[p.enum] ?? []).map((v) => v[0])
    for (const k of ['inner', 'key', 'value'] as const) if (p[k]) visit(p[k])
  }
  const clean = (p: ReflectedProp): Field => {
    const c = { name: p.name, type: p.type } as Field & { struct?: string | null }
    if ('struct' in p) c.struct = p.struct
    if ('enum' in p) c.enum = p.enum
    if ('underlying' in p) c.underlying = p.underlying
    for (const k of ['inner', 'key', 'value'] as const) if (p[k]) c[k] = clean(p[k])
    return c as Field
  }
  for (const r of ROOTS) {
    const props = full.classes[r]!.props.filter((p) => !p.type.includes('Delegate'))
    props.forEach(visit)
    out.classes[r] = props.map(clean)
  }
  while (todo.length) {
    const s = todo.pop()!
    if (out.structs[s]) continue
    const props = full.structs[s]!.props
    props.forEach(visit)
    out.structs[s] = props.map(clean)
  }
  for (const e of EXTRA_ENUMS) out.enums[e] = (full.enums[e] ?? []).map((v) => v[0])
  return out
}

/** Stable JSON: keys sorted, one-space indent, trailing newline. */
export function sortedJson(v: unknown): string {
  const sort = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(sort)
    if (x && typeof x === 'object') {
      return Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort((x as Record<string, unknown>)[k])]))
    }
    return x
  }
  return `${JSON.stringify(sort(v), null, 1)}\n`
}
