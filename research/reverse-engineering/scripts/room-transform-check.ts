// Checks how a room's matrix in a layout file takes room space to world space. Reads one layout file.
//
//   tsx room-transform-check.ts LAYOUTS.ts FILE.biolayout [INDEX]
//
// LAYOUTS.ts is a copy of ../../cut-content/scripts/layouts.ts whose readRooms keeps the room's 16 floats
// as `m` (the shipped reader keeps only m[12..14]). One line makes it:
//
//   sed -E 's/z: m\[14\]!, parent, tags \}\)/z: m[14]!, parent, tags, m } as Room)/' layouts.ts > layouts-m.ts
//
// A layout holds each used door twice: the door object with its transform in room space, and the door
// instance with its matrix in world space. The script takes every used door's room-space position
// through the room's matrix both ways and counts how often each lands on the world position.
//
//   rows:    world = x * row0 + y * row1 + z * row2 + row3    (m[0..2], m[4..6], m[8..10], m[12..14])
//   columns: the transposed reading
//
// Result on four Overgrown Ruins layouts (23 Dec 2026): 243 of 243 doors within 0.015 cm with rows;
// the transposed reading fits only the doors of rooms that are not turned.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

type V = { x: number; y: number; z: number }

async function main(): Promise<void> {
  const [reader, file, indexArg] = process.argv.slice(2)
  if (!reader || !file) throw new Error('usage: tsx room-transform-check.ts LAYOUTS.ts FILE.biolayout [INDEX]')
  const { parseFile, parseLayout } = (await import(pathToFileURL(resolve(reader)).href)) as {
    parseFile: (b: Uint8Array) => { payload(i: number): Uint8Array }
    parseLayout: (p: Uint8Array, keepAll: boolean) => { rooms: { name: string; m?: number[] }[]; objects: { fields: Record<string, any> }[]; map: Record<string, any> }
  }
  const layout = parseLayout(parseFile(new Uint8Array(readFileSync(file))).payload(Number(indexArg ?? 0)), true)
  if (!layout.rooms[0]?.m) throw new Error('this reader does not keep the room matrix: see the header')
  const vec = (t: { X: number; Y: number; Z: number }): V => ({ x: t.X, y: t.Y, z: t.Z })
  const rows = (v: V, m: number[]): V => ({ x: v.x * m[0]! + v.y * m[4]! + v.z * m[8]! + m[12]!, y: v.x * m[1]! + v.y * m[5]! + v.z * m[9]! + m[13]!, z: v.x * m[2]! + v.y * m[6]! + v.z * m[10]! + m[14]! })
  const columns = (v: V, m: number[]): V => ({ x: v.x * m[0]! + v.y * m[1]! + v.z * m[2]! + m[12]!, y: v.x * m[4]! + v.y * m[5]! + v.z * m[6]! + m[13]!, z: v.x * m[8]! + v.y * m[9]! + v.z * m[10]! + m[14]! })
  const dist = (a: V, b: V): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
  let n = 0, turned = 0, okRows = 0, okColumns = 0, worst = 0
  for (const d of layout.map.UsedDoors as any[]) {
    const m = layout.rooms[d.RoomIndex]!.m!
    const local = vec(layout.objects[d.Door]!.fields.Tranform.Translation)
    const world = vec(d.Transform.WPlane)
    if (Math.abs(m[0]! - 1) > 1e-4 || Math.abs(m[5]! - 1) > 1e-4) turned++
    const a = dist(rows(local, m), world)
    n++
    if (a < 1) okRows++
    if (dist(columns(local, m), world) < 1) okColumns++
    worst = Math.max(worst, a)
  }
  console.log(`${n} used doors, ${turned} in turned rooms; rows: ${okRows} within 1 cm (worst ${worst.toFixed(4)} cm); columns: ${okColumns}`)
}

main()
