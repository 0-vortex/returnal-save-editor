// Builds the site's layout catalog: one JSON file per generator and story-state folder, from the
// shipped-layout catalog (one row per layout, made by research/cut-content/scripts/layouts.ts) and
// the pak listing (for each layout file's exact name).
//
//   node site-layouts.mjs CATALOG_TSV PAK_LISTING_TSV OUT_DIR
//
// Each output file is { generator, folder, flags, exits, files, layouts }, where a layout is
// [file, index, seed, rooms, bossHops, bossMetres, routeHops, routeMetres, rewards, shops, health, maxHp, spawns, ...exitHops].
// Seeds are stored as the save stores them: signed 32-bit.
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const [, , catalogPath, listingPath, outDir] = process.argv
if (!catalogPath || !listingPath || !outDir) throw new Error('usage: site-layouts CATALOG_TSV PAK_LISTING_TSV OUT_DIR')

// folder/flags[/variant]/id -> file name, e.g. "4030845130-50.biolayout". Citadel and the
// Challenge folders have no variant folder.
const names = new Map<string, string>()
for (const line of readFileSync(listingPath, 'utf8').split('\n')) {
  const m = /LevelGen\/(Default__BP_AngenLevelGen_[^/]+_C)\/(.+)\/((\d+)-\d+\.biolayout)$/.exec(line)
  if (m) names.set(`${m[1]}/${m[2]}/${m[4]}`, m[3]!)
}

interface State {
  generator: string
  folder: string
  flags: string
  exits: string[]
  files: { variant: string; name: string }[]
  fileIndex: Map<string, number>
  layouts: (number | null)[][]
}
const states = new Map<string, State>()
const num = (s: string | undefined) => (s === undefined || s === '' ? null : Number(s))
const signed = (n: number) => (n > 0x7fffffff ? n - 0x100000000 : n)

const rl = createInterface({ input: createReadStream(catalogPath), crlfDelay: Infinity })
let header: string[] = []
let missing = 0
for await (const line of rl) {
  const cells = line.split('\t')
  if (!header.length) {
    header = cells
    continue
  }
  const row = Object.fromEntries(header.map((h, i) => [h, cells[i]])) as Record<string, string>
  const folder = `Default__BP_AngenLevelGen_${row.generator}_C`
  const key = `${row.generator}__${row.flags}`
  let st = states.get(key)
  if (!st) {
    st = { generator: row.generator!, folder, flags: row.flags!, exits: [], files: [], fileIndex: new Map(), layouts: [] }
    states.set(key, st)
  }
  const name = names.get(`${folder}/${[row.flags, row.variant].filter(Boolean).join('/')}/${row.file}`)
  if (!name) {
    missing++
    continue
  }
  const fk = `${row.variant}/${name}`
  let fi = st.fileIndex.get(fk)
  if (fi === undefined) {
    fi = st.files.length
    st.files.push({ variant: row.variant!, name })
    st.fileIndex.set(fk, fi)
  }
  const exits = new Map<string, number>()
  for (const e of (row.exits ?? '').split(' ').filter(Boolean)) {
    const [exitName, hops] = e.split('@')
    if (!exitName) continue
    if (!st.exits.includes(exitName)) st.exits.push(exitName)
    exits.set(exitName, Number(hops))
  }
  st.layouts.push([
    fi,
    Number(row.index),
    signed(Number(row.seed)),
    num(row.rooms),
    num(row.boss_hops),
    num(row.boss_m),
    num(row.route_hops),
    num(row.route_m),
    num(row.reward_rooms),
    num(row.shops),
    num(row.health),
    num(row.max_hp),
    num(row.spawns),
    ...st.exits.map((x) => exits.get(x) ?? null),
  ])
}

mkdirSync(outDir, { recursive: true })
let total = 0
for (const [key, st] of states) {
  const width = 13 + st.exits.length
  for (const l of st.layouts) while (l.length < width) l.push(null)
  const { fileIndex: _drop, ...data } = st
  writeFileSync(`${outDir}/${key}.json`, JSON.stringify(data))
  total += st.layouts.length
}
console.log(`${states.size} story states, ${total} layouts, ${missing} rows without a file name`)
