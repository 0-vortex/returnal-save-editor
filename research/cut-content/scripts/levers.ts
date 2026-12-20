// Prints the save fields that select a biome, from a slot's three files, without identity data.
//
//   node levers.mjs SAVE_DIR...
//
// SaveProfile.sav: GameState.BiomesEntered / BiomesCompleted / GameplayFlags (names only)
// SaveProfile.susres.sav: SuspendAndResumeData.BiomeTransitionData.*, LayoutPath, LayoutSeed,
//   PersistenceBiomeData[].Biome, and every other string/name/enum that mentions a biome config.

import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

import { type Prop, type Value, load } from '../../../src/lib/save/gvas'

const isStruct = (v: Value | undefined): v is { props: Prop[] } => !!v && typeof v === 'object' && !Array.isArray(v) && 'props' in v

function short(v: Value | undefined): string {
  if (v === undefined) return '(absent)'
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return `[${v.length}] ${v.slice(0, 40).map(short).join(', ')}${v.length > 40 ? ', …' : ''}`
  if ('u16' in v) return JSON.stringify(v.u16)
  if ('path' in v) return `soft ${JSON.stringify(v.path)}`
  if ('props' in v) return `{${v.props.map((p) => p.name).join(', ')}}`
  return JSON.stringify(v).slice(0, 200)
}

/** All props, depth first, with dotted paths; arrays of structs get [i]. */
function* walk(props: Prop[], path = ''): Generator<[string, Prop]> {
  for (const p of props) {
    const here = path ? `${path}.${p.name}` : p.name
    yield [here, p]
    if (isStruct(p.value)) yield* walk(p.value.props, here)
    if (Array.isArray(p.value)) {
      for (let i = 0; i < p.value.length; i++) {
        const e = p.value[i]
        if (isStruct(e)) yield* walk(e.props, `${here}[${i}]`)
      }
    }
  }
}

const IDENTITY = /PSNLinkData|AccountId|Username|DisplayName|OnlineId|UserId|PlayerName/i

for (const dir of process.argv.slice(2)) {
  console.log(`\n### ${dir}`)
  const prof = join(dir, 'SaveProfile.sav')
  if (existsSync(prof)) {
    const s = load(new Uint8Array(readFileSync(prof)))
    for (const [path, p] of walk(s.props)) {
      if (IDENTITY.test(path)) continue
      if (/^GameState\.(BiomesEntered|BiomesCompleted|GameplayFlags|CurrentBiome|LastBiome)/.test(path) || /^InitialGameState\.(BiomesEntered|BiomesCompleted)$/.test(path)) {
        console.log(`SaveProfile ${path} (${p.type}${p.inner ? `<${p.inner}>` : ''}): ${short(p.value)}`)
      }
    }
  }
  const sus = join(dir, 'SaveProfile.susres.sav')
  if (existsSync(sus)) {
    const s = load(new Uint8Array(readFileSync(sus)))
    for (const [path, p] of walk(s.props)) {
      if (IDENTITY.test(path)) continue
      const v = p.value
      const text = typeof v === 'string' ? v : v && typeof v === 'object' && 'path' in v ? String((v as { path: unknown }).path) : ''
      const interesting =
        /BiomeTransitionData(\.[^.[]+)?$/.test(path) ||
        /(LayoutPath|LayoutSeed|\.Biome|BiomeConfig|ResumeBiome|CurrentBiome)$/.test(path) ||
        /\/Game\/Gameplay\/Biomes\/|\/Game\/Maps\/|BC_|EBiome::/.test(text)
      // of the per-biome room data, only the biome itself
      const roomDetail = /PersistenceBiomeData\[\d+\]\./.test(path) && !/PersistenceBiomeData\[\d+\]\.Biome$/.test(path)
      if (!interesting || roomDetail) continue
      console.log(`susres ${path} (${p.type}${p.struct ? `<${p.struct}>` : ''}): ${short(v)}`)
    }
  }
  const valid = join(dir, 'SaveProfile.susresvalid.sav')
  if (existsSync(valid)) {
    const s = load(new Uint8Array(readFileSync(valid)))
    for (const [path, p] of walk(s.props)) if (!IDENTITY.test(path)) console.log(`susresvalid ${path} (${p.type}): ${short(p.value)}`)
  }
}
