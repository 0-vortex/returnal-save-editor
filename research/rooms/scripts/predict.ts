// Predicts the variant folder of a save's next runs in each biome, from the save's story flags
// (GameState.GameplayFlags) and its template decks (BP_SaveGame <deck><k>), per templates.json.
// Reads files only.
//
//   tsx predict.ts LEVELGEN_ROOT SAVE_DIR [RUNS]
//
// LEVELGEN_ROOT is the unpacked Returnal/Content/LevelGen folder; SAVE_DIR holds SaveProfile.sav and,
// when a cycle is suspended, SaveProfile.susres.sav. RUNS (default 3) is how many runs of each biome
// to predict, assuming the story state stays the same.
//
// The rule, from the generator and BP_SaveGame Blueprints (untested in game):
// - a story state uses some of its biome's template sets (templates.json); the variant folder name has
//   one character per set, the template's digit or x;
// - a run takes each used set's deck head; a head the set does not hold is dropped first; an empty deck
//   is refilled with the set in shuffled order (unknown here, shown as ?);
// - after the level is made, the generator pops the head of every deck of the biome, used or not;
// - resuming a suspended cycle pops every deck of its biome once too, without picking or refilling
//   (R02, 21 Dec 2026). So a slot with a suspended cycle first resumes it, and its next run comes after.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { load } from '../../../src/lib/save/gvas'

interface SetDef {
  set: number
  name: string
  templates: string[]
  require?: string[]
  forbid?: string[]
  phaseAtLeast?: number
}
interface GenDef {
  flags: string[] | null
  deck: string | null
  phases?: Record<string, number>
  sets: SetDef[]
}

const here = new URL('.', import.meta.url).pathname
export const defs = JSON.parse(readFileSync(join(here, 'templates.json'), 'utf8')).generators as Record<string, GenDef>

/** Every prop of the save, depth first, as [name, value]. */
export function* props(v: unknown): Generator<[string, unknown]> {
  if (Array.isArray(v)) for (const x of v) yield* props(x)
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (typeof o.name === 'string' && 'type' in o && 'value' in o) yield [o.name, o.value]
    for (const x of Object.values(o)) if (x && typeof x === 'object') yield* props(x)
  }
}

export function readSave(file: string): Map<string, unknown> {
  const out = new Map<string, unknown>()
  for (const [name, value] of props(load(new Uint8Array(readFileSync(file))).props)) if (!out.has(name)) out.set(name, value)
  return out
}

const lower = (s: string): string => s.toLowerCase()

export interface Prediction {
  folder: string | null
  shipped: boolean
  active: (SetDef | null)[]
  decks: string[][]
  /** per run: the variant code (x unused set, ? shuffled refill) and the template names */
  runs: { code: string; names: string }[]
}

/** The next runs of one generator (a Tower phase counts as its own generator), from a profile save. */
export function predict(root: string, profile: Map<string, unknown>, gen: string, runs: number, resumes = 0): Prediction {
  const base = Object.entries(defs).find(([g, d]) => g === gen || (d.phases && gen in d.phases))
  if (!base) throw new Error(`no template definitions for ${gen}`)
  const d = base[1]
  const phase = d.phases?.[gen] ?? null
  const flags = new Set(((profile.get('GameplayFlags') as string[] | undefined) ?? []).map(lower))
  const has = (f: string): boolean => flags.has(lower(f))
  const folder = d.flags ? d.flags.map((f) => (has(f) ? '1' : '0')).join('') : null
  const shipped = folder !== null && existsSync(join(root, `Default__BP_AngenLevelGen_${gen}_C`, folder))
  const nSets = Math.max(0, ...d.sets.map((s) => s.set + 1))
  const active: (SetDef | null)[] = Array.from({ length: nSets }, (_, k) =>
    d.sets.find((s) => s.set === k && (s.phaseAtLeast !== undefined ? (phase ?? 0) >= s.phaseAtLeast : (s.require ?? []).every(has) && !(s.forbid ?? []).some(has))) ?? null,
  )
  const decks: string[][] = Array.from({ length: d.deck ? Math.max(nSets, 4) : 0 }, (_, k) => [...(((profile.get(`${d.deck}${k}`) as string[] | undefined) ?? []))])
  const start = decks.map((x) => [...x])
  for (let r = 0; r < resumes; r++) for (const deck of decks) deck.shift()
  const unknown = active.map(() => false)
  const out: { code: string; names: string }[] = []
  for (let r = 0; r < runs && d.sets.length; r++) {
    const code = active.map((s, k) => {
      if (!s) return 'x'
      const deck = decks[k]!
      while (deck.length && !s.templates.some((t) => lower(t) === lower(deck[0]!))) deck.shift()
      if (!deck.length || unknown[k]) {
        unknown[k] = true
        return '?'
      }
      return String(s.templates.findIndex((t) => lower(t) === lower(deck[0]!)))
    })
    const names = active.map((s, k) => (s && code[k] !== '?' ? s.templates[Number(code[k])] : s ? 'shuffled refill' : '-')).join(' + ')
    out.push({ code: code.join(''), names })
    for (const deck of decks) deck.shift()
  }
  return { folder, shipped, active, decks: start, runs: out }
}

function main(): void {
  const [root, dir, runsArg] = process.argv.slice(2)
  if (!root || !dir) throw new Error('usage: tsx predict.ts LEVELGEN_ROOT SAVE_DIR [RUNS]')
  const runs = Number(runsArg ?? 3)
  const profile = readSave(join(dir, 'SaveProfile.sav'))
  const flags = new Set(((profile.get('GameplayFlags') as string[] | undefined) ?? []).map(lower))
  console.log(`save ${dir}`)
  const susres = join(dir, 'SaveProfile.susres.sav')
  const valid = join(dir, 'SaveProfile.susresvalid.sav')
  let resumeGen = ''
  if (existsSync(susres)) {
    const s = readSave(susres)
    const ok = existsSync(valid) && Number(readSave(valid).get('bSuspendAndResumeDataValid') ?? 0) !== 0
    const path = String(s.get('LayoutPath') ?? '')
    if (path) console.log(`suspended cycle${ok ? '' : ' (not valid, so not resumed)'}: ${path} seed ${Number(s.get('LayoutSeed')) >>> 0}`)
    if (ok) resumeGen = /Default__BP_AngenLevelGen_([^/]+)_C\//.exec(path)?.[1] ?? ''
  }

  const generators: string[] = []
  for (const [g, d] of Object.entries(defs)) generators.push(...(d.phases ? Object.keys(d.phases) : [g]))
  for (const gen of generators) {
    const d = Object.values(defs).find((x) => x === defs[gen] || (x.phases && gen in x.phases))!
    const p = predict(root, profile, gen, runs, gen === resumeGen ? 1 : 0)
    const folderDir = p.folder !== null ? join(root, `Default__BP_AngenLevelGen_${gen}_C`, p.folder) : null
    console.log(`\n${gen}: story state ${p.folder ?? '(flag names not matched)'}${p.folder === null ? '' : p.shipped ? '' : ' - no shipped folder: the game falls back (SetFallbackFlags), not predicted'}`)
    if (!d.sets.length) {
      console.log('  no template sets: one variant')
      continue
    }
    p.active.forEach((s, k) => console.log(`  set ${k}: ${s ? `${s.name} [${s.templates.join(', ')}]` : 'not used (x)'}; deck ${d.deck}${k} = [${p.decks[k]!.join(', ')}]`))
    if (gen === resumeGen) console.log('  next load resumes the suspended cycle: it removes the first template of every deck, then the runs below follow')
    p.runs.forEach(({ code, names }, r) => {
      let match = ''
      if (p.shipped && folderDir) {
        const re = new RegExp(`^${code.replace(/\?/g, '\\d')}$`)
        const variants = readdirSync(folderDir).filter((v) => statSync(join(folderDir, v)).isDirectory() && re.test(v))
        const files = variants.flatMap((v) => readdirSync(join(folderDir, v)).filter((f) => f.endsWith('.biolayout')))
        const layouts = files.reduce((a, f) => a + Number(/-(\d+)\.biolayout$/.exec(f)?.[1] ?? 0), 0)
        match = `  -> ${variants.length} variant folder(s), ${files.length} file(s), ${layouts} layouts`
      }
      console.log(`  run ${r + 1}: ${code} (${names})${match}`)
    })
  }
}

if (process.argv[1] && /predict\.(m?js|ts)$/.test(process.argv[1])) main()
