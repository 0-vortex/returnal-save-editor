// Checks a test run (R01-R03): what the game did between two copies of the save slot. Reads files only.
//
//   tsx compare.ts LEVELGEN_ROOT BEFORE_DIR AFTER_DIR
//
// BEFORE_DIR holds the slot before the run (SaveProfile.sav at least); AFTER_DIR the slot after the cycle
// was suspended (SaveProfile.sav and SaveProfile.susres.sav). It prints the layout the suspended cycle names
// (folder, variant, file, layout number), the variant predict.ts expected from BEFORE, each template deck
// before and after, the story flags that changed, and whether the suspend file's rooms are that layout's.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFile, parseLayout } from '../../cut-content/scripts/layouts'
import { defs, predict, readSave } from './predict'

type Struct = { props: { name: string; value: unknown }[] }
const field = (s: Struct, name: string): unknown => s.props.find((p) => p.name === name)?.value
const lower = (s: string): string => s.toLowerCase()
const same = (a: string[], b: string[]): boolean => a.length === b.length && a.every((x, i) => lower(x) === lower(b[i]!))

function main(): void {
  const [root, beforeDir, afterDir] = process.argv.slice(2)
  if (!root || !beforeDir || !afterDir) throw new Error('usage: tsx compare.ts LEVELGEN_ROOT BEFORE_DIR AFTER_DIR')
  const before = readSave(join(beforeDir, 'SaveProfile.sav'))
  const after = readSave(join(afterDir, 'SaveProfile.sav'))
  const susFile = join(afterDir, 'SaveProfile.susres.sav')
  if (!existsSync(susFile)) throw new Error(`${susFile}: no suspend file, so no suspended cycle to read`)
  const sus = readSave(susFile)
  const path = String(sus.get('LayoutPath') ?? '')
  const seed = Number(sus.get('LayoutSeed')) >>> 0
  const m = /Default__BP_AngenLevelGen_([^/]+)_C\/([^/]+)\/(?:([^/]+)\/)?(\d+)-(\d+)\.biolayout$/.exec(path)
  if (!m) throw new Error(`layout path not understood: ${path}`)
  const [, gen, folder, variant = '', fileId] = m
  const verdicts: string[] = []

  // the layout
  const file = join(root, path.slice(path.indexOf('LevelGen/') + 'LevelGen/'.length))
  const f = parseFile(new Uint8Array(readFileSync(file)))
  const index = f.seeds.indexOf(seed)
  console.log(`suspended cycle: ${gen} story state ${folder}, variant ${variant || '(none)'}, file ${fileId}, layout ${index} of ${f.seeds.length} (seed ${seed})`)

  // a resume: the before slot had this same cycle suspended
  const beforeSus = join(beforeDir, 'SaveProfile.susres.sav')
  const resumed = existsSync(beforeSus) && (() => {
    const b = readSave(beforeSus)
    return String(b.get('LayoutPath') ?? '') === path && Number(b.get('LayoutSeed')) >>> 0 === seed
  })()
  if (resumed) console.log('the before slot had this cycle suspended: this run is a resume')

  // predicted against actual
  const p = predict(root, before, gen!, 1)
  const want = p.runs[0]?.code ?? ''
  const fits = want.length === variant.length && [...want].every((c, i) => c === variant[i] || (c === '?' && /\d/.test(variant[i]!)))
  console.log(`predicted from before: story state ${p.folder}, variant ${want || '(none)'}${p.runs[0] ? ` (${p.runs[0].names})` : ''}`)
  verdicts.push(`${p.folder === folder ? 'PASS' : 'FAIL'} story state: predicted ${p.folder}, got ${folder}`)
  if (resumed) verdicts.push('PASS resume kept the suspended layout (same file and seed)')
  else verdicts.push(`${fits ? 'PASS' : 'FAIL'} variant: predicted ${want || '(none)'}, got ${variant || '(none)'}`)

  // decks
  const runBase = Object.entries(defs).find(([g, d]) => g === gen || (d.phases && gen! in d.phases))![0]
  let othersSame = true
  for (const [g, d] of Object.entries(defs)) {
    if (!d.deck) continue
    for (let k = 0; k < 4; k++) {
      const b = (before.get(`${d.deck}${k}`) as string[] | undefined) ?? []
      const a = (after.get(`${d.deck}${k}`) as string[] | undefined) ?? []
      if (g !== runBase) {
        if (!same(a, b)) {
          othersSame = false
          console.log(`  ${d.deck}${k}: [${b.join(', ')}] -> [${a.join(', ')}] (another biome changed)`)
        }
        continue
      }
      const how = same(a, b) ? 'unchanged' : b.length && same(a, b.slice(1)) ? 'first template removed' : !b.length && a.length ? 'refilled' : 'changed otherwise'
      console.log(`  ${d.deck}${k}: [${b.join(', ')}] -> [${a.join(', ')}] (${how})`)
      if (b.length || a.length) verdicts.push(`${how === 'first template removed' ? 'PASS' : 'CHECK'} ${d.deck}${k}: ${how}`)
    }
  }
  verdicts.push(`${othersSame ? 'PASS' : 'FAIL'} other biomes' decks unchanged`)

  // story flags
  const flags = (s: Map<string, unknown>): Set<string> => new Set(((s.get('GameplayFlags') as string[] | undefined) ?? []))
  const fb = flags(before)
  const fa = flags(after)
  const added = [...fa].filter((x) => !fb.has(x))
  const removed = [...fb].filter((x) => !fa.has(x))
  console.log(`story flags: ${added.length} added${added.length ? `: ${added.slice(0, 40).join(', ')}` : ''}; ${removed.length} removed${removed.length ? `: ${removed.slice(0, 40).join(', ')}` : ''}`)

  // the suspend file's rooms against the layout's
  if (index >= 0) {
    const rooms = parseLayout(f.payload(index)).rooms
    const saved = ((sus.get('RoomPersistenceDatas') as Struct[] | undefined) ?? []).map((r) => [Number(field(r, 'RoomIndex')), String(field(r, 'RoomName'))] as const)
    const bad = saved.filter(([i, n]) => lower(rooms[i]?.name ?? '') !== lower(n))
    verdicts.push(`${saved.length && !bad.length ? 'PASS' : 'FAIL'} suspend file names ${saved.length} rooms, ${saved.length - bad.length} match layout ${index} (which has ${rooms.length})`)
  } else verdicts.push('FAIL seed is not in the file')

  console.log(verdicts.join('\n'))
}

main()
