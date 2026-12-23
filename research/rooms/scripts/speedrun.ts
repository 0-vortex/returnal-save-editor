// The first-visit layouts of each biome, for the speedrun workbook (layouts.xlsx, built by build-layouts.py).
// Reads files only.
//
//   tsx speedrun.ts LEVELGEN_ROOT ROOM_TYPES.tsv OUT.jsonl
//
// One JSON line per layout of each biome's first-visit story state (every story flag of the biome unset):
// - the room names and which are tagged main path;
// - the route from the start room to the boss: the shortest walk through used doors (and the inferred links of
//   the layout catalog), or for Derelict Citadel and Abyssal Scar the first-visit route through the tower climb or
//   the Delphic Visor, as the catalog defines it (detourOf). A layout with no boss room (Fractured Wastes' first
//   visit) gets the shortest tour of its BiomeKey rooms that ends at the biome exit: an assumption, not checked;
// - hops and metres to the boss, along the route, and to each biome exit;
// - what the layout puts on its locators (pickups, chests, elite enemies), with the room each one is in.
// Hops and metres are the catalog's: a hop is one room; metres add the straight lines between room origins along
// the walk (an inferred link adds none). Each JSON line also carries the route's room indices.

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { detourOf, hasTag, loadTypes, parseFile, parseLayout, spawnsOf, startOf, walk } from '../../cut-content/scripts/layouts'

/** Each biome's generator and its first-visit folder (all of the biome's story flags unset). */
export const FIRST_VISITS: [string, string][] = [
  ['AlienForest', '000000000000'],
  ['CrimsonDesert_TE', '000'],
  ['Citadel', '0'],
  ['Swamp', '0'],
  ['IceComplex', '0'],
  ['UnderwaterRuins', '00'],
]

function* layoutFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* layoutFiles(p)
    else if (name.endsWith('.biolayout')) yield p
  }
}

/** The rooms from the walk's start to `to`, in order, from the walk's parents. */
function pathTo(parent: number[], to: number): number[] {
  const out: number[] = []
  for (let k = to; k >= 0; k = parent[k]!) {
    out.push(k)
    if (out.length > parent.length) throw new Error('the walk has a loop')
  }
  return out.reverse()
}

function main(): void {
  const [root, typesFile, outFile] = process.argv.slice(2)
  if (!root || !typesFile || !outFile) throw new Error('usage: tsx speedrun.ts LEVELGEN_ROOT ROOM_TYPES.tsv OUT.jsonl')
  const types = loadTypes(typesFile)
  const lines: string[] = []
  for (const [generator, folder] of FIRST_VISITS) {
    const dir = join(root, `Default__BP_AngenLevelGen_${generator}_C`, folder)
    let count = 0
    for (const file of layoutFiles(dir)) {
      const variant = relative(dir, dirname(file)).split(sep).join('/')
      const f = parseFile(new Uint8Array(readFileSync(file)))
      for (let index = 0; index < f.seeds.length; index++) {
        const l = parseLayout(f.payload(index))
        const typeOf = (k: number): string => types.get(l.rooms[k]!.name.toLowerCase()) ?? ''
        const start = startOf(l, typeOf)
        if (start < 0) throw new Error(`${file} #${index}: no start room`)
        const w = walk(l, start, typeOf)
        const ids = l.rooms.map((_, k) => k)
        const boss = ids.find((k) => typeOf(k) === 'Boss' || /_Boss_/i.test(l.rooms[k]!.name))
        const exits = ids.filter((k) => typeOf(k) === 'BiomeExit' || /_Exit/i.test(l.rooms[k]!.name))
        const detour = detourOf(l, generator, folder, w.hops, typeOf)
        let route: number[] = []
        let routeHops: number | null = null
        let routeMetres: number | null = null
        let keyTour = ''
        if (boss !== undefined && w.hops[boss]! >= 0) {
          if (detour) {
            const fromWay = walk(l, detour.resume, typeOf)
            if (w.hops[detour.via]! >= 0 && fromWay.hops[boss]! >= 0) {
              route = [...pathTo(w.parent, detour.via), ...pathTo(fromWay.parent, boss)]
              routeHops = w.hops[detour.via]! + (detour.teleport ? 1 : 0) + fromWay.hops[boss]!
              routeMetres = w.metres[detour.via]! + fromWay.metres[boss]!
            }
          } else {
            route = pathTo(w.parent, boss)
            routeHops = w.hops[boss]!
            routeMetres = w.metres[boss]!
          }
        } else if (boss === undefined && exits.length) {
          // No boss room (Fractured Wastes' first visit): the shortest tour of the BiomeKey rooms, then the exit.
          // That the keys open the way on is an assumption, not checked in game.
          const keys = ids.filter((k) => typeOf(k) === 'BiomeKey' && w.hops[k]! >= 0)
          const exit = exits[0]!
          const from = new Map(keys.map((k) => [k, walk(l, k, typeOf)]))
          const orders = (rest: number[]): number[][] => (rest.length ? rest.flatMap((k) => orders(rest.filter((x) => x !== k)).map((o) => [k, ...o])) : [[]])
          let best: { order: number[]; hops: number; metres: number } | null = null
          for (const order of orders(keys)) {
            const stops = [start, ...order, exit]
            let hops = 0
            let metres = 0
            let ok = true
            for (let s = 1; s < stops.length; s++) {
              const wk = s === 1 ? w : from.get(stops[s - 1]!)!
              if (wk.hops[stops[s]!]! < 0) ok = false
              hops += wk.hops[stops[s]!]!
              metres += wk.metres[stops[s]!]!
            }
            if (ok && (!best || metres < best.metres || (metres === best.metres && hops < best.hops))) best = { order, hops, metres }
          }
          if (best && keys.length) {
            const stops = [start, ...best.order, exit]
            route = stops.slice(1).flatMap((to, s) => pathTo((s === 0 ? w : from.get(stops[s]!)!).parent, to))
            routeHops = best.hops
            routeMetres = best.metres
            keyTour = `${best.order.map((k) => `${l.rooms[k]!.name} (room ${k})`).join(' > ')} > ${l.rooms[exit]!.name}`
          }
        }
        lines.push(JSON.stringify({
          generator, folder, variant, file: f.fileId, index, seed: f.seeds[index],
          rooms: l.rooms.map((r) => r.name),
          mainpath: ids.filter((k) => hasTag(l.rooms[k]!, 'Mainpath')),
          start, boss: boss ?? null,
          bossHops: boss !== undefined && w.hops[boss]! >= 0 ? w.hops[boss] : null,
          bossMetres: boss !== undefined && w.metres[boss]! >= 0 ? w.metres[boss] : null,
          via: detour ? `${l.rooms[detour.via]!.name}${detour.teleport ? ` > teleport > ${l.rooms[detour.resume]!.name}` : ''}` : keyTour ? `biome keys: ${keyTour}` : '',
          route, routeHops, routeMetres,
          exits: exits.map((k) => ({ room: k, name: l.rooms[k]!.name, hops: w.hops[k], metres: w.metres[k] })),
          locators: spawnsOf(l).filter((s) => s.actor || /elite/i.test(s.type)).map((s) => [s.room, s.type, s.actor]),
        }))
        count++
      }
    }
    console.log(`${generator}/${folder}: ${count} layouts`)
  }
  writeFileSync(outFile, lines.join('\n') + '\n')
  console.log(`${lines.length} layouts -> ${outFile}`)
}

main()
