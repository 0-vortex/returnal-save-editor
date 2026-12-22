// Prints the player's weapon from each suspend file under the given save folders, and that
// weapon's trait progress from the profile next to it. Read-only.
//
//   npx esbuild research/reverse-engineering/scripts/weapon.ts --bundle --platform=node --format=esm --outfile=OUT/weapon.mjs
//   node OUT/weapon.mjs saves/*
//
// Per folder: weapon class and level; each trait's type, slot, level, unlock goal and progress
// (types and slots as in ../weapon-traits.md); the stat blocks as type:level; then the profile's
// WeaponTraitsProgress for that weapon and its inventory trait records (kills in brackets).
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { load } from '../../../src/lib/save/gvas'

type Any = any
const get = (o: Any, name: string): Any => o?.props?.find((p: Any) => p.name === name)?.value
function findDeep(o: Any, name: string, depth = 0): Any {
  if (!o || depth > 8) return undefined
  if (Array.isArray(o)) { for (const x of o) { const r = findDeep(x, name, depth + 1); if (r !== undefined) return r } return undefined }
  if (typeof o !== 'object') return undefined
  if (Array.isArray(o.props)) {
    const hit = o.props.find((p: Any) => p.name === name)
    if (hit) return hit.value
    for (const p of o.props) { const r = findDeep(p.value, name, depth + 1); if (r !== undefined) return r }
  }
  return undefined
}
const flat = (s: Any) => Object.fromEntries((s?.props ?? []).map((p: Any) => [p.name, p.value]))
for (const dir of process.argv.slice(2)) {
  const files = readdirSync(dir)
  const sus = files.find((f) => f.endsWith('.susres.sav'))
  if (!sus) continue
  const s = load(new Uint8Array(readFileSync(join(dir, sus)))) as Any
  const w = findDeep(s, 'PlayerWeapon')
  if (!w) { console.log(`${dir}: no PlayerWeapon`); continue }
  const cls = String(get(w, 'WeaponClass') ?? '').replace(/^.*\./, '')
  const traits = (get(w, 'Traits') ?? []).map(flat)
  const blocks = (get(w, 'StatBlocks') ?? []).map(flat)
  console.log(`${dir}: ${cls} level ${get(w, 'WeaponLevel') ?? 0}`)
  for (const t of traits) console.log(`    trait type ${t.Type} slot ${t.Slot} level ${t.Level} goal ${t.UnlockGoal ?? 0} progress ${t.UnlockProgress ?? 0}`)
  console.log(`    stat blocks ${blocks.map((b: Any) => `${b.Type}:${b.Level ?? 0}`).join(' ')}`)
  if (existsSync(join(dir, 'SaveProfile.sav'))) {
    const p = load(new Uint8Array(readFileSync(join(dir, 'SaveProfile.sav')))) as Any
    const prog = findDeep(p, 'WeaponTraitsProgress') ?? []
    for (const e of prog) {
      const f = flat(e)
      if (String(f.WeaponName) !== cls) continue
      console.log(`    profile ${f.WeaponName}: ${(f.TraitsData ?? []).map(flat).map((t: Any) => `${t.Name}=${t.UnlockedLevel ?? 0}(${t.NextLevelProgress ?? 0})`).join(', ')}`)
    }
    const inv = findDeep(p, 'WeaponTraits') ?? []
    const mine = inv.map(flat).filter((t: Any) => String(t.Name).startsWith(cls + '.') || String(t.Name).startsWith('AltFire.'))
    console.log(`    inventory ${mine.map((t: Any) => `${String(t.Name).replace(cls + '.', '')}=${t.UnlockedLevel ?? 0}(${t.NextLevelProgress ?? 0})`).join(', ')}`)
  }
}
