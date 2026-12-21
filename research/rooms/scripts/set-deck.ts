// Makes a test slot with one change: a template deck of SaveProfile.sav set to the given templates
// (test R04). Reads SLOT_DIR, writes only OUT_DIR, which must be a new folder inside the repo's .claude/tmp.
//
//   tsx set-deck.ts [--drop-suspended] SLOT_DIR OUT_DIR DECK TEMPLATE...
//
// DECK is a BP_SaveGame deck variable the slot already has, e.g. AFLevelGenTemplates2. The other files of
// the slot are copied unchanged, except that --drop-suspended leaves out the suspend files, so the game starts a
// new cycle instead of resuming one. It refuses any OUT_DIR outside .claude/tmp, checks that the slot reads back
// byte for byte before the change, and that only that deck differs after it.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { dump, load } from '../../../src/lib/save/gvas'

function main(): void {
  const args = process.argv.slice(2)
  const drop = args[0] === '--drop-suspended'
  const [slot, outDir, deck, ...templates] = drop ? args.slice(1) : args
  if (!slot || !outDir || !deck || !templates.length) throw new Error('usage: tsx set-deck.ts SLOT_DIR OUT_DIR DECK TEMPLATE...')
  const out = resolve(outDir)
  const tmp = resolve(new URL('.', import.meta.url).pathname, '../../../.claude/tmp')
  if (!out.startsWith(`${tmp}/`)) throw new Error(`refusing to write outside ${tmp}: ${out}`)
  if (existsSync(out)) throw new Error(`${out} exists; pick a new folder`)

  const file = join(slot, 'SaveProfile.sav')
  const bytes = new Uint8Array(readFileSync(file))
  const save = load(bytes)
  if (Buffer.compare(Buffer.from(dump(save)), Buffer.from(bytes)) !== 0) throw new Error(`${file} does not read back byte for byte`)
  const prop = save.props.find((p) => p.name === deck)
  if (!prop || prop.type !== 'ArrayProperty') throw new Error(`${file} has no ${deck} array; this script only edits a deck the slot already has`)
  const before = JSON.stringify(prop.value)
  ;(prop as { value: unknown }).value = templates
  const edited = dump(save)

  // only the deck changed
  const again = load(edited)
  const strip = (s: ReturnType<typeof load>) => JSON.stringify(s.props.filter((p) => p.name !== deck))
  if (strip(again) !== strip(load(bytes))) throw new Error('more than the deck changed')
  if (JSON.stringify(again.props.find((p) => p.name === deck)?.value) !== JSON.stringify(templates)) throw new Error('the deck did not take the new value')

  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'SaveProfile.sav'), edited)
  const suspend = new Set(['SaveProfile.susres.sav', 'SaveProfile.susresvalid.sav'])
  for (const f of readdirSync(slot)) if (f !== 'SaveProfile.sav' && f.endsWith('.sav') && !(drop && suspend.has(f))) copyFileSync(join(slot, f), join(out, f))
  writeFileSync(join(out, 'CHANGE.txt'), `${deck}: ${before} -> ${JSON.stringify(templates)}\nfrom ${resolve(slot)}${drop ? ', without its suspend files' : ''}\n`)
  console.log(`${deck}: ${before} -> ${JSON.stringify(templates)}; wrote ${out}`)
}

main()
