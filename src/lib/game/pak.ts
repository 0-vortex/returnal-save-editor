// Read-only UE4 pak reader (v8/v9, unencrypted legacy index) over a File/Blob, so a
// 7 GB pak costs only its footer and index. Stored and zlib entries can be extracted;
// Oodle (Leviathan, header 0x8C0C in Returnal) needs an external unpacker.

import { Reader } from '../save/bytes'

const MAGIC = 0x5a6f12e1

export interface PakEntry {
  offset: number
  csize: number
  usize: number
  /** 0 = stored, else 1-based index into the pak's compression names */
  method: number
  blocks: [number, number][]
  encrypted: boolean
}

async function slice(file: Blob, start: number, end: number): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(start, end).arrayBuffer())
}

async function inflate(b: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([b.slice()]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function readEntry(r: Reader): PakEntry {
  const offset = Number(r.i64())
  const csize = Number(r.i64())
  const usize = Number(r.i64())
  const method = r.u32()
  r.bytes(20) // sha1
  const blocks: [number, number][] = []
  if (method) {
    const nb = r.i32()
    for (let k = 0; k < nb; k++) blocks.push([Number(r.i64()), Number(r.i64())])
  }
  const encrypted = (r.u8() & 1) === 1
  r.u32() // compression block size
  return { offset, csize, usize, method, blocks, encrypted }
}

export class Pak {
  readonly file: Blob
  readonly name: string
  readonly version: number
  readonly compression: string[]
  readonly mount: string
  readonly entries: Map<string, PakEntry>

  private constructor(file: Blob, name: string, version: number, compression: string[], mount: string, entries: Map<string, PakEntry>) {
    this.file = file
    this.name = name
    this.version = version
    this.compression = compression
    this.mount = mount
    this.entries = entries
  }

  static async open(file: Blob, name: string): Promise<Pak> {
    const tail = await slice(file, Math.max(0, file.size - 400), file.size)
    const dv = new DataView(tail.buffer)
    let i = tail.length - 4
    while (i >= 0 && dv.getUint32(i, true) !== MAGIC) i--
    if (i < 1) throw new Error(`${name}: no pak footer`)
    if (tail[i - 1]) throw new Error(`${name}: encrypted index`)
    const version = dv.getUint32(i + 4, true)
    const indexOffset = Number(dv.getBigUint64(i + 8, true))
    const indexSize = Number(dv.getBigUint64(i + 16, true))
    let p = i + 4 + 4 + 8 + 8 + 20
    if (version === 9) {
      if (tail[p]) throw new Error(`${name}: frozen index is not supported`)
      p += 1
    }
    const compression = Array.from({ length: 5 }, (_, k) => {
      let s = ''
      for (let c = p + 32 * k; c < p + 32 * k + 32 && tail[c]; c++) s += String.fromCharCode(tail[c]!)
      return s
    })
    const r = new Reader(await slice(file, indexOffset, indexOffset + indexSize))
    const m = r.fstr()
    const mount = typeof m === 'string' ? m : (m?.u16 ?? '')
    const n = r.i32()
    const entries = new Map<string, PakEntry>()
    for (let k = 0; k < n; k++) {
      const f = r.fstr()
      entries.set(typeof f === 'string' ? f : (f?.u16 ?? ''), readEntry(r))
    }
    return new Pak(file, name, version, compression, mount, entries)
  }

  methodOf(e: PakEntry): string {
    return e.method === 0 ? 'none' : (this.compression[e.method - 1] ?? `?${e.method}`)
  }

  canExtract(e: PakEntry): boolean {
    return !e.encrypted && (e.method === 0 || this.methodOf(e) === 'Zlib')
  }

  async extract(path: string): Promise<Uint8Array> {
    const e = this.entries.get(path)
    if (!e) throw new Error(`${path} is not in ${this.name}`)
    if (e.encrypted) throw new Error(`${path}: encrypted entry`)
    // the data follows a copy of the entry's index record: 53 bytes when stored
    if (e.method === 0) return slice(this.file, e.offset + 53, e.offset + 53 + e.usize)
    const method = this.methodOf(e)
    if (method !== 'Zlib') throw new Error(`${path}: ${method} compression needs an external unpacker`)
    const out = new Uint8Array(e.usize)
    let at = 0
    for (const [s, t] of e.blocks) {
      const part = await inflate(await slice(this.file, e.offset + s, e.offset + t))
      out.set(part.subarray(0, Math.min(part.length, e.usize - at)), at)
      at += part.length
    }
    return out
  }
}
