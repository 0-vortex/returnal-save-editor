// Lists what each room's map holds: per room and level (the main level and its sublevels, e.g.
// <Room>_Hazards_A), how many actors of each class are placed in the level. Reads files only.
//
//   tsx contents.ts READER.ts UNPACKED_DIR ROOMS_META.json OUT.tsv
//
// READER is the asset session's package reader (uasset.ts, `readPackage`); UNPACKED_DIR holds the room
// levels (.umap, with .uexp for the small sublevels) unpacked from the paks, under any folder layout;
// ROOMS_META.json is meta.ts's output (each room's map path). Only the level header is needed: an actor
// is an export whose outer is the level's PersistentLevel, and its class is the export's class.

import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { MetaRoom } from './meta'

interface Export {
  objectName: string
  className: string
  outerPath: string | null
}

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (name.endsWith('.umap')) yield p
  }
}

async function main(): Promise<void> {
  const [reader, dir, metaFile, out] = process.argv.slice(2)
  if (!reader || !dir || !metaFile || !out) throw new Error('usage: tsx contents.ts READER.ts UNPACKED_DIR ROOMS_META.json OUT.tsv')
  const { readPackage } = (await import(pathToFileURL(resolve(reader)).href)) as {
    readPackage: (file: string, bytecode: boolean) => { pkg: { exports: Export[] } }
  }
  const { readFileSync } = await import('node:fs')
  const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as MetaRoom[]
  // level base name (lowercase) -> room, for the main level and every <room>_* sublevel
  const byMap = new Map<string, string>()
  for (const r of meta) if (r.map) byMap.set(r.map.slice(r.map.lastIndexOf('/') + 1).toLowerCase(), r.name)
  const rows: string[] = [['room', 'level', 'class', 'count'].join('\t')]
  let levels = 0
  const failed: string[] = []
  for (const file of walk(dir)) {
    const level = file.slice(file.lastIndexOf('/') + 1, -'.umap'.length)
    let room = byMap.get(level.toLowerCase())
    if (!room) {
      // a sublevel: the longest map name that prefixes it
      let best = ''
      for (const [m, r] of byMap) if (level.toLowerCase().startsWith(`${m}_`) && m.length > best.length) { best = m; room = r }
    }
    if (!room) continue
    try {
      const { pkg } = readPackage(file, false)
      const counts = new Map<string, number>()
      for (const e of pkg.exports) {
        if (!e.outerPath || !/:PersistentLevel$/.test(e.outerPath)) continue
        counts.set(e.className, (counts.get(e.className) ?? 0) + 1)
      }
      for (const [cls, n] of [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) rows.push([room, level, cls, n].join('\t'))
      levels++
    } catch (e) {
      failed.push(`${level}: ${(e as Error).message}`)
    }
  }
  writeFileSync(out, rows.join('\n') + '\n')
  console.log(`${levels} levels, ${rows.length - 1} rows, ${failed.length} failed -> ${out}`)
  for (const f of failed.slice(0, 10)) console.log(`  ${f}`)
}

await main()
