// Room variants of a suspended cycle. The suspend file's SublevelSelectorData keeps, for each room
// whose selector has run, the pick (SelectedSublevelDressing.LevelName) and the levels set to load
// (SavedSelectedLevels); a resume loads from that record (rooms tests R10 and R10-2, confirmed in
// game). Changing the pick in both places chooses the room's variant. Only "one of a set" entries
// allowed in the cycle's biome are offered (src/content/room-variants.json, from the room selectors).
import data from '~/content/room-variants.json'
import type { Save } from './save/gvas'

export interface VariantEntry {
  sublevel: string
  biomes: number
  required: string
  forbidden: string
  weight: number
}

const VARIANTS = data as Record<string, VariantEntry[]>
const BIOME_OF: Record<string, number> = {
  AlienForest: 1,
  Swamp: 2,
  Citadel: 3,
  CrimsonDesert: 4,
  CrimsonDesert_TE: 4,
  UnderwaterRuins: 5,
  IceComplex: 7,
  Nightmare: 10,
}

type P = { name: string; type: string; value: unknown }
type S = { props: P[] }

/** The first property of that name, depth first. */
function find(v: unknown, name: string): P | undefined {
  if (Array.isArray(v)) {
    for (const x of v) {
      const f = find(x, name)
      if (f) return f
    }
  } else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (o.name === name && 'type' in o && 'value' in o) return o as unknown as P
    for (const x of Object.values(o)) {
      if (x && typeof x === 'object') {
        const f = find(x, name)
        if (f) return f
      }
    }
  }
  return undefined
}

const field = (s: S, name: string) => s.props.find((p) => p.name === name)

export interface RoomPick {
  index: number
  room: string
  pick: string
  options: (VariantEntry & { chance: number })[]
}

/** The rooms of a suspended cycle whose recorded pick can be changed, with the picks allowed instead. */
export function roomPicks(susres: Save): RoomPick[] {
  const path = String(find(susres.props, 'LayoutPath')?.value ?? '')
  const bit = BIOME_OF[/Default__BP_AngenLevelGen_([^/]+)_C\//.exec(path)?.[1] ?? '']
  const records = find(susres.props, 'SublevelSelectorData')
  if (bit === undefined || !records || !Array.isArray(records.value)) return []
  const rooms = (find(susres.props, 'RoomPersistenceDatas')?.value as S[] | undefined) ?? []
  const nameOf = new Map(rooms.map((r) => [Number(field(r, 'RoomIndex')?.value), String(field(r, 'RoomName')?.value ?? '')]))
  const out: RoomPick[] = []
  for (const [key, rec] of records.value as [unknown, S][]) {
    if (!Number(field(rec, 'bSublevelSelected')?.value)) continue
    const pick = String((field(rec, 'SelectedSublevelDressing')?.value as S | undefined)?.props.find((p) => p.name === 'LevelName')?.value ?? '')
    const index = Number(key)
    const room = nameOf.get(index) ?? ''
    const allowed = (VARIANTS[room.toLowerCase()] ?? []).filter((e) => !e.biomes || e.biomes & (1 << bit))
    if (!pick || allowed.length < 2 || !allowed.some((e) => e.sublevel.toLowerCase() === pick.toLowerCase())) continue
    const total = allowed.reduce((n, e) => n + e.weight, 0)
    out.push({ index, room, pick, options: allowed.map((e) => ({ ...e, chance: total ? e.weight / total : 0 })) })
  }
  return out.sort((a, b) => a.index - b.index)
}

/** A copy of the suspend file with the given rooms' picks replaced (room index -> sublevel). */
export function withVariants(susres: Save, picks: Map<number, string>): Save {
  const s = structuredClone(susres)
  const records = find(s.props, 'SublevelSelectorData')!.value as [unknown, S][]
  for (const [index, sublevel] of picks) {
    const rec = records.find(([k]) => Number(k) === index)?.[1]
    if (!rec) throw new Error(`no record for room ${index}`)
    const name = (field(rec, 'SelectedSublevelDressing')!.value as S).props.find((p) => p.name === 'LevelName')!
    const levels = field(rec, 'SavedSelectedLevels')!.value as string[]
    const at = levels.findIndex((l) => l.toLowerCase() === String(name.value).toLowerCase())
    if (at < 0) throw new Error(`room ${index}: ${String(name.value)} is not in SavedSelectedLevels`)
    name.value = sublevel
    levels[at] = sublevel
  }
  return s
}
