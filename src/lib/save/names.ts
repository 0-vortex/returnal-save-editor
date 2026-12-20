// Every name-like value in a save (FNames, enum values, short strings), grouped by
// field path with array indices dropped. A finished save read this way lists the
// exact names the game writes for unlocks, flags, traits and abilities.

import { str } from './bytes'
import type { Prop, Save, Value } from './gvas'

export interface NameGroup {
  path: string
  values: string[]
}

const NAMEISH = new Set(['NameProperty', 'EnumProperty', 'StrProperty', 'ObjectProperty'])
const MAX_LEN = 160

function add(out: Map<string, Set<string>>, path: string, v: Value): void {
  if (v === null || typeof v === 'number') return
  const s = typeof v === 'string' ? v : 'u16' in v ? v.u16 : null
  if (s === null || s === '' || s === 'None' || s.length > MAX_LEN) return
  if (!out.has(path)) out.set(path, new Set())
  out.get(path)!.add(s)
}

function walk(props: Prop[], prefix: string, out: Map<string, Set<string>>): void {
  for (const p of props) {
    if (p.raw !== undefined || p.value === undefined) continue
    const path = prefix + p.name
    const v = p.value
    if (p.type === 'StructProperty') {
      if (v && typeof v === 'object' && 'props' in v) walk(v.props, `${path}.`, out)
    } else if (p.type === 'ArrayProperty' || p.type === 'SetProperty') {
      if (!Array.isArray(v)) continue
      for (const e of v) {
        if (e && typeof e === 'object' && !Array.isArray(e) && 'props' in e) walk(e.props, `${path}[].`, out)
        else if (NAMEISH.has(p.inner ?? '')) add(out, `${path}[]`, e)
      }
    } else if (p.type === 'MapProperty') {
      for (const pair of v as Value[][]) {
        const [k, val] = pair
        if (k && typeof k === 'object' && !Array.isArray(k) && 'props' in k) walk(k.props, `${path}{key}.`, out)
        else if (NAMEISH.has(p.ktype ?? '')) add(out, `${path}{key}`, k!)
        if (val && typeof val === 'object' && !Array.isArray(val) && 'props' in val) walk(val.props, `${path}{}.`, out)
        else if (NAMEISH.has(p.vtype ?? '')) add(out, `${path}{}`, val!)
      }
    } else if (NAMEISH.has(p.type)) {
      add(out, path, v)
    }
  }
}

export function names(save: Save): NameGroup[] {
  const out = new Map<string, Set<string>>()
  walk(save.props, '', out)
  return [...out.entries()]
    .map(([path, set]) => ({ path, values: [...set].sort((a, b) => a.localeCompare(b)) }))
    .sort((a, b) => a.path.localeCompare(b.path))
}

export const saveClassName = (save: Save): string => str(save.header.saveClass)
