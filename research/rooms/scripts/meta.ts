// Reads the room metadata files (META_*.uasset, pakchunk1_s6 Maps/Metadata) into one JSON list:
// per room its type, theme, map, placement limit, attributes, doors (in the order of the room's
// Doors array) and locator types. Reads files only.
//
//   tsx meta.ts READER.ts METADATA_DIR OUT.json
//
// READER is the asset session's package reader (uasset.ts, `readPackage`), kept outside the repo
// in .claude/tmp/2026-12-21-fmodel/scripts/. METADATA_DIR holds the unpacked .uasset/.uexp pairs.

import { readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

interface Prop {
  name: string
  type: string
  value?: unknown
}
interface ExportData {
  name: string
  className: string
  path: string
  properties?: Prop[]
}

export interface MetaDoor {
  index: number
  object: string
  type: string
  attributes: Record<string, string>
  x: number
  y: number
  z: number
  yaw: number
}

export interface MetaRoom {
  meta: string
  name: string
  type: string
  theme: string
  map: string
  maxToPlace: number | null
  attributes: Record<string, string>
  canBeLockedDown: boolean | null
  hasTeleport: boolean | null
  doors: MetaDoor[]
  locators: Record<string, number>
  objectDatas: number
}

const prop = (e: ExportData | undefined, name: string): unknown => e?.properties?.find((p) => p.name === name)?.value

const structProp = (v: unknown, name: string): unknown =>
  (v as { props?: Prop[] } | undefined)?.props?.find((p) => p.name === name)?.value

const mapProp = (v: unknown): Record<string, string> => {
  const out: Record<string, string> = {}
  if (Array.isArray(v)) for (const kv of v as { key: unknown; value: unknown }[]) out[String(kv.key)] = String(kv.value ?? '')
  return out
}

const refs = (v: unknown): string[] => (Array.isArray(v) ? (v as unknown[]).map(String) : [])

/** Yaw in degrees of a rotation quaternion that turns only about Z (all room doors do). */
const yawOf = (q: { x: number; y: number; z: number; w: number } | undefined): number =>
  q ? Math.round(((2 * Math.atan2(q.z, q.w) * 180) / Math.PI + 360) % 360) : 0

async function main(): Promise<void> {
  const [reader, dir, out] = process.argv.slice(2)
  if (!reader || !dir || !out) throw new Error('usage: tsx meta.ts READER.ts METADATA_DIR OUT.json')
  const { readPackage } = (await import(pathToFileURL(resolve(reader)).href)) as {
    readPackage: (file: string, bytecode: boolean) => { exports: ExportData[] }
  }
  const rooms: MetaRoom[] = []
  for (const file of readdirSync(dir).filter((f) => /^META_.*\.uasset$/.test(f)).sort()) {
    const { exports } = readPackage(join(dir, file), false)
    const byPath = new Map(exports.map((e) => [e.path, e]))
    const info = exports.find((e) => e.className === 'LevelGenRoomInfo')
    if (!info) throw new Error(`${file}: no LevelGenRoomInfo`)
    const attrs = byPath.get(String(prop(info, 'Attributes') ?? ''))
    const doors = refs(prop(info, 'Doors')).map((path, index): MetaDoor => {
      const d = byPath.get(path)
      if (!d) throw new Error(`${file}: door ${path} not found`)
      const t = prop(d, 'Tranform')
      const at = structProp(t, 'Translation') as { x: number; y: number; z: number } | undefined
      return {
        index,
        object: d.name,
        type: String(prop(d, 'DoorType') ?? 'None'),
        attributes: mapProp(prop(d, 'DoorAttributes')),
        x: at?.x ?? 0,
        y: at?.y ?? 0,
        z: at?.z ?? 0,
        yaw: yawOf(structProp(t, 'Rotation') as { x: number; y: number; z: number; w: number } | undefined),
      }
    })
    const locators: Record<string, number> = {}
    for (const path of refs(prop(info, 'Locators'))) {
      const type = String(prop(byPath.get(path), 'LocatorType') ?? 'None')
      locators[type] = (locators[type] ?? 0) + 1
    }
    const bool = (v: unknown): boolean | null => (v === undefined ? null : Boolean(v))
    const max = prop(attrs, 'MaximumToPlace')
    rooms.push({
      meta: file.replace(/\.uasset$/, ''),
      name: String(prop(info, 'RoomName') ?? ''),
      type: String(prop(attrs, 'RoomType') ?? ''),
      theme: String(prop(attrs, 'RoomTheme') ?? ''),
      map: String(structProp(prop(info, 'StreamInfo'), 'StreamName') ?? ''),
      maxToPlace: typeof max === 'number' ? max : null,
      attributes: mapProp(prop(attrs, 'RoomAttributes')),
      canBeLockedDown: bool(prop(attrs, 'bCanBeLockedDown') ?? prop(info, 'bCanBeLockedDown')),
      hasTeleport: bool(prop(attrs, 'bRoomHasATeleport') ?? prop(info, 'bRoomHasATeleport')),
      doors,
      locators,
      objectDatas: refs(prop(info, 'ObjectDatas')).length,
    })
  }
  writeFileSync(out, JSON.stringify(rooms, null, 1))
  console.log(`${rooms.length} rooms, ${rooms.reduce((a, r) => a + r.doors.length, 0)} doors -> ${out}`)
}

await main()
