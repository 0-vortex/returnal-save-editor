// Find and extract Returnal pak entries with the editor's own pak reader (src/lib/game/pak.ts).
// Read-only: the paks are opened as Blobs, nothing in the game folder is written.
// Stored and zlib entries extract; Oodle entries are only listed.
//
//   node paks.mjs which SUBSTRING...           pak, method, size, path of matching entries
//   node paks.mjs extract OUTDIR SUBSTRING...  write matching stored/zlib entries under OUTDIR
//
// PAK_DIR overrides the default Steam location.

import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import { Pak } from '../../../src/lib/game/pak'

const PAK_DIR =
  process.env.PAK_DIR ?? join(homedir(), 'Library/Application Support/Steam/steamapps/common/Returnal/Returnal/Content/Paks')

/** The part of Blob that Pak uses, over a file descriptor. Node's openAsBlob reports
 *  sizes modulo 2^32 (pakchunk0 is 7.4 GB), so it cannot be used here. */
class FileBlob {
  readonly size: number
  constructor(
    private readonly fd: number,
    private readonly start = 0,
    end?: number,
  ) {
    this.size = (end ?? fstatSync(fd).size) - start
  }
  slice(a = 0, b = this.size): FileBlob {
    return new FileBlob(this.fd, this.start + a, this.start + Math.min(b, this.size))
  }
  async arrayBuffer(): Promise<ArrayBuffer> {
    const buf = new Uint8Array(this.size)
    let done = 0
    while (done < this.size) {
      const n = readSync(this.fd, buf, done, this.size - done, this.start + done)
      if (n <= 0) throw new Error('short read')
      done += n
    }
    return buf.buffer
  }
  close(): void {
    closeSync(this.fd)
  }
}

async function openAll(): Promise<Pak[]> {
  const names = (await readdir(PAK_DIR)).filter((n) => n.endsWith('.pak')).sort()
  return Promise.all(names.map((n) => Pak.open(new FileBlob(openSync(join(PAK_DIR, n), 'r')) as unknown as Blob, n)))
}

const matches = (path: string, subs: string[]): boolean => subs.some((s) => path.toLowerCase().includes(s.toLowerCase()))

/** Entry path with the pak's mount point, e.g. Returnal/Content/Gameplay/Biomes/BC_Swamp.uexp */
const fullPath = (pak: Pak, path: string): string => (pak.mount + path).replace(/^(\.\.\/)+/, '')

async function main(): Promise<void> {
  const [cmd, ...args] = process.argv.slice(2)
  const paks = await openAll()
  if (cmd === 'which') {
    for (const pak of paks) {
      for (const [path, e] of pak.entries) {
        const full = fullPath(pak, path)
        if (matches(full, args)) console.log(`${pak.name}\t${pak.methodOf(e)}\t${e.usize}\t${full}`)
      }
    }
    return
  }
  if (cmd === 'extract') {
    const [out, ...subs] = args
    if (!out || !subs.length) throw new Error('extract OUTDIR SUBSTRING...')
    for (const pak of paks) {
      for (const [path, e] of pak.entries) {
        const full = fullPath(pak, path)
        if (!matches(full, subs)) continue
        if (!pak.canExtract(e)) {
          console.log(`skip (${pak.methodOf(e)})\t${pak.name}\t${full}`)
          continue
        }
        const dest = join(out, full)
        await mkdir(dirname(dest), { recursive: true })
        await writeFile(dest, await pak.extract(path))
        console.log(`ok\t${pak.name}\t${e.usize}\t${full}`)
      }
    }
    return
  }
  throw new Error('usage: which SUBSTRING... | extract OUTDIR SUBSTRING...')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
