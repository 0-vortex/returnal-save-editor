// Builds one cut-content experiment (C01-C05, CL, CS, CF, CB in ../README.md) from a copy of a save slot,
// with the editor's own library: the baseline plus exactly one change, checked to parse
// back byte for byte. The site's editor shows the suspend files read-only today, so this
// is the interim way to make the suspend-file experiments.
//
//   node make-experiment.mjs ID BASELINE_DIR OUT_DIR
//   node make-experiment.mjs CL BASELINE_DIR OUT_DIR LAYOUT_PATH
//   node make-experiment.mjs CS BASELINE_DIR OUT_DIR LAYOUT_SEED
//     CS: the suspended cycle's LayoutSeed set to LAYOUT_SEED (signed int32), another layout of the same file
//   node make-experiment.mjs CF BASELINE_DIR OUT_DIR LAYOUT_PATH LAYOUT_SEED
//     CF: LayoutPath and LayoutSeed together, a layout in another file (one choice, two fields)
//   node make-experiment.mjs CB BASELINE_DIR OUT_DIR BIOME_CONFIG LAYOUT_PATH LAYOUT_SEED
//     CB: BiomeConfig, LayoutPath and LayoutSeed together, a layout of another biome
//     CL: the suspended cycle's LayoutPath set to LAYOUT_PATH, e.g.
//     ../../Content/LevelGen/Default__BP_AngenLevelGen_AlienForest_C/100110000000/x01/3604802648-1.biolayout
//
// BASELINE_DIR holds SaveProfile.sav, SaveProfile.susres.sav, SaveProfile.susresvalid.sav
// (e.g. saves/baseline). OUT_DIR must not exist yet. The script writes the slot there and a
// CHANGE.txt; it never writes into BASELINE_DIR or into a Steam folder. Where the files go
// after that is up to you.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { type Prop, type Save, load } from '../../../src/lib/save/gvas'
import { encode, inspect, type SaveFileName } from '../../../src/lib/save/files'
import { editor } from '../../../src/lib/save/schema'

type Change = { file: SaveFileName; path: string; apply: (save: Save) => { before: string; after: string } }

const SUSRES: SaveFileName = 'SaveProfile.susres.sav'
const PROFILE: SaveFileName = 'SaveProfile.sav'

const NIGHTMARE_CONFIG = '/Game/Gameplay/Biomes/BC_Nightmare.BC_Nightmare'
const DEBUG_MINIMAL_CONFIG = '/Game/Gameplay/Biomes/BC_DebugMinimal.BC_DebugMinimal'
const NIGHTMARE_LAYOUT = '../../Content/LevelGen/Default__BP_AngenLevelGen_Nightmare_C/2273789153-1.biolayout'

/** The BiomeTransitionData struct of a suspend file, which the baseline already has. */
function transition(save: Save): Prop[] {
  const sar = save.props.find((p) => p.name === 'SuspendAndResumeData')
  const sarProps = (sar?.value as { props: Prop[] } | undefined)?.props
  const bt = sarProps?.find((p) => p.name === 'BiomeTransitionData')
  const props = (bt?.value as { props: Prop[] } | undefined)?.props
  if (!props) throw new Error('SuspendAndResumeData.BiomeTransitionData is missing: is this a suspended cycle?')
  return props
}

/** Sets an existing ObjectProperty/StrProperty inside BiomeTransitionData. */
function setTransitionInt(name: string, value: number) {
  return (save: Save) => {
    const props = transition(save)
    const p = props.find((x) => x.name === name)
    if (!p) throw new Error(`BiomeTransitionData.${name} is missing from this file`)
    if (typeof p.value !== 'number') throw new Error(`BiomeTransitionData.${name} is not a number`)
    const before = String(p.value)
    p.value = value
    return { before, after: String(value) }
  }
}

function setTransition(name: string, value: string) {
  return (save: Save) => {
    const props = transition(save)
    const p = props.find((x) => x.name === name)
    if (!p) throw new Error(`BiomeTransitionData.${name} is missing from this file`)
    const before = String(p.value)
    p.value = value
    return { before, after: value }
  }
}

const EXPERIMENTS: Record<string, Change[]> = {
  C01: [{ file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.BiomeConfig', apply: setTransition('BiomeConfig', NIGHTMARE_CONFIG) }],
  C02: [{ file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutPath', apply: setTransition('LayoutPath', NIGHTMARE_LAYOUT) }],
  C03: [{ file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.BiomeConfig', apply: setTransition('BiomeConfig', DEBUG_MINIMAL_CONFIG) }],
  // Two fields: only after C01 and C02 each showed that the game reads its field.
  C04: [
    { file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.BiomeConfig', apply: setTransition('BiomeConfig', NIGHTMARE_CONFIG) },
    { file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutPath', apply: setTransition('LayoutPath', NIGHTMARE_LAYOUT) },
  ],
  C05: [
    {
      file: PROFILE,
      path: 'GameState.BiomesEntered',
      apply: (save) => {
        const gs = editor.struct(save.props, 'TouristSaveGame', 'GameState')
        const arr = editor.ensure(gs.props, gs.struct, 'BiomesEntered')
        const list = arr.value as string[]
        const before = JSON.stringify(list)
        if (!list.includes('EBiome::Nightmare')) list.push('EBiome::Nightmare')
        return { before, after: JSON.stringify(list) }
      },
    },
  ],
}

/** C05 starts a new cycle, as the editor's keepCycle: false does: no suspend files. */
const NEW_CYCLE = new Set(['C05'])

function main(): void {
  const [id, from, to, layout, extra, third] = process.argv.slice(2)
  if (id?.toUpperCase() === 'CL') {
    if (!layout || !/^\.\.\/\.\.\/Content\/LevelGen\/.+\.biolayout$/.test(layout)) {
      throw new Error('CL needs LAYOUT_PATH like ../../Content/LevelGen/<generator>/<flags>/<variant>/<id>-<n>.biolayout')
    }
    EXPERIMENTS.CL = [{ file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutPath', apply: setTransition('LayoutPath', layout) }]
  }
  if (id?.toUpperCase() === 'CB') {
    // here layout is the biome config, extra the layout path and third the seed
    const seed = Number(third)
    if (!layout || !/^\/Game\/Gameplay\/Biomes\/BC_\w+\.BC_\w+$/.test(layout)) throw new Error('CB needs BIOME_CONFIG like /Game/Gameplay/Biomes/BC_CrimsonDesert.BC_CrimsonDesert')
    if (!extra || !/^\.\.\/\.\.\/Content\/LevelGen\/.+\.biolayout$/.test(extra)) throw new Error('CB needs LAYOUT_PATH like ../../Content/LevelGen/<generator>/<flags>/<variant>/<id>-<n>.biolayout')
    if (!third || !Number.isInteger(seed) || seed < -2147483648 || seed > 4294967295) throw new Error('CB needs LAYOUT_SEED, an integer')
    EXPERIMENTS.CB = [
      { file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.BiomeConfig', apply: setTransition('BiomeConfig', layout) },
      { file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutPath', apply: setTransition('LayoutPath', extra) },
      { file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutSeed', apply: setTransitionInt('LayoutSeed', seed | 0) },
    ]
  }
  if (id?.toUpperCase() === 'CF') {
    const seed = Number(extra)
    if (!layout || !/^\.\.\/\.\.\/Content\/LevelGen\/.+\.biolayout$/.test(layout)) throw new Error('CF needs LAYOUT_PATH like ../../Content/LevelGen/<generator>/<flags>/<variant>/<id>-<n>.biolayout')
    if (!extra || !Number.isInteger(seed) || seed < -2147483648 || seed > 4294967295) throw new Error('CF needs LAYOUT_SEED, an integer')
    EXPERIMENTS.CF = [
      { file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutPath', apply: setTransition('LayoutPath', layout) },
      { file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutSeed', apply: setTransitionInt('LayoutSeed', seed | 0) },
    ]
  }
  if (id?.toUpperCase() === 'CS') {
    const seed = Number(layout)
    if (!layout || !Number.isInteger(seed) || seed < -2147483648 || seed > 4294967295) throw new Error('CS needs LAYOUT_SEED, an integer')
    EXPERIMENTS.CS = [{ file: SUSRES, path: 'SuspendAndResumeData.BiomeTransitionData.LayoutSeed', apply: setTransitionInt('LayoutSeed', seed | 0) }]
  }
  const changes = id ? EXPERIMENTS[id.toUpperCase()] : undefined
  if (!changes || !from || !to) {
    throw new Error(`usage: make-experiment ID BASELINE_DIR OUT_DIR [LAYOUT_PATH], with ID one of ${[...Object.keys(EXPERIMENTS), 'CL', 'CS', 'CF', 'CB'].join(', ')}`)
  }
  const out = resolve(to)
  if (existsSync(out)) throw new Error(`${out} exists: give a new folder, so no slot is overwritten`)
  if (/steamapps|compatdata|SaveGames/i.test(out)) throw new Error('refusing to write into a Steam or SaveGames folder: copy the result yourself')
  const names: SaveFileName[] = NEW_CYCLE.has(id!.toUpperCase())
    ? [PROFILE]
    : [PROFILE, SUSRES, 'SaveProfile.susresvalid.sav']
  const files = new Map<SaveFileName, Uint8Array>()
  for (const n of names) files.set(n, new Uint8Array(readFileSync(join(from, n))))
  const log: string[] = [`${id!.toUpperCase()} from ${resolve(from)}`, '']
  const touched = new Set<SaveFileName>()
  const saves = new Map<SaveFileName, Save>()
  for (const c of changes) {
    if (!saves.has(c.file)) saves.set(c.file, load(files.get(c.file)!))
    const { before, after } = c.apply(saves.get(c.file)!)
    log.push(`${c.file} ${c.path}`, `  before: ${before}`, `  after:  ${after}`)
    touched.add(c.file)
  }
  for (const f of touched) {
    const bytes = encode(saves.get(f)!)
    const check = inspect(f, bytes)
    if (!check.roundTrip) throw new Error(`${f}: written file does not round-trip`)
    if (check.issues.length) log.push(`  schema notes for ${f}: ${check.issues.join('; ')}`)
    files.set(f, bytes)
  }
  mkdirSync(out, { recursive: true })
  for (const [n, b] of files) writeFileSync(join(out, n), b)
  log.push('', `unchanged: ${names.filter((n) => !touched.has(n)).join(', ') || 'none'}`)
  if (NEW_CYCLE.has(id!.toUpperCase())) log.push('no suspend files: the game starts a new cycle from this save')
  writeFileSync(join(out, 'CHANGE.txt'), `${log.join('\n')}\n`)
  console.log(log.join('\n'))
}

main()
