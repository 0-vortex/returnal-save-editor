// Little-endian reader and writer over Uint8Array, plus UE FString encoding.
// Browser-safe: no Node Buffer, so the TanStack UI can reuse it.

/**
 * An FString as stored in the file:
 * - `null`: length 0, no terminator (UE's empty string)
 * - `string`: ANSI (each char < 256), written with a NUL terminator
 * - `{ u16 }`: UTF-16LE, written with a negative length
 */
export type FStr = string | null | { u16: string }

const MAX_STRING = 1 << 20

export function toHex(b: Uint8Array): string {
  let s = ''
  for (const x of b) s += x.toString(16).padStart(2, '0')
  return s
}

export function fromHex(h: string): Uint8Array {
  if (h.length % 2) throw new Error('odd-length hex')
  const out = new Uint8Array(h.length / 2)
  for (let i = 0; i < out.length; i++) {
    const v = Number.parseInt(h.slice(2 * i, 2 * i + 2), 16)
    if (Number.isNaN(v)) throw new Error(`bad hex at ${2 * i}`)
    out[i] = v
  }
  return out
}

/** Plain string value of an FStr, for names and display. */
export function str(s: FStr): string {
  if (s === null) return ''
  return typeof s === 'string' ? s : s.u16
}

export class Reader {
  readonly buf: Uint8Array
  readonly dv: DataView
  pos: number
  /** Read the way the game does: a string ends at its first zero byte, whatever its length
   *  field says. Only used for hand-edited saves; every deviation is noted in `repairs`. */
  lenient = false
  readonly repairs: string[] = []

  constructor(buf: Uint8Array, pos = 0) {
    this.buf = buf
    this.dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
    this.pos = pos
  }

  get remaining(): number {
    return this.buf.length - this.pos
  }

  private need(n: number): number {
    if (n < 0 || this.pos + n > this.buf.length) throw new Error(`read ${n} past end at ${this.pos}`)
    const at = this.pos
    this.pos += n
    return at
  }

  bytes(n: number): Uint8Array {
    const at = this.need(n)
    return this.buf.subarray(at, at + n)
  }

  hex(n: number): string {
    return toHex(this.bytes(n))
  }

  u8(): number { return this.dv.getUint8(this.need(1)) }
  i8(): number { return this.dv.getInt8(this.need(1)) }
  i16(): number { return this.dv.getInt16(this.need(2), true) }
  u16(): number { return this.dv.getUint16(this.need(2), true) }
  i32(): number { return this.dv.getInt32(this.need(4), true) }
  u32(): number { return this.dv.getUint32(this.need(4), true) }
  i64(): string { return this.dv.getBigInt64(this.need(8), true).toString() }
  u64(): string { return this.dv.getBigUint64(this.need(8), true).toString() }
  f32(): number { return this.dv.getFloat32(this.need(4), true) }
  f64(): number { return this.dv.getFloat64(this.need(8), true) }

  fstr(): FStr {
    const at = this.pos
    const n = this.i32()
    if (n === 0) return null
    if (n > 0) {
      if (n > MAX_STRING) throw new Error(`bad string length ${n} at ${at}`)
      const b = this.bytes(n)
      let end = n - 1
      if (b[end] !== 0) {
        if (!this.lenient) throw new Error(`unterminated string at ${at}`)
        end = b.indexOf(0)
        if (end < 0) throw new Error(`unterminated string at ${at}`)
        this.repairs.push(`string at byte ${at}: length field ${n} for a ${end}-character string`)
      }
      let s = ''
      for (let i = 0; i < end; i++) s += String.fromCharCode(b[i]!)
      return s
    }
    const units = -n
    if (units > MAX_STRING) throw new Error(`bad string length ${n} at ${at}`)
    const b = this.bytes(units * 2)
    let s = ''
    // code units one by one keeps unpaired surrogates intact (TextDecoder would not)
    for (let i = 0; i < units - 1; i++) s += String.fromCharCode(b[2 * i]! | (b[2 * i + 1]! << 8))
    return { u16: s }
  }
}

export class Writer {
  private buf = new Uint8Array(4096)
  private dv = new DataView(this.buf.buffer)
  length = 0

  private room(n: number): number {
    if (this.length + n > this.buf.length) {
      let cap = this.buf.length * 2
      while (cap < this.length + n) cap *= 2
      const next = new Uint8Array(cap)
      next.set(this.buf.subarray(0, this.length))
      this.buf = next
      this.dv = new DataView(next.buffer)
    }
    const at = this.length
    this.length += n
    return at
  }

  // room() may swap in a bigger buffer, so the offset is taken before touching this.buf / this.dv
  bytes(b: Uint8Array): void {
    const at = this.room(b.length)
    this.buf.set(b, at)
  }

  hex(h: string): void { this.bytes(fromHex(h)) }
  u8(v: number): void { const at = this.room(1); this.dv.setUint8(at, v) }
  i8(v: number): void { const at = this.room(1); this.dv.setInt8(at, v) }
  i16(v: number): void { const at = this.room(2); this.dv.setInt16(at, v, true) }
  u16(v: number): void { const at = this.room(2); this.dv.setUint16(at, v, true) }
  i32(v: number): void { const at = this.room(4); this.dv.setInt32(at, v, true) }
  u32(v: number): void { const at = this.room(4); this.dv.setUint32(at, v, true) }
  i64(v: string | number | bigint): void { const at = this.room(8); this.dv.setBigInt64(at, BigInt(v), true) }
  u64(v: string | number | bigint): void { const at = this.room(8); this.dv.setBigUint64(at, BigInt(v), true) }
  f32(v: number): void { const at = this.room(4); this.dv.setFloat32(at, v, true) }
  f64(v: number): void { const at = this.room(8); this.dv.setFloat64(at, v, true) }
  /** Writes over an int32 written earlier, such as a size known only after its body. */
  setI32(at: number, v: number): void { this.dv.setInt32(at, v, true) }

  fstr(s: FStr): void {
    if (s === null) {
      this.i32(0)
      return
    }
    if (typeof s === 'object') {
      this.i32(-(s.u16.length + 1))
      for (let i = 0; i < s.u16.length; i++) this.u16(s.u16.charCodeAt(i))
      this.u16(0)
      return
    }
    this.i32(s.length + 1)
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i)
      if (c > 0xff) throw new Error(`char ${c} in ANSI string ${JSON.stringify(s)}: use { u16 }`)
      this.u8(c)
    }
    this.u8(0)
  }

  result(): Uint8Array {
    return this.buf.slice(0, this.length)
  }
}
