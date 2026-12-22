// Builds the site's room-variant data (src/content/room-variants.json) from selectors.tsv, the
// table of every room selector's entries made by selectors.ts. Only "one of a set" entries
// (SingleVariation) are kept: those are the picks a suspend file records and the site can change.
//
//   node site-variants.mjs SELECTORS_TSV OUT_JSON
import { readFileSync, writeFileSync } from 'node:fs'

const [, , input, output] = process.argv
if (!input || !output) throw new Error('usage: site-variants SELECTORS_TSV OUT_JSON')
const [head, ...lines] = readFileSync(input, 'utf8').trim().split('\n')
const cols = head!.split('\t')
const rooms: Record<string, { sublevel: string; biomes: number; required: string; forbidden: string; weight: number }[]> = {}
for (const line of lines) {
  const r = Object.fromEntries(line.split('\t').map((v, i) => [cols[i], v])) as Record<string, string>
  if (r.type !== 'SingleVariation') continue
  const room = r.selector!.replace(/^BP_/, '').replace(/_Selector$/, '').toLowerCase()
  ;(rooms[room] ??= []).push({
    sublevel: r.sublevel!,
    biomes: Number(r.allowed_in_biomes || 0),
    required: r.required_flags ?? '',
    forbidden: r.forbidden_flags ?? '',
    weight: Number(r.weight || 0),
  })
}
writeFileSync(output, JSON.stringify(rooms))
console.log(`${Object.keys(rooms).length} rooms, ${Object.values(rooms).flat().length} set entries`)
