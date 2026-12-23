// Reads Returnal .biolayout files: the layouts of the offline level generator, as shipped in
// pakchunk0 under Returnal/Content/LevelGen/ or written by the generator map (README §6a+).
// Reads files only.
//
//   node layouts.mjs show FILE [INDEX] [TYPES]      rooms, doors and spawns of one layout
//   node layouts.mjs seed FILE SEED                 which layout of the file a save's LayoutSeed names
//   node layouts.mjs catalog ROOT OUT.tsv [TYPES]   one row per layout under ROOT
//
// TYPES is a TSV of room metadata name and RoomType (META_AF_Boss_01<TAB>Boss).
//
// File: u32 count, u32 file id (the name's number), u32 table[count], u32 offset[count].
// Layout 0's seed is the file id and layout k's seed is table[k-1]; the table's last entry is the
// count. Five of five suspend files list exactly the rooms of the layout found this way.
// At each offset: u32 size, u8 2 (zlib), u32 BE raw size, u32 BE zlib size, then the zlib data.
// Layout: u32 BE object count, then per object: packed 2, class path, packed field count and
// the fields. A field is a name and a value whose type comes from the reflected property
// (Returnal-Returnal-Win64-Shipping.dll). Counts and object references are UE packed ints
// (SerializeIntPacked: 7 bits a byte, low bit set when more follow). Rooms are a fixed record:
// metadata path, matrix, parent room, generation tags, debug colour.

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { inflateSync } from 'node:zlib'

type Ty = 'int' | 'float' | 'bool' | 'str' | 'obj' | 'struct' | 'rooms' | { array: Ty } | { map: [Ty, Ty] }
type Value = number | boolean | string | Value[] | { [k: string]: Value } | null

const STR_MAP: Ty = { map: ['str', 'str'] }

// Object classes, from the reflected UClass properties.
const CLASSES: Record<string, Record<string, Ty>> = {
  LevelGenMap: {
    MapBounds: 'struct', Rooms: 'rooms', OpenDoors: { array: 'struct' }, UsedDoors: { array: 'struct' },
    ClosedDoors: { array: 'struct' }, Locators: { array: 'struct' }, ObjectDatas: { array: 'struct' },
    RuntimeObjectDatas: { array: 'obj' }, b2DCollisionsForRooms: 'bool',
  },
  LevelGenRoomDoor: { Tranform: 'struct', TranformMtx: 'struct', DoorType: 'str', DoorAttributes: STR_MAP },
  LevelGenRoomLocator: { Tranform: 'struct', LevelName: 'str', TranformMtx: 'struct', LocatorType: 'str', LocatorAttributes: STR_MAP },
  LevelGenRoomObjectData: { Transform: 'struct', Guid: 'struct', Parameters: STR_MAP, ActorTags: { array: 'str' }, ComponentTags: { array: 'str' } },
}

// Struct fields by name: the map's door, locator and object-data instances, and the core
// structs (Vector, Quat, Plane, Matrix, Transform, Box, Guid), whose fields are written by name too.
const FIELDS: Record<string, Ty> = {
  Door: 'obj', Locator: 'obj', ObjectData: 'obj', Comp: 'obj',
  RoomIndex: 'int', RoomIndexDest: 'int', ReferredRoomIndex: 'int',
  SelectedActorClass: 'str', CollisionHandlingMethod: 'str', SpawnBehavior: 'str',
  Parameters: STR_MAP, ActorEvents: { array: 'str' },
  Transform: 'struct', Tranform: 'struct', TranformMtx: 'struct', Rotation: 'struct', Translation: 'struct',
  Scale3D: 'struct', XPlane: 'struct', YPlane: 'struct', ZPlane: 'struct', WPlane: 'struct', Min: 'struct',
  Max: 'struct', Guid: 'struct', MapBounds: 'struct',
  X: 'float', Y: 'float', Z: 'float', W: 'float', A: 'int', B: 'int', C: 'int', D: 'int', IsValid: 'bool',
}

class Reader {
  pos = 0
  private readonly dv: DataView
  constructor(readonly b: Uint8Array) {
    this.dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
  }
  need(n: number): void {
    if (this.pos + n > this.b.length) throw new Error(`read past end at ${this.pos}`)
  }
  u8(): number {
    this.need(1)
    return this.b[this.pos++]!
  }
  i32(): number {
    this.need(4)
    const v = this.dv.getInt32(this.pos, true)
    this.pos += 4
    return v
  }
  u32(): number {
    this.need(4)
    const v = this.dv.getUint32(this.pos, true)
    this.pos += 4
    return v
  }
  u32be(): number {
    this.need(4)
    const v = this.dv.getUint32(this.pos, false)
    this.pos += 4
    return v
  }
  f32(): number {
    this.need(4)
    const v = this.dv.getFloat32(this.pos, true)
    this.pos += 4
    return v
  }
  packed(): number {
    let v = 0
    for (let shift = 0; ; shift += 7) {
      const byte = this.u8()
      v += (byte >> 1) * 2 ** shift
      if (!(byte & 1)) return v
      if (shift > 28) throw new Error(`bad packed int at ${this.pos}`)
    }
  }
  fstr(): string {
    const n = this.i32()
    if (n === 0) return ''
    const len = n > 0 ? n : -n * 2
    this.need(len)
    const s = (n > 0 ? LATIN1 : UTF16).decode(this.b.subarray(this.pos, this.pos + len - (n > 0 ? 1 : 2)))
    this.pos += len
    return s
  }
}

const LATIN1 = new TextDecoder('latin1')
const UTF16 = new TextDecoder('utf-16le')

// Struct fields the analysis never reads: parsed to advance, but not kept.
const SKIP = new Set(['Transform', 'Tranform', 'TranformMtx', 'MapBounds', 'Guid'])
let skipping = SKIP

export interface Room {
  path: string
  name: string
  x: number
  y: number
  z: number
  /** The room's FMatrix, 16 floats in row order: world = local × m, so wx = x·m[0] + y·m[4] + z·m[8] + m[12] (RE-113). */
  m: number[]
  parent: number
  tags: string[]
}

export interface LayoutObject {
  kind: number
  cls: string
  fields: Record<string, Value>
}

export interface Layout {
  objects: LayoutObject[]
  rooms: Room[]
  map: Record<string, Value>
}

function readValue(r: Reader, ty: Ty, keep = true): Value {
  if (ty === 'int') return r.i32()
  if (ty === 'float') return r.f32()
  if (ty === 'bool') return r.u8() !== 0
  if (ty === 'str') return r.fstr()
  if (ty === 'obj') return r.packed()
  if (ty === 'struct') return readStruct(r, FIELDS, keep)
  if (ty === 'rooms') throw new Error('rooms outside the map')
  if ('array' in ty) {
    const n = r.packed()
    const out: Value[] = []
    for (let k = 0; k < n; k++) {
      const v = readValue(r, ty.array, keep)
      if (keep) out.push(v)
    }
    return keep ? out : null
  }
  const n = r.packed()
  const out: Record<string, Value> = {}
  for (let k = 0; k < n; k++) {
    const key = String(readValue(r, ty.map[0], keep))
    const v = readValue(r, ty.map[1], keep)
    if (keep) out[key] = v
  }
  return keep ? out : null
}

function readStruct(r: Reader, table: Record<string, Ty>, keep = true): Record<string, Value> | null {
  const n = r.packed()
  const out: Record<string, Value> = {}
  for (let k = 0; k < n; k++) {
    const at = r.pos
    const name = r.fstr()
    const ty = table[name] ?? FIELDS[name]
    if (!ty) throw new Error(`unknown field '${name}' at ${at}`)
    const v = readValue(r, ty, keep && !skipping.has(name))
    if (keep && !skipping.has(name)) out[name] = v
  }
  return keep ? out : null
}

function readRooms(r: Reader): Room[] {
  const n = r.packed()
  const rooms: Room[] = []
  for (let k = 0; k < n; k++) {
    const path = r.fstr()
    const m: number[] = []
    for (let j = 0; j < 16; j++) m.push(r.f32())
    const parent = r.i32()
    const nt = r.i32()
    if (nt < 0 || nt > 1000) throw new Error(`room ${k}: bad tag count ${nt}`)
    const tags: string[] = []
    for (let j = 0; j < nt; j++) tags.push(r.fstr())
    r.need(4)
    r.pos += 4 // debug colour
    const name = path.slice(path.lastIndexOf('.') + 1).replace(/^META_/, '')
    rooms.push({ path, name, x: m[12]!, y: m[13]!, z: m[14]!, m, parent, tags })
  }
  return rooms
}

/** keepAll keeps the transforms the analysis skips (door, locator and object positions). */
export function parseLayout(payload: Uint8Array, keepAll = false): Layout {
  skipping = keepAll ? new Set<string>() : SKIP
  const r = new Reader(payload)
  const count = r.u32be()
  const objects: LayoutObject[] = []
  let rooms: Room[] = []
  for (let i = 0; i < count; i++) {
    const kind = r.packed()
    const path = r.fstr()
    const cls = path.slice(path.lastIndexOf('.') + 1)
    const table = CLASSES[cls]
    if (!table) throw new Error(`object ${i}: unknown class ${path}`)
    const n = r.packed()
    const fields: Record<string, Value> = {}
    for (let k = 0; k < n; k++) {
      const name = r.fstr()
      const ty = table[name] ?? FIELDS[name]
      if (!ty) throw new Error(`object ${i} (${cls}): unknown field '${name}' at ${r.pos}`)
      if (ty === 'rooms') rooms = readRooms(r)
      else if (skipping.has(name)) readValue(r, ty, false)
      else fields[name] = readValue(r, ty)
    }
    objects.push({ kind, cls, fields })
  }
  if (r.pos !== payload.length) throw new Error(`${payload.length - r.pos} bytes left after ${count} objects`)
  if (objects[0]?.cls !== 'LevelGenMap') throw new Error('first object is not the map')
  return { objects, rooms, map: objects[0].fields }
}

export interface LayoutFile {
  fileId: number
  /** Per layout: the value a save's `LayoutSeed` holds (unsigned) when that layout is loaded. */
  seeds: number[]
  payload(index: number): Uint8Array
}

export function parseFile(bytes: Uint8Array): LayoutFile {
  const r = new Reader(bytes)
  const count = r.u32()
  const fileId = r.u32()
  if (count < 1 || 8 + 8 * count > bytes.length) throw new Error(`bad layout count ${count}`)
  const table: number[] = []
  for (let k = 0; k < count; k++) table.push(r.u32())
  if (table[count - 1] !== count) throw new Error(`seed table ends in ${table[count - 1]}, not the count ${count}`)
  const seeds = [fileId, ...table.slice(0, count - 1)]
  const offsets: number[] = []
  for (let k = 0; k < count; k++) offsets.push(r.u32())
  return {
    fileId,
    seeds,
    payload(index: number): Uint8Array {
      const at = offsets[index]
      if (at === undefined) throw new Error(`no layout ${index}`)
      const rr = new Reader(bytes)
      rr.pos = at
      const size = rr.u32()
      const method = rr.u8()
      const raw = rr.u32be()
      const packed = rr.u32be()
      if (method !== 2 || size !== 9 + packed) throw new Error(`layout ${index}: record header ${method}/${size}/${packed}`)
      rr.need(packed)
      const out = new Uint8Array(inflateSync(bytes.subarray(rr.pos, rr.pos + packed)))
      if (out.length !== raw) throw new Error(`layout ${index}: ${out.length} bytes, header says ${raw}`)
      return out
    },
  }
}

// ---- analysis

export interface Spawn {
  room: number
  type: string
  actor: string
}

function doorsOf(l: Layout, key: string): { from: number; to: number; type: string }[] {
  const list = (l.map[key] as Record<string, Value>[] | undefined) ?? []
  return list.map((d) => {
    const obj = l.objects[d.Door as number]
    return { from: d.RoomIndex as number, to: d.RoomIndexDest as number, type: String(obj?.fields.DoorType ?? '') }
  })
}

export function spawnsOf(l: Layout): Spawn[] {
  const list = (l.map.Locators as Record<string, Value>[] | undefined) ?? []
  return list.map((s) => {
    const obj = l.objects[s.Locator as number]
    const actor = String(s.SelectedActorClass ?? '')
    return { room: s.RoomIndex as number, type: String(obj?.fields.LocatorType ?? ''), actor: actor.slice(actor.lastIndexOf('.') + 1).replace(/_C$/, '') }
  })
}

/** Breadth-first room hops and walked distance (sum of room-origin gaps, metres) from one room. */
/**
 * Links between door-connected groups of rooms, which some biomes use instead of doors
 * (inferred from room types, untested in game):
 * - Crimson Wastes: a Teleport room in a group without a TeleportEnd leads to the TeleportEnd
 *   group; a Teleport room in that group leads to the Boss room.
 * - Derelict Citadel: PreBoss leads to the separate JudgeBoss room.
 * - Fractured Wastes: an EagleNest room leads to the EagleNest of another group.
 * Each link counts as one room and no walked distance.
 */
function groupLinks(l: Layout, adj: number[][], typeOf: (k: number) => string): [number, number][] {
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
  return links
}

/** Also the room each room is reached from on that walk (`parent`, -1 for the start and unreached rooms). */
export function walk(l: Layout, start: number, typeOf: (k: number) => string = () => ''): { hops: number[]; metres: number[]; parent: number[] } {
  const adj = l.rooms.map(() => [] as number[])
  for (const d of doorsOf(l, 'UsedDoors')) {
    if (d.from >= 0 && d.to >= 0 && d.from < adj.length && d.to < adj.length) {
      adj[d.from]!.push(d.to)
      adj[d.to]!.push(d.from)
    }
  }
  const linked = new Set<string>()
  for (const [a, b] of groupLinks(l, adj, typeOf)) {
    adj[a]!.push(b)
    adj[b]!.push(a)
    linked.add(`${a}-${b}`).add(`${b}-${a}`)
  }
  const hops = l.rooms.map(() => -1)
  const metres = l.rooms.map(() => -1)
  const parent = l.rooms.map(() => -1)
  hops[start] = 0
  metres[start] = 0
  const queue = [start]
  for (let i = 0; i < queue.length; i++) {
    const a = queue[i]!
    for (const b of adj[a]!) {
      if (hops[b] !== -1) continue
      hops[b] = hops[a]! + 1
      parent[b] = a
      const ra = l.rooms[a]!
      const rb = l.rooms[b]!
      metres[b] = metres[a]! + (linked.has(`${a}-${b}`) ? 0 : Math.hypot(rb.x - ra.x, rb.y - ra.y, rb.z - ra.z) / 100)
      queue.push(b)
    }
  }
  return { hops, metres, parent }
}

function countBy<T>(items: T[], key: (t: T) => string): string {
  const m = new Map<string, number>()
  for (const t of items) {
    const k = key(t)
    if (k) m.set(k, (m.get(k) ?? 0) + 1)
  }
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => `${k}:${n}`).join(' ')
}

export function loadTypes(file?: string): Map<string, string> {
  const m = new Map<string, string>()
  if (!file) return m
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [name, type] = line.split('\t')
    if (name && type) m.set(name.replace(/^META_/, '').toLowerCase(), type)
  }
  return m
}

const COLUMNS = [
  'generator', 'flags', 'variant', 'file', 'index', 'seed', 'rooms', 'mainpath', 'start',
  'boss', 'boss_hops', 'boss_m', 'route_hops', 'route_m', 'route_via', 'exits', 'keys', 'keys_tour', 'reward_rooms', 'shops', 'locked', 'spawns', 'health', 'max_hp', 'room_types', 'actors',
]

// Generation tags are FNames, so case varies (shipped `MainPath`, generated `Mainpath`).
export const hasTag = (r: Room, tag: string): boolean => r.tags.some((t) => t.toLowerCase() === tag.toLowerCase())

/** The start room: tagged Start, else of room type Start, else the first room (the generator's root). */
export function startOf(l: Layout, typeOf: (k: number) => string): number {
  const tagged = l.rooms.findIndex((r) => hasTag(r, 'Start'))
  if (tagged >= 0) return tagged
  const typed = l.rooms.findIndex((_, k) => typeOf(k) === 'Start')
  return typed >= 0 ? typed : l.rooms.length ? 0 : -1
}

/**
 * The room a first visit must reach before the boss, from the layout's story flags (the folder),
 * and the room the run continues from (user reports, 21 Dec 2026):
 * - Citadel with CitadelFirstplay unset: the tower is activated at the end of the climb, and a
 *   teleporter at the top brings you down to the start of the bridge. Here the climb's end is the
 *   main-path room farthest from the start outside the central tower, and the bridge starts in the
 *   room the central tower's base hangs from (both inferred from the layout). The teleport counts as
 *   one room and no distance.
 * - UnderwaterRuins with EyeOfTruthIntro unset: the Delphic Visor first, in
 *   `UR_EyeOfTruthPlatform_00`; the run walks on from there.
 */
export function detourOf(l: Layout, generator: string, flags: string, hops: number[], typeOf: (k: number) => string): { via: number; resume: number; teleport: boolean } | null {
  if (generator === 'Citadel' && flags === '0') {
    const ends = l.rooms.map((r, k) => ({ r, k })).filter(({ r, k }) => hasTag(r, 'Mainpath') && !r.tags.some((t) => /tower/i.test(t)) && hops[k]! >= 0)
    const via = ends.sort((a, b) => hops[b.k]! - hops[a.k]!)[0]?.k
    const base = l.rooms.findIndex((_, k) => typeOf(k) === 'CentralTower')
    const bridge = base >= 0 ? l.rooms[base]!.parent : -1
    if (via === undefined) return null
    return bridge >= 0 ? { via, resume: bridge, teleport: true } : { via, resume: via, teleport: false }
  }
  if (generator === 'UnderwaterRuins' && flags.length === 2 && flags[1] === '0') {
    const via = l.rooms.findIndex((r) => /EyeOfTruthPlatform/i.test(r.name))
    return via >= 0 ? { via, resume: via, teleport: false } : null
  }
  return null
}

function analyse(l: Layout, types: Map<string, string>, generator = '', flags = ''): Record<string, string | number> {
  const typeOf = (k: number): string => types.get(l.rooms[k]!.name.toLowerCase()) ?? ''
  const start = startOf(l, typeOf)
  const w = start >= 0 ? walk(l, start, typeOf) : null
  const bosses = l.rooms.map((_, k) => k).filter((k) => typeOf(k) === 'Boss' || /_Boss_/i.test(l.rooms[k]!.name))
  const exits = l.rooms.map((_, k) => k).filter((k) => typeOf(k) === 'BiomeExit' || /_Exit/i.test(l.rooms[k]!.name))
  const boss = bosses[0]
  const detour = w ? detourOf(l, generator, flags, w.hops, typeOf) : null
  const way = detour?.via ?? -1
  const fromWay = detour ? walk(l, detour.resume, typeOf) : null
  const tp = detour?.teleport ? 1 : 0
  const routeHops = boss === undefined || !w ? -1 : detour && fromWay ? w.hops[way]! + tp + fromWay.hops[boss]! : w.hops[boss]!
  const routeM = boss === undefined || !w ? -1 : detour && fromWay ? w.metres[way]! + fromWay.metres[boss]! : w.metres[boss]!
  const keys = l.rooms.map((_, k) => k).filter((k) => typeOf(k) === 'BiomeKey').map((k) => (w ? w.hops[k]! : -1)).sort((a, b) => a - b)
  const spawns = spawnsOf(l)
  const items = spawns.filter((s) => s.actor)
  return {
    rooms: l.rooms.length,
    mainpath: l.rooms.filter((r) => hasTag(r, 'Mainpath')).length,
    start: start >= 0 ? l.rooms[start]!.name : '',
    boss: boss !== undefined ? l.rooms[boss]!.name : '',
    boss_hops: boss !== undefined && w ? w.hops[boss]! : '',
    boss_m: boss !== undefined && w && w.metres[boss]! >= 0 ? Math.round(w.metres[boss]!) : '',
    route_hops: routeHops >= 0 ? routeHops : '',
    route_m: routeM >= 0 ? Math.round(routeM) : '',
    route_via: detour ? `${l.rooms[way]!.name}${detour.teleport ? ` > teleport > ${l.rooms[detour.resume]!.name}` : ''}` : '',
    exits: exits.map((k) => `${l.rooms[k]!.name}@${w ? w.hops[k] : '?'}`).join(' '),
    keys: keys.join(' '),
    keys_tour: keys.length && keys.every((h) => h >= 0) ? 2 * keys.reduce((a, b) => a + b, 0) : '',
    reward_rooms: l.rooms.filter((_, k) => /reward/i.test(typeOf(k)) || /_Reward/i.test(l.rooms[k]!.name)).length,
    shops: l.rooms.filter((_, k) => typeOf(k) === 'Shop' || /Shop/i.test(l.rooms[k]!.name)).length,
    locked: doorsOf(l, 'UsedDoors').filter((d) => /Locked/i.test(d.type)).length,
    spawns: spawns.length,
    health: items.filter((s) => /^BP_ColHP(?!_MaxHPUp)/.test(s.actor)).length,
    max_hp: items.filter((s) => /MaxHPUp/.test(s.actor)).length,
    room_types: countBy(l.rooms.map((_, k) => k), typeOf),
    actors: countBy(items, (s) => s.actor),
  }
}

function* walkFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walkFiles(p)
    else if (name.endsWith('.biolayout')) yield p
  }
}

function where(root: string, file: string): { generator: string; flags: string; variant: string } {
  const parts = relative(root, file).split(sep)
  const g = parts.findIndex((p) => p.startsWith('Default__'))
  const rest = parts.slice(g + 1, -1)
  return {
    generator: (parts[g] ?? '').replace(/^Default__BP_AngenLevelGen_/, '').replace(/_C$/, ''),
    flags: rest[0] ?? '',
    variant: rest.slice(1).join('/'),
  }
}

function main(): void {
  const [cmd, a, b, c] = process.argv.slice(2)
  if (cmd === 'show' && a) {
    const f = parseFile(new Uint8Array(readFileSync(a)))
    const index = Number(b ?? 0)
    const l = parseLayout(f.payload(index))
    console.log(`file ${f.fileId}, layout ${index} of ${f.seeds.length}, seed ${f.seeds[index]}, ${l.objects.length} objects`)
    const types = loadTypes(c)
    const typeOf = (k: number): string => types.get(l.rooms[k]!.name.toLowerCase()) ?? ''
    const w = walk(l, Math.max(0, startOf(l, typeOf)), typeOf)
    l.rooms.forEach((r, k) =>
      console.log(`  [${k}] ${r.name}  hops ${w.hops[k]}  at ${Math.round(r.x / 100)},${Math.round(r.y / 100)},${Math.round(r.z / 100)} m  parent ${r.parent}  ${r.tags.join(',')}`),
    )
    for (const key of ['UsedDoors', 'ClosedDoors', 'OpenDoors']) console.log(`${key}: ${doorsOf(l, key).map((d) => `${d.from}-${d.to}${d.type ? `(${d.type})` : ''}`).join(' ')}`)
    console.log(`spawns: ${spawnsOf(l).map((s) => `[${s.room}] ${s.type}${s.actor ? `=${s.actor}` : ''}`).join(', ')}`)
    return
  }
  if (cmd === 'seed' && a && b) {
    // Is a save's LayoutSeed (signed or unsigned) one of the file's per-layout values?
    const f = parseFile(new Uint8Array(readFileSync(a)))
    const want = Number(b) >>> 0
    const k = f.seeds.indexOf(want)
    console.log(k >= 0 ? `seed ${b} (${want}) is layout ${k} of ${f.seeds.length}` : `seed ${b} (${want}) is not in the table of ${f.seeds.length}`)
    return
  }
  if (cmd === 'catalog' && a && b) {
    const types = loadTypes(c)
    const rows = [COLUMNS.join('\t')]
    let files = 0
    let layouts = 0
    const failures: string[] = []
    for (const file of walkFiles(a)) {
      files++
      const loc = where(a, file)
      let f: LayoutFile
      try {
        f = parseFile(new Uint8Array(readFileSync(file)))
      } catch (e) {
        failures.push(`${file}: ${(e as Error).message}`)
        continue
      }
      for (let k = 0; k < f.seeds.length; k++) {
        try {
          const row = { ...loc, file: f.fileId, index: k, seed: f.seeds[k]!, ...analyse(parseLayout(f.payload(k)), types, loc.generator, loc.flags) }
          rows.push(COLUMNS.map((col) => String((row as Record<string, unknown>)[col] ?? '')).join('\t'))
          layouts++
        } catch (e) {
          failures.push(`${file} #${k}: ${(e as Error).message}`)
        }
      }
      if (files % 100 === 0) console.error(`${files} files, ${layouts} layouts`)
    }
    writeFileSync(b, rows.join('\n') + '\n')
    console.log(`${files} files, ${layouts} layouts, ${failures.length} failures -> ${b}`)
    for (const x of failures.slice(0, 20)) console.log(`  ${x}`)
    return
  }
  throw new Error('usage: layouts show FILE [INDEX] | layouts catalog ROOT OUT.tsv [TYPES.tsv]')
}

if (process.argv[1] && /layouts\.(m?js|ts)$/.test(process.argv[1])) main()
