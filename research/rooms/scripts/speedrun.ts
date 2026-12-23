// The story layouts runners play, for the speedrun workbook (layouts.xlsx, built by build-layouts.py, first visits
// only) and the layout viewer (build-viewer.py). Reads files only.
//
//   tsx speedrun.ts LEVELGEN_ROOT ROOM_TYPES.tsv OUT.jsonl [EXTRA.tsv]
//
// One JSON line per layout of each story state of STORY_SETS (each biome's first visit, every story flag unset, and
// Overgrown Ruins' true biome 1), and per seed of EXTRA.tsv (lines generator<TAB>folder<TAB>seed: the story-state defaults of story-defaults.py), flagged
// "extra":
// - the room names and which are tagged main path;
// - the route from the start room to the boss: the shortest walk through used doors (and the inferred links of
//   the layout catalog), or for Derelict Citadel and Abyssal Scar the first-visit route through the tower climb or
//   the Delphic Visor, as the catalog defines it (detourOf). A layout with no boss room (Fractured Wastes) gets the
//   shortest tour of its BiomeKey rooms that ends at the biome exit: an assumption, not checked;
// - hops and metres to the boss, along the route, and to each biome exit;
// - what the layout puts on its locators (pickups, chests, elite enemies), with the room each one is in and where;
// - geo: each room's position and turn, and each used door with the two rooms it links and where it is (cm, world space).
// Hops and metres are the catalog's: a hop is one room; metres add the straight lines between room origins along
// the walk (an inferred link adds none). Each JSON line also carries the route's room indices.

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import {
  detourOf, hasTag, loadTypes, parseFile, parseLayout, spawnsOf, startOf, walk,
  type LayoutFile,
} from '../../cut-content/scripts/layouts'

/** The story states whose every layout is listed: each biome's first visit (all of its story flags unset) and, for
 * Overgrown Ruins, true biome 1: the cycle after the tutorial, FirstPlay and ChaserIntro set (the user's call). */
export const STORY_SETS: [string, string][] = [
  ['AlienForest', '000000000000'],
  ['AlienForest', '100100000000'],
  ['CrimsonDesert_TE', '000'],
  ['Citadel', '0'],
  ['Swamp', '0'],
  ['IceComplex', '0'],
  ['UnderwaterRuins', '00'],
]

type Point = { X?: number; Y?: number; Z?: number }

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

const cm = (v: number | undefined): number => Math.round(v ?? 0)

/** One layout of a file, as a JSON-ready record. */
function analyse(generator: string, folder: string, variant: string, f: LayoutFile, index: number, types: Map<string, string>, extra: boolean): Record<string, unknown> {
  const l = parseLayout(f.payload(index), true)
  const typeOf = (k: number): string => types.get(l.rooms[k]!.name.toLowerCase()) ?? ''
  const start = startOf(l, typeOf)
  if (start < 0) throw new Error(`${generator}/${folder} ${f.fileId} #${index}: no start room`)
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
    // No boss room (Fractured Wastes): the shortest tour of the BiomeKey rooms, then the exit.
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
  // locators in file order; spawnsOf reads the same list in the same order
  const places = ((l.map.Locators as { Transform?: { Translation?: Point } }[] | undefined) ?? []).map((s) => s.Transform?.Translation)
  const doors = (l.map.UsedDoors as { RoomIndex?: number; RoomIndexDest?: number; Transform?: { WPlane?: Point } }[] | undefined) ?? []
  return {
    generator, folder, variant, file: f.fileId, index, seed: f.seeds[index], extra,
    rooms: l.rooms.map((r) => r.name),
    mainpath: ids.filter((k) => hasTag(l.rooms[k]!, 'Mainpath')),
    start, boss: boss ?? null,
    bossHops: boss !== undefined && w.hops[boss]! >= 0 ? w.hops[boss] : null,
    bossMetres: boss !== undefined && w.metres[boss]! >= 0 ? w.metres[boss] : null,
    via: detour ? `${l.rooms[detour.via]!.name}${detour.teleport ? ` > teleport > ${l.rooms[detour.resume]!.name}` : ''}` : keyTour ? `biome keys: ${keyTour}` : '',
    route, routeHops, routeMetres,
    exits: exits.map((k) => ({ room: k, name: l.rooms[k]!.name, hops: w.hops[k], metres: w.metres[k] })),
    locators: spawnsOf(l).map((s, i) => [s.room, s.type, s.actor, cm(places[i]?.X), cm(places[i]?.Y), cm(places[i]?.Z)] as const)
      .filter(([, type, actor]) => actor || /elite/i.test(type)),
    geo: {
      // x, y, z and the turn about Z as cos, sin (rooms turn about Z only: turn() checks that)
      rooms: l.rooms.map((r) => [cm(r.x), cm(r.y), cm(r.z), ...turn(r.m, r.name)]),
      links: doors.filter((d) => (d.RoomIndex ?? -1) >= 0 && (d.RoomIndexDest ?? -1) >= 0)
        .map((d) => [d.RoomIndex, d.RoomIndexDest, cm(d.Transform?.WPlane?.X), cm(d.Transform?.WPlane?.Y), cm(d.Transform?.WPlane?.Z)]),
    },
  }
}

/** A room's turn about Z as [cos, sin], from world = local × m. Throws if the matrix is not a plain turn about Z. */
function turn(m: number[], name: string): [number, number] {
  const [c, s] = [m[0]!, m[1]!]
  const off = [m[4]! + s, m[5]! - c, m[2]!, m[6]!, m[8]!, m[9]!, m[10]! - 1, Math.hypot(c, s) - 1].map(Math.abs)
  if (Math.max(...off) > 1e-3) throw new Error(`${name}: room matrix is not a turn about Z: ${m.join(', ')}`)
  return [Math.round(c * 1e5) / 1e5, Math.round(s * 1e5) / 1e5]
}

function main(): void {
  const [root, typesFile, outFile, extraFile] = process.argv.slice(2)
  if (!root || !typesFile || !outFile) throw new Error('usage: tsx speedrun.ts LEVELGEN_ROOT ROOM_TYPES.tsv OUT.jsonl [EXTRA.tsv]')
  const types = loadTypes(typesFile)
  const lines: string[] = []
  for (const [generator, folder] of STORY_SETS) {
    const dir = join(root, `Default__BP_AngenLevelGen_${generator}_C`, folder)
    let count = 0
    for (const file of layoutFiles(dir)) {
      const variant = relative(dir, dirname(file)).split(sep).join('/')
      const f = parseFile(new Uint8Array(readFileSync(file)))
      for (let index = 0; index < f.seeds.length; index++) {
        lines.push(JSON.stringify(analyse(generator, folder, variant, f, index, types, false)))
        count++
      }
    }
    console.log(`${generator}/${folder}: ${count} layouts`)
  }
  if (extraFile) {
    // generator/folder -> seeds wanted, for the story states STORY_SETS leaves out
    const wanted = new Map<string, Set<number>>()
    for (const line of readFileSync(extraFile, 'utf8').split('\n')) {
      const [generator, folder, seed] = line.split('\t')
      if (!generator || !folder || !seed || !/^\d+$/.test(seed)) continue
      if (STORY_SETS.some(([g, f]) => g === generator && f === folder)) continue
      const key = `${generator}/${folder}`
      wanted.set(key, (wanted.get(key) ?? new Set()).add(Number(seed)))
    }
    let found = 0
    for (const [key, seeds] of wanted) {
      const [generator, folder] = key.split('/') as [string, string]
      const dir = join(root, `Default__BP_AngenLevelGen_${generator}_C`, folder)
      const left = new Set(seeds)
      for (const file of layoutFiles(dir)) {
        const f = parseFile(new Uint8Array(readFileSync(file)))
        for (const seed of [...left]) {
          const index = f.seeds.indexOf(seed)
          if (index < 0) continue
          lines.push(JSON.stringify(analyse(generator, folder, relative(dir, dirname(file)).split(sep).join('/'), f, index, types, true)))
          left.delete(seed)
          found++
        }
        if (!left.size) break
      }
      if (left.size) throw new Error(`${key}: seeds not found: ${[...left].join(', ')}`)
    }
    console.log(`extra: ${found} layouts from ${wanted.size} story states`)
  }
  writeFileSync(outFile, lines.join('\n') + '\n')
  console.log(`${lines.length} layouts -> ${outFile}`)
}

main()
