// Checks the room variants that suspended cycles recorded against the room selectors (selectors.ts). Reads files only.
//
//   tsx variants.ts SELECTORS_TSV SLOT_DIR...
//
// Each SLOT_DIR holds SaveProfile.sav and SaveProfile.susres.sav. The suspend file's SublevelSelectorData keeps, for
// every room whose selector has run (bSublevelSelected), the sublevel it picked (SelectedSublevelDressing) and the
// levels it set to load (SavedSelectedLevels). Each entry of the room's selector is checked against the run's biome
// and the profile's story flags (GameplayFlags):
//   - a loaded entry must be allowed (biome mask, required and forbidden flags);
//   - an allowed "always" entry must be loaded;
//   - at most one entry of a set loads, and it is the recorded pick;
//   - a room with allowed set entries and no DressingSelectionChance (100%) must have a pick.
// Entries with game-instance flags (Tower phases) are left out of the checks. Copies of the same cycle (same layout,
// seed and start time) count once in the tallies, and a room whose pick differs between them is reported.

import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { readSave } from './predict'

type Struct = { props: { name: string; value: unknown }[] }
const field = (s: Struct | undefined, name: string): unknown => s?.props.find((p) => p.name === name)?.value
const lower = (s: string): string => s.toLowerCase()
const words = (s: string): string[] => s.split(/[\s,;]+/).filter(Boolean)

// EBiome index of each generator (bit n of AllowedInBiomes = EBiome n)
const BIOME_OF: Record<string, number> = { AlienForest: 1, Swamp: 2, Citadel: 3, CrimsonDesert: 4, CrimsonDesert_TE: 4, UnderwaterRuins: 5, IceComplex: 7, Nightmare: 10 }

interface Entry {
  selector: string
  room: string
  chance: string
  sublevel: string
  type: string
  mask: number
  required: string[]
  forbidden: string[]
  instance: boolean
  weight: number
}

function readSelectors(file: string): Entry[] {
  const [head, ...lines] = readFileSync(file, 'utf8').trim().split('\n')
  const cols = head!.split('\t')
  return lines.map((line) => {
    const c = line.split('\t')
    const r = Object.fromEntries(cols.map((k, i) => [k, c[i] ?? '']))
    const named = r.selector!.replace(/^BP_/, '').replace(/_Selector$/, '')
    return {
      selector: r.selector!, room: named, chance: r.selection_chance!, sublevel: r.sublevel!, type: r.type!,
      mask: Number(r.allowed_in_biomes || 0), required: words(r.required_flags!), forbidden: words(r.forbidden_flags!),
      instance: Boolean(r.required_instance_flags || r.forbidden_instance_flags), weight: Number(r.weight || 0),
    }
  })
}

function main(): void {
  const [selFile, ...dirs] = process.argv.slice(2)
  if (!selFile || !dirs.length) throw new Error('usage: tsx variants.ts SELECTORS_TSV SLOT_DIR...')
  const entries = readSelectors(selFile)
  const byRoom = new Map<string, Entry[]>()
  for (const e of entries) byRoom.set(lower(e.room), [...(byRoom.get(lower(e.room)) ?? []), e])
  // a selector whose own name is not a room name falls back to its DefaultLevelName (as build.py does)
  const roomLevel = new Map<string, string>()
  for (const line of readFileSync(selFile, 'utf8').trim().split('\n').slice(1)) {
    const [selector, level] = line.split('\t')
    if (level) roomLevel.set(lower(selector!.replace(/^BP_/, '').replace(/_Selector$/, '')), lower(level))
  }
  const entriesOf = (room: string): Entry[] => {
    const own = byRoom.get(lower(room))
    if (own) return own
    return entries.filter((e) => roomLevel.get(lower(e.room)) === lower(room))
  }

  const problems: string[] = []
  const seen = new Map<string, string>() // run|roomIndex -> pick, for copies of the same cycle
  const tally = new Map<string, Map<string, number>>() // room|biome|chance|pool -> pick -> runs
  const multi = new Map<string, [number, number]>() // MultiVariation sublevel|biome -> [allowed, loaded]
  const gates = new Map<string, [number, number]>() // entry type|gate -> [entries, loaded], one count per room per cycle
  const flagCases: string[] = []
  let checked = 0
  let roomsChecked = 0

  for (const dir of dirs) {
    const susFile = join(dir, 'SaveProfile.susres.sav')
    const profFile = join(dir, 'SaveProfile.sav')
    if (!existsSync(susFile) || !existsSync(profFile)) {
      console.log(`${dir}: skipped (needs SaveProfile.sav and SaveProfile.susres.sav)`)
      continue
    }
    const sus = readSave(susFile)
    const flags = new Set(((readSave(profFile).get('GameplayFlags') as string[] | undefined) ?? []).map(lower))
    const path = String(sus.get('LayoutPath') ?? '')
    const gen = /Default__BP_AngenLevelGen_([^/]+)_C\//.exec(path)?.[1] ?? ''
    const bit = BIOME_OF[gen]
    const layout = path.slice(path.indexOf(`${gen}_C/`) + gen.length + 3)
    const run = `${path}|${Number(sus.get('LayoutSeed')) >>> 0}|${JSON.stringify(sus.get('GameplayStartTime'))}`
    const names = new Map<number, string>()
    for (const r of (sus.get('RoomPersistenceDatas') as Struct[] | undefined) ?? []) names.set(Number(field(r, 'RoomIndex')), String(field(r, 'RoomName')))
    const data = (sus.get('SublevelSelectorData') as [number, Struct][] | undefined) ?? []
    let selected = 0
    let withSelector = 0
    for (const [index, s] of data) {
      if (!Number(field(s, 'bSublevelSelected'))) continue
      selected++
      const room = names.get(Number(index)) ?? `room ${index}`
      const list = entriesOf(room)
      if (!list.length || bit === undefined) continue
      withSelector++
      roomsChecked++
      const levels = new Set(((field(s, 'SavedSelectedLevels') as string[] | undefined) ?? []).map(lower))
      const pick = String(field(field(s, 'SelectedSublevelDressing') as Struct | undefined, 'LevelName') ?? '')
      const where = `${basename(dir)}: ${room} (room ${index})`
      const why = (e: Entry): string[] => [
        ...(e.mask && !(e.mask & (1 << bit)) ? [`not allowed in biome ${bit}`] : []),
        ...e.required.filter((f) => !flags.has(lower(f))).map((f) => `needs ${f}`),
        ...e.forbidden.filter((f) => flags.has(lower(f))).map((f) => `not with ${f}`),
      ]
      const allowed = (e: Entry): boolean => !why(e).length
      const key = `${run}|${index}`
      const first = !seen.has(key)
      for (const e of list) {
        if (e.instance) continue
        const loaded = levels.has(lower(e.sublevel))
        if (loaded && !allowed(e)) problems.push(`${where}: ${e.sublevel} loaded although ${why(e).join(', ')}`)
        if (e.type === 'AlwaysLoadInAllowedBiomes' && allowed(e) && !loaded) problems.push(`${where}: always-entry ${e.sublevel} not loaded`)
        if (!first) continue
        const gate = e.mask && !(e.mask & (1 << bit)) ? 'biome' : why(e).length ? 'flags' : e.required.length || e.forbidden.length ? 'flags met' : 'no limit'
        const gk = `${e.type}|${gate}`
        const [n, l] = gates.get(gk) ?? [0, 0]
        gates.set(gk, [n + 1, l + (loaded ? 1 : 0)])
        if (gate === 'flags' || gate === 'flags met') flagCases.push(`${room}: ${e.sublevel} (${e.type}; ${gate === 'flags' ? why(e).join(', ') : 'flags met'}) ${loaded ? 'loaded' : 'not loaded'} [${basename(dir)}]`)
        if (e.type === 'MultiVariation' && allowed(e)) {
          const k = `${e.sublevel}|${bit}`
          const [a, m] = multi.get(k) ?? [0, 0]
          multi.set(k, [a + 1, m + (loaded ? 1 : 0)])
        }
      }
      const set = list.filter((e) => e.type === 'SingleVariation' && !e.instance)
      if (!set.length) {
        if (first) seen.set(key, pick)
        continue
      }
      const pool = set.filter(allowed)
      const loadedSet = set.filter((e) => levels.has(lower(e.sublevel)))
      if (loadedSet.length > 1) problems.push(`${where}: ${loadedSet.length} entries of one set loaded (${loadedSet.map((e) => e.sublevel).join(', ')})`)
      if (pick && !loadedSet.some((e) => lower(e.sublevel) === lower(pick))) problems.push(`${where}: recorded pick ${pick} is not among the loaded levels`)
      if (!pick && loadedSet.length) problems.push(`${where}: ${loadedSet[0]!.sublevel} loaded with no recorded pick`)
      const chance = set[0]!.chance
      if (pool.length && !pick && !chance) problems.push(`${where}: no pick although ${pool.length} set entries are allowed and the selector sets no chance`)
      checked++
      const prior = seen.get(key)
      if (prior !== undefined) {
        if (lower(prior) !== lower(pick)) problems.push(`${where}: pick ${pick || '(none)'} differs from another copy of the same cycle (${prior || '(none)'})`)
        continue
      }
      seen.set(key, pick)
      if (!pool.length) continue
      const tk = `${room}|${bit}|${chance || '100'}|${pool.map((e) => `${e.sublevel.slice(room.length + 1) || e.sublevel}:${e.weight}`).join(' ')}`
      const t = tally.get(tk) ?? new Map<string, number>()
      const name = pick ? pick.slice(room.length + 1) || pick : '(none)'
      t.set(name, (t.get(name) ?? 0) + 1)
      tally.set(tk, t)
    }
    console.log(`${basename(dir)}: ${gen} ${layout} seed ${Number(sus.get('LayoutSeed')) >>> 0}, started ${JSON.stringify(sus.get('GameplayStartTime'))}, ${selected} rooms selected, ${withSelector} with a selector entry`)
  }

  console.log(`\n${roomsChecked} selected rooms with a selector, ${checked} of them with a set (copies of one cycle included); ${problems.length} problems`)
  for (const p of problems) console.log(`  ${p}`)
  console.log('\nPicks of a set, one count per room per cycle (room | biome | chance the set loads at all | allowed entries:weight):')
  for (const [k, t] of [...tally].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`  ${k.split('|').join(' | ')}  ->  ${[...t].map(([n, c]) => `${n} x${c}`).join(', ')}`)
  }
  console.log('\nGates, one count per entry per room per cycle (entry type | gate: loaded / entries):')
  for (const [k, [n, l]] of [...gates].sort(([x], [y]) => x.localeCompare(y))) console.log(`  ${k.replace('|', ' | ')}: ${l} / ${n}`)
  console.log('\nEntries with story-flag limits:')
  for (const c of flagCases) console.log(`  ${c}`)
  if (multi.size) {
    console.log('\nEach-allowed-one entries (sublevel | biome: loaded / allowed):')
    for (const [k, [a, l]] of [...multi].sort(([x], [y]) => x.localeCompare(y))) console.log(`  ${k.replace('|', ' | ')}: ${l} / ${a}`)
  }
}

main()
