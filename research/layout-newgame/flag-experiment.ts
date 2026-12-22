// Builds a new-cycle slot from a save: its SaveProfile.sav with story flags added to
// GameState.GameplayFlags, and no suspend files, so the game starts a new cycle from the profile
// (as the editor's keepCycle: false does). Uses the editor's library and checks that the written
// profile parses back byte for byte, as make-experiment.ts does.
//
//   node flag-experiment.mjs BASELINE_DIR OUT_DIR FLAG [FLAG...]
//
// e.g. ActComplete01: by UBiomeManager::GetRestartBiome (README section E) the next cycle should then
// start in Echoing Ruins. OUT_DIR must not exist yet; the script never writes into a Steam or
// SaveGames folder.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { load } from '../../src/lib/save/gvas'
import { encode, inspect, type SaveFileName } from '../../src/lib/save/files'
import { editor } from '../../src/lib/save/schema'

const PROFILE: SaveFileName = 'SaveProfile.sav'

function main(): void {
  const [from, to, ...flags] = process.argv.slice(2)
  if (!from || !to || flags.length === 0) throw new Error('usage: flag-experiment BASELINE_DIR OUT_DIR FLAG [FLAG...]')
  for (const f of flags) if (!/^\w+$/.test(f)) throw new Error(`not a flag name: ${f}`)
  const out = resolve(to)
  if (existsSync(out)) throw new Error(`${out} exists: give a new folder, so no slot is overwritten`)
  if (/steamapps|compatdata|SaveGames/i.test(out)) throw new Error('refusing to write into a Steam or SaveGames folder: copy the result yourself')

  const save = load(new Uint8Array(readFileSync(join(from, PROFILE))))
  const gs = editor.struct(save.props, 'TouristSaveGame', 'GameState')
  const arr = editor.ensure(gs.props, gs.struct, 'GameplayFlags')
  const list = arr.value as string[]
  const before = JSON.stringify(list)
  // FNames compare case-insensitively.
  for (const f of flags) if (!list.some((x) => x.toLowerCase() === f.toLowerCase())) list.push(f)
  const after = JSON.stringify(list)
  if (after === before) throw new Error('every flag is already set: nothing to change')

  const bytes = encode(save)
  const check = inspect(PROFILE, bytes)
  if (!check.roundTrip) throw new Error(`${PROFILE}: written file does not round-trip`)

  const log = [
    `flags ${flags.join(', ')} from ${resolve(from)}`,
    '',
    `${PROFILE} GameState.GameplayFlags`,
    `  before: ${before}`,
    `  after:  ${after}`,
  ]
  if (check.issues.length) log.push(`  schema notes: ${check.issues.join('; ')}`)
  log.push('', 'no suspend files: the game starts a new cycle from this profile')
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, PROFILE), bytes)
  writeFileSync(join(out, 'CHANGE.txt'), `${log.join('\n')}\n`)
  console.log(log.join('\n'))
}

main()
