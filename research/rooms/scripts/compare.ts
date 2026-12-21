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

  // the before slot's suspended cycle, if valid, is resumed first: that load removes the first template of every
  // deck of its biome (R02). Either this run is that resume (same layout), or a new run follows it.
  const beforeSus = join(beforeDir, 'SaveProfile.susres.sav')
  const beforeValid = join(beforeDir, 'SaveProfile.susresvalid.sav')
  let resumed = false
  let resumeGen = ''
  if (existsSync(beforeSus)) {
    const b = readSave(beforeSus)
    const bPath = String(b.get('LayoutPath') ?? '')
    const valid = existsSync(beforeValid) && Number(readSave(beforeValid).get('bSuspendAndResumeDataValid') ?? 0) !== 0
    if (bPath === path && Number(b.get('LayoutSeed')) >>> 0 === seed) resumed = true
    else if (valid) resumeGen = /Default__BP_AngenLevelGen_([^/]+)_C\//.exec(bPath)?.[1] ?? ''
  }
  const baseOf = (g: string): string => Object.entries(defs).find(([x, d]) => x === g || (d.phases && g in d.phases))?.[0] ?? g
  if (resumed) console.log('the before slot had this cycle suspended: this run is its resume')
  else if (resumeGen) console.log(`the before slot's suspended ${resumeGen} cycle was resumed first, then this run started`)

  // predicted against actual
  const p = predict(root, before, gen!, 1, resumeGen && baseOf(resumeGen) === baseOf(gen!) ? 1 : 0)
  const want = p.runs[0]?.code ?? ''
  const fits = want.length === variant.length && [...want].every((c, i) => c === variant[i] || (c === '?' && /\d/.test(variant[i]!)))
  console.log(`predicted from before: story state ${p.folder}, variant ${want || '(none)'}${p.runs[0] ? ` (${p.runs[0].names})` : ''}`)
  verdicts.push(`${p.folder === folder ? 'PASS' : 'FAIL'} story state: predicted ${p.folder}, got ${folder}`)
  if (resumed) verdicts.push('PASS resume kept the suspended layout (same file and seed)')
  else verdicts.push(`${fits ? 'PASS' : 'FAIL'} variant: predicted ${want || '(none)'}, got ${variant || '(none)'}`)

  // decks: what each should hold now
  const runBase = baseOf(gen!)
  const resumeBase = resumeGen ? baseOf(resumeGen) : ''
  const sameSet = (a: string[], b: string[]): boolean => same([...a].map(lower).sort(), [...b].map(lower).sort())
  for (const [g, d] of Object.entries(defs)) {
    if (!d.deck) continue
    for (let k = 0; k < 4; k++) {
      const b = (before.get(`${d.deck}${k}`) as string[] | undefined) ?? []
      const a = (after.get(`${d.deck}${k}`) as string[] | undefined) ?? []
      let deck = g === resumeBase ? b.slice(1) : [...b]
      let expect: string
      let ok: boolean
      if (g !== runBase) {
        ok = same(a, deck)
        expect = g === resumeBase ? 'first template removed by the resume' : 'unchanged'
      } else if (resumed) {
        ok = same(a, deck.slice(1))
        expect = 'first template removed by the resume'
      } else {
        const s = p.active[k]
        if (!s) {
          ok = same(a, deck.slice(1))
          expect = 'first template removed (set not used)'
        } else {
          while (deck.length && !s.templates.some((t) => lower(t) === lower(deck[0]!))) deck = deck.slice(1)
          const used = s.templates[Number(variant[k])] ?? ''
          if (deck.length) {
            ok = lower(deck[0]!) === lower(used) && same(a, deck.slice(1))
            expect = `${deck[0]} used and removed`
          } else {
            ok = a.length === s.templates.length - 1 && !a.some((t) => lower(t) === lower(used)) && sameSet([...a, used], s.templates)
            expect = `refilled with the set, ${used} used and removed`
          }
        }
      }
      if (b.length || a.length || g === runBase) {
        console.log(`  ${d.deck}${k}: [${b.join(', ')}] -> [${a.join(', ')}] (expected: ${expect})`)
        if (b.length || a.length) verdicts.push(`${ok ? 'PASS' : 'FAIL'} ${d.deck}${k}: ${expect}`)
      }
    }
  }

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

  // which room variants the run loaded: each room's sublevel fingerprint, where it names a variant sublevel
  const variantRe = /_(Hazards|Variant|Variation|Enemies|Rewards|Phase)_?([A-Z]|\d+)$/i
  const picks: string[] = []
  for (const r of (sus.get('RoomPersistenceDatas') as Struct[] | undefined) ?? []) {
    const name = String(field(r, 'RoomName'))
    const subs = (field(r, 'SubLevelSnapshots') as Struct[] | undefined) ?? []
    const levels = new Set<string>()
    for (const sub of subs) {
      const fp = field(sub, 'SnapshotFingerprint') as Struct | undefined
      for (const l of ((fp ? field(fp, 'SublevelFingerprint') : undefined) as string[] | undefined) ?? []) if (variantRe.test(l)) levels.add(l.slice(name.length + 1))
    }
    if (levels.size) picks.push(`${name}: ${[...levels].join(', ')}`)
  }
  console.log(`room variants loaded (rooms with a snapshot): ${picks.join('; ') || 'none recorded'}`)
  console.log(verdicts.join('\n'))
}

main()
