// Reads every shipped layout of one generator and writes what the workbook needs: each layout's rooms
// in order, per room and door how often they are used, the door links summed over the biome, and per
// story state how many layouts link each pair of rooms. Reads files only.
//
//   tsx extract.ts LEVELGEN_ROOT GENERATOR ROOMS_META.json OUTDIR
//
// LEVELGEN_ROOT is the unpacked Returnal/Content/LevelGen folder, GENERATOR e.g. AlienForest,
// ROOMS_META.json the output of meta.ts. The layout reader is research/cut-content/scripts/layouts.ts.
//
// Doors: a used door's record holds the door object of the room it starts from (a copy of a door of
// that room, in the room's own frame) and the door's world matrix. The room it leads to gets the door's
// world position put back into its own frame through the room's world matrix. The room matrices are
// read from the layout's Rooms block, which layouts.ts reads but keeps only the position of.
// A door is named by its index in the room's metadata Doors array when its local position matches one
// (within 1 cm), else by its local position in cm, '@x,y,z': some rooms (e.g. TT_Cavern_00) have more
// doors in the layouts than in their metadata file.

import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { type Layout, parseFile, parseLayout, startOf, walk } from '../../cut-content/scripts/layouts'
import type { MetaRoom } from './meta'

type Vec = { X: number; Y: number; Z: number }

// ---- the Rooms block, read again to keep each room's full matrix

const ROOMS_FIELD = new Uint8Array([6, 0, 0, 0, 0x52, 0x6f, 0x6f, 0x6d, 0x73, 0]) // FString "Rooms"

function indexOf(hay: Uint8Array, needle: Uint8Array, from = 0): number {
  outer: for (let i = from; i <= hay.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer
    return i
  }
  return -1
}

/** Each room's 4x4 matrix (UE row-vector convention, translation in 12..14), checked against parseLayout. */
function roomMatrices(payload: Uint8Array, l: Layout): Float64Array[] {
  const at = indexOf(payload, ROOMS_FIELD)
  if (at < 0) throw new Error('no Rooms field')
  const dv = new DataView(payload.buffer, payload.byteOffset, payload.byteLength)
  let pos = at + ROOMS_FIELD.length
  const packed = (): number => {
    let v = 0
    for (let shift = 0; ; shift += 7) {
      const byte = payload[pos++]!
      v += (byte >> 1) * 2 ** shift
      if (!(byte & 1)) return v
    }
  }
  const fstr = (): string => {
    const n = dv.getInt32(pos, true)
    pos += 4
    if (n <= 0) throw new Error('unexpected FString in Rooms')
    const s = String.fromCharCode(...payload.subarray(pos, pos + n - 1))
    pos += n
    return s
  }
  const n = packed()
  if (n !== l.rooms.length) throw new Error(`Rooms block has ${n} rooms, parser ${l.rooms.length}`)
  const out: Float64Array[] = []
  for (let k = 0; k < n; k++) {
    const path = fstr()
    const m = new Float64Array(16)
    for (let j = 0; j < 16; j++) m[j] = dv.getFloat32(pos + 4 * j, true)
    pos += 64
    const parent = dv.getInt32(pos, true)
    const nt = dv.getInt32(pos + 4, true)
    pos += 8
    for (let j = 0; j < nt; j++) fstr()
    pos += 4 // debug colour
    const r = l.rooms[k]!
    if (path !== r.path || parent !== r.parent || m[12] !== Math.fround(r.x) || m[13] !== Math.fround(r.y) || m[14] !== Math.fround(r.z)) {
      throw new Error(`room ${k}: Rooms block does not match the parser`)
    }
    out.push(m)
  }
  return out
}

const apply = (m: Float64Array, p: { x: number; y: number; z: number }): [number, number, number] => [
  p.x * m[0]! + p.y * m[4]! + p.z * m[8]! + m[12]!,
  p.x * m[1]! + p.y * m[5]! + p.z * m[9]! + m[13]!,
  p.x * m[2]! + p.y * m[6]! + p.z * m[10]! + m[14]!,
]

const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)

/** A world point in a room's own frame (the room matrices are rotation plus translation). */
const toLocal = (m: Float64Array, w: readonly number[]): [number, number, number] => {
  const d = [w[0]! - m[12]!, w[1]! - m[13]!, w[2]! - m[14]!]
  return [0, 1, 2].map((k) => d[0]! * m[4 * k]! + d[1]! * m[4 * k + 1]! + d[2]! * m[4 * k + 2]!) as [number, number, number]
}

/** Whether the 3x3 part is a rotation (orthonormal rows), so toLocal is exact. */
const isRotation = (m: Float64Array): boolean => {
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const dot = m[4 * i]! * m[4 * j]! + m[4 * i + 1]! * m[4 * j + 1]! + m[4 * i + 2]! * m[4 * j + 2]!
    if (Math.abs(dot - (i === j ? 1 : 0)) > 1e-3) return false
  }
  return true
}

// ---- counting helpers

class Counter<K extends string> {
  readonly m = new Map<K, number>()
  add(k: K, n = 1): void {
    this.m.set(k, (this.m.get(k) ?? 0) + n)
  }
}

interface RoomUse {
  layouts: number
  placements: number
  minPer: number
  maxPer: number
  folders: Set<string>
  tags: Counter<string>
  hops: Counter<string>
  unlinked: number
}

interface LinkUse {
  layouts: number
  placements: number
  folders: Set<string>
}

/**
 * Links between door-connected groups of rooms, the same rules as layouts.ts (inferred from room types,
 * untested in game): a Teleport room in a group without a TeleportEnd leads to the TeleportEnd group's
 * room, a Teleport room in that group to the Boss room; PreBoss leads to a separate Boss or JudgeBoss;
 * EagleNest rooms link to the EagleNest rooms of other groups.
 */
function groupLinks(l: Layout, typeOf: (k: number) => string): { links: [number, number][]; group: number[] } {
  const adj = l.rooms.map(() => [] as number[])
  for (const d of (l.map.UsedDoors as Record<string, number>[] | undefined) ?? []) {
    const a = d.RoomIndex!
    const b = d.RoomIndexDest!
    if (a >= 0 && b >= 0 && a < adj.length && b < adj.length) {
      adj[a]!.push(b)
      adj[b]!.push(a)
    }
  }
  const group = l.rooms.map(() => -1)
  let g = 0
  for (let s = 0; s < l.rooms.length; s++) {
    if (group[s] !== -1) continue
    const q = [s]
    group[s] = g
    for (let i = 0; i < q.length; i++) for (const b of adj[q[i]!]!) if (group[b] === -1) { group[b] = g; q.push(b) }
    g++
  }
  const ofType = (re: RegExp) => l.rooms.map((_, k) => k).filter((k) => re.test(typeOf(k)))
  const ends = ofType(/^TeleportEnd$/i)
  const bosses = ofType(/^(Boss|JudgeBoss)$/i)
  const links: [number, number][] = []
  const other = (a: number, list: number[]) => list.filter((b) => group[b] !== group[a])
  for (const t of ofType(/^Teleport$/i)) {
    const hasEnd = ends.some((e) => group[e] === group[t])
    for (const b of other(t, hasEnd ? bosses : ends)) links.push([t, b])
  }
  for (const p of ofType(/^PreBoss$/i)) for (const b of other(p, bosses)) links.push([p, b])
  const nests = ofType(/^EagleNest$/i)
  for (const a of nests) for (const b of other(a, nests)) if (a < b) links.push([a, b])
  return { links, group }
}

function* walkFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walkFiles(p)
    else if (name.endsWith('.biolayout')) yield p
  }
}

function main(): void {
  const [root, generator, metaFile, outDir] = process.argv.slice(2)
  if (!root || !generator || !metaFile || !outDir) throw new Error('usage: tsx extract.ts LEVELGEN_ROOT GENERATOR ROOMS_META.json OUTDIR')
  mkdirSync(outDir, { recursive: true })
  const meta = new Map<string, MetaRoom>()
  for (const r of JSON.parse(readFileSync(metaFile, 'utf8')) as MetaRoom[]) meta.set(r.meta.toLowerCase(), r)
  const metaOf = (path: string): MetaRoom | undefined => meta.get(path.slice(path.lastIndexOf('.') + 1).toLowerCase())

  const genDir = join(root, `Default__BP_AngenLevelGen_${generator}_C`)
  const layoutRows: string[] = [['generator', 'flags', 'variant', 'file', 'index', 'seed', 'rooms', 'groups', 'room_list'].join('\t')]
  const roomUse = new Map<string, RoomUse>()
  const links = new Map<string, LinkUse>()
  const doorUse = new Counter<string>() // room \t door \t state
  const folderRooms = new Counter<string>() // folder \t room -> layouts with it
  const folderPlacements = new Counter<string>() // folder \t room -> placements
  const folderLayouts = new Counter<string>()
  const folderCombos = new Map<string, Set<string>>()
  const problems = new Counter<string>()
  const pairs = new Counter<string>() // folder \t room \t room \t door|inferred -> layouts with that pair linked
  let files = 0
  let layouts = 0

  for (const file of walkFiles(genDir)) {
    files++
    const parts = relative(genDir, file).split(sep)
    const flags = parts[0] ?? ''
    const variant = parts.slice(1, -1).join('/')
    const f = parseFile(new Uint8Array(readFileSync(file)))
    for (let k = 0; k < f.seeds.length; k++) {
      const payload = f.payload(k)
      const l = parseLayout(payload, true)
      const mats = roomMatrices(payload, l)
      const metas = l.rooms.map((r) => metaOf(r.path))
      metas.forEach((m, i) => { if (!m) problems.add(`no metadata for ${l.rooms[i]!.name}`) })
      const name = (i: number): string => metas[i]?.name ?? l.rooms[i]!.name
      const typeOf = (i: number): string => metas[i]?.type ?? ''
      layouts++
      folderLayouts.add(flags)

      // a door's name in a room: its metadata index if a metadata door sits at that local position, else '@x,y,z'
      const doorAt = (room: number, p: readonly number[]): string => {
        const m = metas[room]
        if (m) for (const d of m.doors) if (dist([d.x, d.y, d.z], p) < 1) return String(d.index)
        return `@${p.map((v) => Math.round(v)).join(',')}`
      }
      const localOfObject = (obj: number): [number, number, number] | null => {
        const t = (l.objects[obj]?.fields.Tranform as { Translation?: Vec } | undefined)?.Translation
        return t ? [t.X, t.Y, t.Z] : null
      }
      const worldOf = (e: Record<string, unknown>): [number, number, number] => {
        const wp = (e.Transform as { WPlane: Vec }).WPlane
        return [wp.X, wp.Y, wp.Z]
      }
      mats.forEach((m, i) => { if (!isRotation(m)) problems.add(`room matrix is not a rotation: ${name(i)}`) })
      const typeOfDoor = (room: number, door: string): string => (/^\d+$/.test(door) ? metas[room]?.doors[Number(door)]?.type ?? '' : '')

      // used doors
      const seenLinks = new Set<string>()
      const doorState = l.rooms.map(() => new Map<string, string>())
      const addLink = (key: string): void => {
        let u = links.get(key)
        if (!u) links.set(key, (u = { layouts: 0, placements: 0, folders: new Set() }))
        u.placements++
        u.folders.add(flags)
        if (!seenLinks.has(key)) { seenLinks.add(key); u.layouts++ }
      }
      for (const e of (l.map.UsedDoors as Record<string, unknown>[] | undefined) ?? []) {
        const a = e.RoomIndex as number
        const b = e.RoomIndexDest as number
        const obj = e.Door as number
        const type = String(l.objects[obj]?.fields.DoorType ?? '')
        const w = worldOf(e)
        const local = localOfObject(obj)
        if (!local) { problems.add('used door without a door object'); continue }
        if (dist(apply(mats[a]!, { x: local[0], y: local[1], z: local[2] }), w) > 5) problems.add('used door: door object not at the door position')
        const da = doorAt(a, local)
        const db = b >= 0 ? doorAt(b, toLocal(mats[b]!, w)) : ''
        doorState[a]!.set(da, 'used')
        if (b >= 0) doorState[b]!.set(db, 'used')
        if (da.startsWith('@')) problems.add('door not in metadata (from side)')
        if (db.startsWith('@')) problems.add('door not in metadata (to side)')
        addLink(['door', name(a), da, type, name(b), db, b >= 0 ? typeOfDoor(b, db) : ''].join('\t'))
      }
      for (const [key, state] of [['ClosedDoors', 'closed'], ['OpenDoors', 'open']] as const) {
        for (const e of (l.map[key] as Record<string, unknown>[] | undefined) ?? []) {
          const a = e.RoomIndex as number
          const local = localOfObject(e.Door as number)
          if (!local) { problems.add(`${state} door without a door object`); continue }
          const da = doorAt(a, local)
          if (da.startsWith('@')) problems.add(`door not in metadata (${state})`)
          doorState[a]!.set(da, state)
        }
      }
      const { links: inferred, group } = groupLinks(l, typeOf)
      for (const [a, b] of inferred) addLink(['inferred', name(a), '', typeOf(a), name(b), '', typeOf(b)].join('\t'))
      const linked = new Map<string, string>()
      const pairKey = (a: number, b: number): string => [name(a), name(b)].sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase())).join('\t')
      for (const e of (l.map.UsedDoors as Record<string, number>[] | undefined) ?? []) if (e.RoomIndexDest! >= 0) linked.set(pairKey(e.RoomIndex!, e.RoomIndexDest!), 'door')
      for (const [a, b] of inferred) if (!linked.has(pairKey(a, b))) linked.set(pairKey(a, b), 'inferred')
      for (const [k, kind] of linked) pairs.add(`${flags}\t${k}\t${kind}`)

      // per room
      const start = startOf(l, typeOf)
      const hops = start >= 0 ? walk(l, start, typeOf).hops : l.rooms.map(() => -1)
      const perLayout = new Counter<string>()
      l.rooms.forEach((r, i) => {
        const n = name(i)
        perLayout.add(n)
        let u = roomUse.get(n)
        if (!u) roomUse.set(n, (u = { layouts: 0, placements: 0, minPer: Infinity, maxPer: 0, folders: new Set(), tags: new Counter(), hops: new Counter(), unlinked: 0 }))
        u.placements++
        u.folders.add(flags)
        for (const t of r.tags) u.tags.add(t.toLowerCase())
        u.hops.add(String(hops[i]))
        const linked = ((l.map.UsedDoors as Record<string, number>[] | undefined) ?? []).some((d) => d.RoomIndex === i || d.RoomIndexDest === i) || inferred.some(([a, b]) => a === i || b === i)
        if (!linked) u.unlinked++
        const m = metas[i]
        const states = doorState[i]!
        if (m) for (const d of m.doors) if (!states.has(String(d.index))) states.set(String(d.index), 'unlisted')
        for (const [door, state] of states) doorUse.add(`${n}\t${door}\t${state}`)
      })
      for (const [n, c] of perLayout.m) {
        const u = roomUse.get(n)!
        u.layouts++
        u.minPer = Math.min(u.minPer, c)
        u.maxPer = Math.max(u.maxPer, c)
        folderRooms.add(`${flags}\t${n}`)
        folderPlacements.add(`${flags}\t${n}`, c)
      }
      let combos = folderCombos.get(flags)
      if (!combos) folderCombos.set(flags, (combos = new Set()))
      combos.add([...perLayout.m].map(([n, c]) => `${n}*${c}`).sort().join(' '))
      layoutRows.push([generator, flags, variant, f.fileId, k, f.seeds[k], l.rooms.length, new Set(group).size, l.rooms.map((_, i) => name(i)).join(' ')].join('\t'))
    }
    if (files % 100 === 0) console.error(`${generator}: ${files} files, ${layouts} layouts`)
  }

  // write
  const w = (file: string, header: string[], rows: string[]): void => writeFileSync(join(outDir, `${file}-${generator}.tsv`), [header.join('\t'), ...rows].join('\n') + '\n')
  writeFileSync(join(outDir, `layouts-${generator}.tsv`), layoutRows.join('\n') + '\n')
  w('rooms', ['generator', 'room', 'layouts', 'placements', 'min_per_layout', 'max_per_layout', 'folders', 'unlinked', 'tags', 'hops'],
    [...roomUse].map(([n, u]) => [generator, n, u.layouts, u.placements, u.minPer, u.maxPer, [...u.folders].sort().join(' '), u.unlinked,
      [...u.tags.m].map(([t, c]) => `${t}:${c}`).join(' '), [...u.hops.m].map(([h, c]) => `${h}:${c}`).join(' ')].join('\t')))
  w('links', ['generator', 'kind', 'from_room', 'from_door', 'door_type', 'to_room', 'to_door', 'to_door_type', 'layouts', 'placements', 'folders'],
    [...links].map(([key, u]) => [generator, key, u.layouts, u.placements, [...u.folders].sort().join(' ')].join('\t')))
  w('doors', ['generator', 'room', 'door', 'state', 'placements'], [...doorUse.m].map(([k, c]) => `${generator}\t${k}\t${c}`))
  w('folders', ['generator', 'flags', 'room', 'layouts_with_room', 'placements'],
    [...folderRooms.m].map(([k, c]) => `${generator}\t${k}\t${c}\t${folderPlacements.m.get(k)}`))
  w('combos', ['generator', 'flags', 'layouts', 'distinct_room_sets'], [...folderLayouts.m].map(([fl, c]) => `${generator}\t${fl}\t${c}\t${folderCombos.get(fl)!.size}`))
  w('pairs', ['generator', 'flags', 'room_a', 'room_b', 'kind', 'layouts'], [...pairs.m].map(([k, c]) => `${generator}\t${k}\t${c}`))
  w('problems', ['generator', 'problem', 'count'], [...problems.m].map(([k, c]) => `${generator}\t${k}\t${c}`))
  console.log(`${generator}: ${files} files, ${layouts} layouts, ${[...problems.m].reduce((a, [, c]) => a + c, 0)} problems`)
}

main()
