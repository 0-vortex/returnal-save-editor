// Lossless reader/writer for Returnal (UE 4.25) save files.
// Format: standard UE4 GVAS SaveGame with magic "SAVE" instead of "GVAS".
// The model is plain JSON-safe data so it can be edited, stored and diffed; sizes
// are recomputed on write. Anything not understood is kept as raw hex, so every
// file round-trips byte for byte.

import { type FStr, Reader, Writer, str } from './bytes'

export type { FStr } from './bytes'

/** int64/uint64 are decimal strings; non-finite floats are 'NaN' | 'Infinity' | '-Infinity'. */
export type Num = number | string

export interface SoftPath {
  path: FStr
  sub: FStr
}

export type Value =
  | number
  | string
  | null
  | { u16: string }
  | SoftPath
  | { props: Prop[] }
  | { guid: string }
  | { tags: FStr[] }
  | { bytes: string }
  | Value[]

/** Inner element tag of an ArrayProperty of structs. */
export interface InnerTag {
  name: string
  type: string
  index?: number
  struct: string
  sguid: string
  pguid?: string
}

export interface Prop {
  name: string
  type: string
  index?: number
  /** StructProperty: struct type and GUID (hex, zero for C++ structs) */
  struct?: string
  sguid?: string
  /** ByteProperty / EnumProperty: enum type name, 'None' for plain bytes */
  enum?: string
  /** ArrayProperty / SetProperty element type */
  inner?: string
  /** MapProperty key and value types */
  ktype?: string
  vtype?: string
  pguid?: string
  itag?: InnerTag
  value?: Value
  /** body kept verbatim when it could not be parsed */
  raw?: string
  /** a wrong size the file declared for this struct (hand-edited saves); writing uses the real one */
  sizeWas?: number
}

export interface Header {
  magic: string
  saveVersion: number
  packageVersion: number
  engine: { major: number; minor: number; patch: number; changelist: number; branch: FStr }
  customVersionFormat: number
  customVersions: { guid: string; version: number }[]
  saveClass: FStr
}

export interface Save {
  header: Header
  props: Prop[]
  /** bytes after the final 'None', hex */
  tail: string
  /** set when the file was hand-edited and only reads the way the game reads it:
   *  what was off. Writing such a save produces a well-formed file. */
  repairs?: string[]
}

type Part = 'f32' | 'u8' | 'i32' | 'i64'

const NATIVE: Record<string, Part[]> = {
  Vector: ['f32', 'f32', 'f32'],
  Vector2D: ['f32', 'f32'],
  Vector4: ['f32', 'f32', 'f32', 'f32'],
  Rotator: ['f32', 'f32', 'f32'],
  Quat: ['f32', 'f32', 'f32', 'f32'],
  LinearColor: ['f32', 'f32', 'f32', 'f32'],
  Color: ['u8', 'u8', 'u8', 'u8'],
  IntPoint: ['i32', 'i32'],
  IntVector: ['i32', 'i32', 'i32'],
  DateTime: ['i64'],
  Timespan: ['i64'],
  FrameNumber: ['i32'],
}

const STRINGISH = new Set([
  'StrProperty', 'NameProperty', 'EnumProperty', 'ObjectProperty', 'ClassProperty',
  'WeakObjectProperty', 'LazyObjectProperty',
])

function plain(s: FStr, what: string): string {
  if (typeof s !== 'string') throw new Error(`${what}: expected an ANSI string, got ${JSON.stringify(s)}`)
  return s
}

const float = (v: number): Num => (Number.isFinite(v) ? v : String(v))
const toNumber = (v: Value): number => (typeof v === 'string' ? Number(v) : (v as number))

// ------------------------------------------------------------------ reading

function readHeader(r: Reader): Header {
  const magic = String.fromCharCode(...r.bytes(4))
  const saveVersion = r.i32()
  const packageVersion = r.i32()
  const engine = { major: r.u16(), minor: r.u16(), patch: r.u16(), changelist: r.u32(), branch: r.fstr() }
  const customVersionFormat = r.i32()
  const n = r.i32()
  const customVersions = []
  for (let i = 0; i < n; i++) customVersions.push({ guid: r.hex(16), version: r.i32() })
  return { magic, saveVersion, packageVersion, engine, customVersionFormat, customVersions, saveClass: r.fstr() }
}

export function readProps(r: Reader): Prop[] {
  const props: Prop[] = []
  for (;;) {
    const at = r.pos
    let nameRaw: FStr
    try {
      nameRaw = r.fstr()
    } catch (e) {
      // the game stops reading a field list when the file runs out
      if (!r.lenient) throw e
      r.repairs.push(`field list cut off at byte ${at}: ended there`)
      r.pos = r.buf.length
      return props
    }
    if (nameRaw === null || nameRaw === 'None') return props
    const name = plain(nameRaw, 'property name')
    const type = plain(r.fstr(), `${name} type`)
    const size = r.i32()
    const index = r.i32()
    const p: Prop = { name, type }
    if (index) p.index = index
    if (type === 'StructProperty') {
      p.struct = plain(r.fstr(), `${name} struct`)
      p.sguid = r.hex(16)
    } else if (type === 'BoolProperty') {
      p.value = r.u8()
    } else if (type === 'ByteProperty' || type === 'EnumProperty') {
      p.enum = plain(r.fstr(), `${name} enum`)
    } else if (type === 'ArrayProperty' || type === 'SetProperty') {
      p.inner = plain(r.fstr(), `${name} inner`)
    } else if (type === 'MapProperty') {
      p.ktype = plain(r.fstr(), `${name} key`)
      p.vtype = plain(r.fstr(), `${name} value`)
    }
    if (r.u8()) p.pguid = r.hex(16)
    const start = r.pos
    if (type !== 'BoolProperty') {
      try {
        p.value = readValue(r, p, size)
        if (r.pos !== start + size) {
          // A struct that reads cleanly up to its 'None' is all the game itself goes by: Unreal
          // ignores a stale size there, and hand-edited saves have them. Keep the parse, note it.
          const list = p.value !== null && typeof p.value === 'object' && !Array.isArray(p.value) && 'props' in p.value
          if (type === 'StructProperty' && list) p.sizeWas = size
          else throw new Error(`${name}: read ${r.pos - start} of ${size} bytes`)
        }
      } catch {
        r.pos = start
        delete p.value
        delete p.itag
        p.raw = r.hex(size)
      }
    }
    props.push(p)
  }
}

/** A struct value with nothing set, in the shape readStruct gives that struct. */
export function blankStruct(struct: string): Value {
  const parts = NATIVE[struct]
  if (parts) return parts.map((t) => (t === 'i64' ? '0' : 0))
  if (struct === 'Guid') return { guid: '0'.repeat(32) }
  if (struct === 'GameplayTagContainer') return { tags: [] }
  if (struct === 'SoftObjectPath' || struct === 'SoftClassPath') return { path: null, sub: null }
  return { props: [] }
}

/** An element count. Every element takes at least a byte, so a count past the bytes left is
 *  corrupt: an error, or in lenient mode cut to what is left, so a loop can't run 2^31 times. */
function count(r: Reader, n: number, what: string): number {
  const left = r.buf.length - r.pos
  if (n >= 0 && n <= left) return n
  if (!r.lenient) throw new Error(`bad ${what} count ${n} at byte ${r.pos}`)
  r.repairs.push(`${what} count ${n} at byte ${r.pos}: cut to ${Math.max(0, left)}`)
  return Math.max(0, Math.min(n, left))
}

/** Reads n elements. A lenient read stops at the end of the file, or at an element that reads
 *  nothing (a damaged struct), instead of adding empty elements up to a corrupt count. */
function elements<T>(r: Reader, n: number, what: string, read: () => T): T[] {
  const out: T[] = []
  for (let i = 0; i < n; i++) {
    const at = r.pos
    if (r.lenient && at >= r.buf.length) {
      r.repairs.push(`${what}: the file ends at element ${i} of ${n}`)
      break
    }
    out.push(read())
    if (r.lenient && r.pos === at) {
      r.repairs.push(`${what}: element ${i} of ${n} reads nothing, the rest are left out`)
      break
    }
  }
  return out
}

function readStruct(r: Reader, struct: string): Value {
  const parts = NATIVE[struct]
  if (parts) {
    return parts.map((t) => (t === 'f32' ? float(r.f32()) : t === 'u8' ? r.u8() : t === 'i32' ? r.i32() : r.i64()))
  }
  if (struct === 'Guid') return { guid: r.hex(16) }
  if (struct === 'GameplayTagContainer') {
    const n = r.i32()
    const tags: FStr[] = []
    for (let i = 0; i < n; i++) tags.push(r.fstr())
    return { tags }
  }
  if (struct === 'SoftObjectPath' || struct === 'SoftClassPath') return { path: r.fstr(), sub: r.fstr() }
  return { props: readProps(r) }
}

function readScalar(r: Reader, type: string, enumName?: string): Value {
  switch (type) {
    case 'IntProperty': return r.i32()
    case 'UInt32Property': return r.u32()
    case 'Int64Property': return r.i64()
    case 'UInt64Property': return r.u64()
    case 'Int16Property': return r.i16()
    case 'UInt16Property': return r.u16()
    case 'Int8Property': return r.i8()
    case 'FloatProperty': return float(r.f32())
    case 'DoubleProperty': return float(r.f64())
    case 'BoolProperty': return r.u8()
    case 'SoftObjectProperty':
    case 'SoftClassProperty':
      return { path: r.fstr(), sub: r.fstr() }
    case 'ByteProperty':
      return enumName === undefined || enumName === 'None' ? r.u8() : r.fstr()
  }
  if (STRINGISH.has(type)) return r.fstr()
  throw new Error(`unsupported scalar ${type}`)
}

/** A struct inside a Map or Set: the file does not say which. Property list, else a Guid. */
function readUntypedStruct(r: Reader, end: number): Value {
  const start = r.pos
  try {
    const props = readProps(r)
    if (r.pos <= end) return { props }
  } catch {
    // fall through to Guid
  }
  r.pos = start
  return { guid: r.hex(16) }
}

function readValue(r: Reader, p: Prop, size: number): Value {
  const end = r.pos + size
  switch (p.type) {
    case 'StructProperty':
      return readStruct(r, p.struct!)
    case 'ArrayProperty': {
      const raw = r.i32()
      if (p.inner === 'ByteProperty') return { bytes: r.hex(raw) }
      const n = count(r, raw, `${p.name} array`)
      if (p.inner === 'StructProperty') {
        const it: InnerTag = { name: plain(r.fstr(), 'inner name'), type: plain(r.fstr(), 'inner type'), struct: '', sguid: '' }
        r.i32() // element bytes, recomputed on write
        const index = r.i32()
        if (index) it.index = index
        it.struct = plain(r.fstr(), 'inner struct')
        it.sguid = r.hex(16)
        if (r.u8()) it.pguid = r.hex(16)
        p.itag = it
        return elements(r, n, `${p.name} array`, () => readStruct(r, it.struct))
      }
      return elements(r, n, `${p.name} array`, () => readScalar(r, p.inner!))
    }
    case 'SetProperty': {
      if (r.i32()) throw new Error('set with removals')
      const n = count(r, r.i32(), `${p.name} set`)
      return elements(r, n, `${p.name} set`, () => (p.inner === 'StructProperty' ? readUntypedStruct(r, end) : readScalar(r, p.inner!)))
    }
    case 'MapProperty': {
      if (r.i32()) throw new Error('map with removals')
      const n = count(r, r.i32(), `${p.name} map`)
      const out = elements(r, n, `${p.name} map`, (): Value => {
        const k = p.ktype === 'StructProperty' ? readUntypedStruct(r, end) : readScalar(r, p.ktype!)
        const v = p.vtype === 'StructProperty' ? readUntypedStruct(r, end) : readScalar(r, p.vtype!)
        return [k, v]
      })
      return out
    }
    case 'TextProperty':
      return { bytes: r.hex(size) }
  }
  return readScalar(r, p.type, p.enum)
}

function loadWith(data: Uint8Array, lenient: boolean): Save {
  const r = new Reader(data)
  r.lenient = lenient
  const header = readHeader(r)
  const props = readProps(r)
  if (!lenient) return { header, props, tail: r.hex(data.length - r.pos) }
  // a cut-off file loses the bytes after its final 'None': put back what every save ends with
  const tail = r.remaining ? r.hex(r.remaining) : '0000000000000000'
  if (!r.remaining) r.repairs.push('missing end of file: restored')
  return { header, props, tail, repairs: r.repairs }
}

/** Reads a save. Files that only read the way the game reads them (hand edits) come back
 *  with `repairs` listing what was off; normal files round-trip byte for byte. */
export function load(data: Uint8Array): Save {
  try {
    return loadWith(data, false)
  } catch (strict) {
    try {
      return loadWith(data, true)
    } catch {
      throw strict
    }
  }
}

// ------------------------------------------------------------------ writing

function writeHeader(w: Writer, h: Header): void {
  for (let i = 0; i < 4; i++) w.u8(h.magic.charCodeAt(i))
  w.i32(h.saveVersion)
  w.i32(h.packageVersion)
  w.u16(h.engine.major)
  w.u16(h.engine.minor)
  w.u16(h.engine.patch)
  w.u32(h.engine.changelist)
  w.fstr(h.engine.branch)
  w.i32(h.customVersionFormat)
  w.i32(h.customVersions.length)
  for (const c of h.customVersions) {
    w.hex(c.guid)
    w.i32(c.version)
  }
  w.fstr(h.saveClass)
}

export function writeProps(w: Writer, props: Prop[]): void {
  for (const p of props) writeProp(w, p)
  w.fstr('None')
}

// A tag's size field counts only the value after the tag, so the value is written in place and its
// size patched in afterwards: no buffer of its own per property.
function writeProp(w: Writer, p: Prop): void {
  w.fstr(p.name)
  w.fstr(p.type)
  const sizeAt = w.length
  w.i32(0)
  w.i32(p.index ?? 0)
  if (p.type === 'StructProperty') {
    w.fstr(p.struct!)
    w.hex(p.sguid!)
  } else if (p.type === 'BoolProperty') {
    w.u8(p.value as number)
  } else if (p.type === 'ByteProperty' || p.type === 'EnumProperty') {
    w.fstr(p.enum!)
  } else if (p.type === 'ArrayProperty' || p.type === 'SetProperty') {
    w.fstr(p.inner!)
  } else if (p.type === 'MapProperty') {
    w.fstr(p.ktype!)
    w.fstr(p.vtype!)
  }
  if (p.pguid !== undefined) {
    w.u8(1)
    w.hex(p.pguid)
  } else {
    w.u8(0)
  }
  const start = w.length
  if (p.raw !== undefined) w.hex(p.raw)
  else if (p.type !== 'BoolProperty') writeValue(w, p)
  w.setI32(sizeAt, w.length - start)
}

function writeStruct(w: Writer, struct: string, v: Value): void {
  const parts = NATIVE[struct]
  if (parts) {
    const vals = v as Value[]
    parts.forEach((t, i) => {
      const x = vals[i]!
      if (t === 'f32') w.f32(toNumber(x))
      else if (t === 'u8') w.u8(x as number)
      else if (t === 'i32') w.i32(x as number)
      else w.i64(x as string)
    })
    return
  }
  if (struct === 'Guid') return w.hex((v as { guid: string }).guid)
  if (struct === 'GameplayTagContainer') {
    const tags = (v as { tags: FStr[] }).tags
    w.i32(tags.length)
    for (const t of tags) w.fstr(t)
    return
  }
  if (struct === 'SoftObjectPath' || struct === 'SoftClassPath') {
    const sp = v as SoftPath
    w.fstr(sp.path)
    w.fstr(sp.sub)
    return
  }
  writeProps(w, (v as { props: Prop[] }).props)
}

function writeScalar(w: Writer, type: string, v: Value, enumName?: string): void {
  switch (type) {
    case 'IntProperty': return w.i32(v as number)
    case 'UInt32Property': return w.u32(v as number)
    case 'Int64Property': return w.i64(v as string)
    case 'UInt64Property': return w.u64(v as string)
    case 'Int16Property': return w.i16(v as number)
    case 'UInt16Property': return w.u16(v as number)
    case 'Int8Property': return w.i8(v as number)
    case 'FloatProperty': return w.f32(toNumber(v))
    case 'DoubleProperty': return w.f64(toNumber(v))
    case 'BoolProperty': return w.u8(v as number)
    case 'SoftObjectProperty':
    case 'SoftClassProperty': {
      const sp = v as SoftPath
      w.fstr(sp.path)
      w.fstr(sp.sub)
      return
    }
    case 'ByteProperty':
      if (enumName === undefined || enumName === 'None') return w.u8(v as number)
      return w.fstr(v as FStr)
  }
  if (STRINGISH.has(type)) return w.fstr(v as FStr)
  throw new Error(`unsupported scalar ${type}`)
}

function writeUntypedStruct(w: Writer, v: Value): void {
  const o = v as { guid?: string; props?: Prop[] }
  if (o.guid !== undefined) w.hex(o.guid)
  else writeProps(w, o.props!)
}

function writeValue(w: Writer, p: Prop): void {
  const v = p.value!
  switch (p.type) {
    case 'StructProperty':
      return writeStruct(w, p.struct!, v)
    case 'ArrayProperty': {
      if (p.inner === 'StructProperty') {
        const items = v as Value[]
        const it = p.itag!
        w.i32(items.length)
        w.fstr(it.name)
        w.fstr(it.type)
        const sizeAt = w.length
        w.i32(0)
        w.i32(it.index ?? 0)
        w.fstr(it.struct)
        w.hex(it.sguid)
        if (it.pguid !== undefined) {
          w.u8(1)
          w.hex(it.pguid)
        } else {
          w.u8(0)
        }
        const start = w.length
        for (const e of items) writeStruct(w, it.struct, e)
        w.setI32(sizeAt, w.length - start)
        return
      }
      if (p.inner === 'ByteProperty') {
        const hex = (v as { bytes: string }).bytes
        w.i32(hex.length / 2)
        w.hex(hex)
        return
      }
      const items = v as Value[]
      w.i32(items.length)
      for (const e of items) writeScalar(w, p.inner!, e)
      return
    }
    case 'SetProperty': {
      const items = v as Value[]
      w.i32(0)
      w.i32(items.length)
      for (const e of items) {
        if (p.inner === 'StructProperty') writeUntypedStruct(w, e)
        else writeScalar(w, p.inner!, e)
      }
      return
    }
    case 'MapProperty': {
      const items = v as Value[][]
      w.i32(0)
      w.i32(items.length)
      for (const [k, val] of items) {
        if (p.ktype === 'StructProperty') writeUntypedStruct(w, k!)
        else writeScalar(w, p.ktype!, k!)
        if (p.vtype === 'StructProperty') writeUntypedStruct(w, val!)
        else writeScalar(w, p.vtype!, val!)
      }
      return
    }
    case 'TextProperty':
      return w.hex((v as { bytes: string }).bytes)
  }
  writeScalar(w, p.type, v, p.enum)
}

export function dump(save: Save): Uint8Array {
  const w = new Writer()
  writeHeader(w, save.header)
  writeProps(w, save.props)
  w.hex(save.tail)
  return w.result()
}

/** Save class short name used by the schema: TouristSaveGame, SusResSaveGame, SusResValidSaveGame. */
export function ownerOf(save: Save): string {
  const cls = str(save.header.saveClass)
  if (cls.includes('SusResValid')) return 'SusResValidSaveGame'
  if (cls.includes('SusRes')) return 'SusResSaveGame'
  return 'TouristSaveGame'
}
