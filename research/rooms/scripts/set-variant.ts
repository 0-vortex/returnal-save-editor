// Makes a test slot with one change: the variant a suspended cycle recorded for one room (test R10).
// Reads SLOT_DIR, writes only OUT_DIR, which must be a new folder inside the repo's .claude/tmp.
//
//   tsx set-variant.ts SELECTORS_TSV SLOT_DIR OUT_DIR ROOM_INDEX SUBLEVEL
//
// The suspend file's SublevelSelectorData keeps, for each room whose selector has run, the pick
// (SelectedSublevelDressing.LevelName) and the levels set to load (SavedSelectedLevels). This replaces the pick with
// SUBLEVEL in both places, the way the game writes a cycle that picked SUBLEVEL. Everything else stays as the game wrote
// it, the room's snapshot fingerprint included. SUBLEVEL must be a "one of a set" entry of the room's selector, allowed
// in the cycle's biome, in the same set as the current pick. The other files of the slot are copied unchanged. It
// refuses any OUT_DIR outside .claude/tmp, checks that the suspend file reads back byte for byte before the change,
// and that only those two values differ after it.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { dump, load } from '../../../src/lib/save/gvas'

type Prop = { name: string; type: string; value: unknown }
type Struct = { props: Prop[] }
const lower = (s: string): string => s.toLowerCase()
const BIOME_OF: Record<string, number> = { AlienForest: 1, Swamp: 2, Citadel: 3, CrimsonDesert: 4, CrimsonDesert_TE: 4, UnderwaterRuins: 5, IceComplex: 7, Nightmare: 10 }

/** The first prop of that name, depth first. */
function find(v: unknown, name: string): Prop | undefined {
  if (Array.isArray(v)) {
    for (const x of v) {
      const f = find(x, name)
      if (f) return f
    }
  } else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (o.name === name && 'type' in o && 'value' in o) return o as unknown as Prop
    for (const x of Object.values(o)) {
      if (x && typeof x === 'object') {
        const f = find(x, name)
        if (f) return f
      }
    }
  }
  return undefined
}

/** The room's selector record and its two pick fields, in the given save tree. */
function record(save: ReturnType<typeof load>, index: number): { name: Prop; levels: Prop } {
  const data = find(save.props, 'SublevelSelectorData')
  if (!data || !Array.isArray(data.value)) throw new Error('the suspend file has no SublevelSelectorData')
  const entry = (data.value as [unknown, Struct][]).find(([k]) => Number(k) === index)
  if (!entry) throw new Error(`no selector record for room ${index}`)
  const s = entry[1]
  const dressing = s.props.find((p) => p.name === 'SelectedSublevelDressing')?.value as Struct | undefined
  const name = dressing?.props.find((p) => p.name === 'LevelName')
  const levels = s.props.find((p) => p.name === 'SavedSelectedLevels')
  if (!name || !levels || !Array.isArray(levels.value)) throw new Error(`room ${index}: record without SelectedSublevelDressing.LevelName or SavedSelectedLevels`)
  if (!Number(s.props.find((p) => p.name === 'bSublevelSelected')?.value)) throw new Error(`room ${index}: its selector has not run (bSublevelSelected 0)`)
  return { name, levels }
}

function main(): void {
  const [selFile, slot, outDir, indexArg, sublevel] = process.argv.slice(2)
  if (!selFile || !slot || !outDir || !indexArg || !sublevel) throw new Error('usage: tsx set-variant.ts SELECTORS_TSV SLOT_DIR OUT_DIR ROOM_INDEX SUBLEVEL')
  const index = Number(indexArg)
  const out = resolve(outDir)
  const tmp = resolve(new URL('.', import.meta.url).pathname, '../../../.claude/tmp')
  if (!out.startsWith(`${tmp}/`)) throw new Error(`refusing to write outside ${tmp}: ${out}`)
  if (existsSync(out)) throw new Error(`${out} exists; pick a new folder`)

  const file = join(slot, 'SaveProfile.susres.sav')
  const bytes = new Uint8Array(readFileSync(file))
  const save = load(bytes)
  if (Buffer.compare(Buffer.from(dump(save)), Buffer.from(bytes)) !== 0) throw new Error(`${file} does not read back byte for byte`)

  // the room, its biome, and the selector entries the new pick must come from
  const rooms = (find(save.props, 'RoomPersistenceDatas')?.value as Struct[] | undefined) ?? []
  const room = String(rooms.find((r) => Number(r.props.find((p) => p.name === 'RoomIndex')?.value) === index)?.props.find((p) => p.name === 'RoomName')?.value ?? '')
  if (!room) throw new Error(`no room ${index} in RoomPersistenceDatas`)
  const path = String(find(save.props, 'LayoutPath')?.value ?? '')
  const bit = BIOME_OF[/Default__BP_AngenLevelGen_([^/]+)_C\//.exec(path)?.[1] ?? '']
  if (bit === undefined) throw new Error(`biome of ${path} not known`)
  const [head, ...lines] = readFileSync(selFile, 'utf8').trim().split('\n')
  const cols = head!.split('\t')
  const set = lines
    .map((l) => Object.fromEntries(l.split('\t').map((v, i) => [cols[i], v])) as Record<string, string>)
    .filter((r) => lower(r.selector!.replace(/^BP_/, '').replace(/_Selector$/, '')) === lower(room) && r.type === 'SingleVariation')
    .filter((r) => !Number(r.allowed_in_biomes) || Number(r.allowed_in_biomes) & (1 << bit))
  const { name, levels } = record(save, index)
  const old = String(name.value ?? '')
  if (!old) throw new Error(`room ${index} (${room}) recorded no pick`)
  if (!set.some((r) => lower(r.sublevel!) === lower(old))) throw new Error(`${old} is not a set entry of ${room} in this biome`)
  if (!set.some((r) => lower(r.sublevel!) === lower(sublevel))) throw new Error(`${sublevel} is not a set entry of ${room} in this biome: ${set.map((r) => r.sublevel).join(', ')}`)
  const list = levels.value as string[]
  const at = list.findIndex((l) => lower(l) === lower(old))
  if (at < 0) throw new Error(`${old} is not in SavedSelectedLevels`)

  // the change
  name.value = sublevel
  list[at] = sublevel
  const edited = dump(save)

  // only those two values changed
  const expect = load(bytes)
  const e = record(expect, index)
  e.name.value = sublevel
  ;(e.levels.value as string[])[at] = sublevel
  if (JSON.stringify(load(edited).props) !== JSON.stringify(expect.props)) throw new Error('more than the pick changed')
  const changed = edited.length === bytes.length ? edited.reduce((n, b, i) => n + (b === bytes[i] ? 0 : 1), 0) : -1

  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'SaveProfile.susres.sav'), edited)
  for (const f of readdirSync(slot)) if (f !== 'SaveProfile.susres.sav' && f.endsWith('.sav')) copyFileSync(join(slot, f), join(out, f))
  const note = `room ${index} ${room}: ${old} -> ${sublevel} (SelectedSublevelDressing.LevelName and SavedSelectedLevels[${at}])\nfrom ${resolve(slot)}; ${changed >= 0 ? `${changed} bytes differ, same size` : `size ${bytes.length} -> ${edited.length}`}\n`
  writeFileSync(join(out, 'CHANGE.txt'), note)
  console.log(`${note.trim()}\nwrote ${out}`)
}

main()
