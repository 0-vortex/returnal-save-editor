// Layouts: which shipped layout a suspended cycle uses, the catalog of the layouts its story state
// can use (src/content/layouts, built by research/rooms/scripts/site-layouts.ts), and moving the
// cycle to another one. The suspend file names the layout with two fields that change together:
// SuspendAndResumeData.BiomeTransitionData.LayoutPath (the file) and LayoutSeed (which layout in it).
import type { Save } from './save/gvas'
import { propAt } from './save/paths'
import { editor } from './save/schema'

export interface Catalog {
  generator: string
  folder: string
  flags: string
  exits: string[]
  files: { variant: string; name: string }[]
  layouts: (number | null)[][]
}

export interface Layout {
  file: number
  index: number
  seed: number
  rooms: number | null
  bossHops: number | null
  bossMetres: number | null
  routeHops: number | null
  routeMetres: number | null
  rewards: number | null
  shops: number | null
  health: number | null
  maxHp: number | null
  spawns: number | null
  exits: (number | null)[]
}

export const toLayout = (r: (number | null)[]): Layout => ({
  file: r[0]!,
  index: r[1]!,
  seed: r[2]!,
  rooms: r[3] ?? null,
  bossHops: r[4] ?? null,
  bossMetres: r[5] ?? null,
  routeHops: r[6] ?? null,
  routeMetres: r[7] ?? null,
  rewards: r[8] ?? null,
  shops: r[9] ?? null,
  health: r[10] ?? null,
  maxHp: r[11] ?? null,
  spawns: r[12] ?? null,
  exits: r.slice(13),
})

/** Rooms and metres to the boss, counting a first visit's required detour when there is one. */
export const toBoss = (l: Layout) => ({ rooms: l.routeHops ?? l.bossHops, metres: l.routeMetres ?? l.bossMetres })

export const BIOMES: Record<string, string> = {
  AlienForest: 'Overgrown Ruins',
  CrimsonDesert_TE: 'Crimson Wastes',
  Citadel: 'Derelict Citadel',
  Swamp: 'Echoing Ruins',
  IceComplex: 'Fractured Wastes',
  UnderwaterRuins: 'Abyssal Scar',
  TimelessTower_Phase1: 'Tower of Sisyphus, phase 1',
  TimelessTower_Phase2: 'Tower of Sisyphus, phase 2',
  TimelessTower_Phase3: 'Tower of Sisyphus, phase 3',
  Nightmare: 'Nightmare',
}

export interface Current {
  generator: string
  flags: string
  variant: string
  name: string
  seed: number
}

const BT = 'SuspendAndResumeData.BiomeTransitionData'
const PATH = /^\.\.\/\.\.\/Content\/LevelGen\/Default__BP_AngenLevelGen_(.+)_C\/([^/]+)\/(?:([^/]+)\/)?(\d+-\d+\.biolayout)$/

/** The layout a suspend file names, or null when it has none the catalog can place. */
export function currentLayout(susres: Save): Current | null {
  const path = propAt(susres.props, `${BT}.LayoutPath`)?.value
  const seed = propAt(susres.props, `${BT}.LayoutSeed`)?.value
  if (typeof path !== 'string' || typeof seed !== 'number') return null
  const m = PATH.exec(path)
  return m ? { generator: m[1]!, flags: m[2]!, variant: m[3] ?? '', name: m[4]!, seed } : null
}

const loaders = import.meta.glob<Catalog>('../content/layouts/*.json', { import: 'default' })

export async function loadCatalog(generator: string, flags: string): Promise<Catalog | null> {
  const load = loaders[`../content/layouts/${generator}__${flags}.json`]
  return load ? load() : null
}

export function layoutPath(c: Catalog, l: Layout): string {
  const f = c.files[l.file]!
  return `../../Content/LevelGen/${c.folder}/${c.flags}${f.variant ? `/${f.variant}` : ''}/${f.name}`
}

/** A copy of the suspend file with its cycle moved to layout l. */
export function withLayout(susres: Save, c: Catalog, l: Layout): Save {
  const s = structuredClone(susres)
  const sr = editor.struct(s.props, 'SusResSaveGame', 'SuspendAndResumeData')
  const bt = editor.struct(sr.props, sr.struct, 'BiomeTransitionData')
  editor.set(bt.props, bt.struct, 'LayoutPath', layoutPath(c, l))
  editor.set(bt.props, bt.struct, 'LayoutSeed', l.seed)
  return s
}
