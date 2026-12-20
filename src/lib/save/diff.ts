// Field-level diff: flatten a save into path -> leaf value, then compare.

import { type FStr, str } from './bytes'
import type { Prop, Save, Value } from './gvas'

export type Leaf = number | string | null | FStr[] | Value[]

export interface Change {
  op: '+' | '-' | '~'
  path: string
  before?: Leaf
  after?: Leaf
}

function leafOf(v: Value): Leaf {
  if (v === null || typeof v === 'number' || typeof v === 'string') return v
  if (Array.isArray(v)) return v
  if ('u16' in v) return `u16:${v.u16}`
  if ('guid' in v) return v.guid
  if ('bytes' in v) return `bytes:${v.bytes}`
  if ('tags' in v) return v.tags
  if ('path' in v) return `${str(v.path)}:${str(v.sub)}`
  return null
}

function flatAny(v: Value, key: string, out: Map<string, Leaf>): void {
  if (v !== null && typeof v === 'object' && !Array.isArray(v) && 'props' in v) flatten(v.props, `${key}.`, out)
  else out.set(key, leafOf(v))
}

export function flatten(props: Prop[], prefix = '', out = new Map<string, Leaf>()): Map<string, Leaf> {
  for (const p of props) {
    const key = prefix + p.name + (p.index ? `#${p.index}` : '')
    if (p.raw !== undefined) {
      out.set(key, `raw:${p.raw}`)
      continue
    }
    const v = p.value!
    if (p.type === 'StructProperty') {
      flatAny(v, key, out)
    } else if (p.type === 'ArrayProperty' || p.type === 'SetProperty') {
      if (!Array.isArray(v)) {
        out.set(key, leafOf(v))
      } else {
        out.set(`${key}.len`, v.length)
        v.forEach((e, i) => flatAny(e, `${key}[${i}]`, out))
      }
    } else if (p.type === 'MapProperty') {
      const items = v as Value[][]
      out.set(`${key}.len`, items.length)
      items.forEach(([k, val], i) => {
        flatAny(k!, `${key}[${i}].key`, out)
        flatAny(val!, `${key}[${i}].value`, out)
      })
    } else {
      out.set(key, leafOf(v))
    }
  }
  return out
}

const same = (a: Leaf | undefined, b: Leaf | undefined): boolean => JSON.stringify(a) === JSON.stringify(b)

export function diff(a: Save, b: Save): Change[] {
  const fa = flatten(a.props)
  const fb = flatten(b.props)
  const keys = [...new Set([...fa.keys(), ...fb.keys()])].sort()
  const rows: Change[] = []
  for (const h of Object.keys(a.header) as (keyof Save['header'])[]) {
    const before = JSON.stringify(a.header[h])
    const after = JSON.stringify(b.header[h])
    if (before !== after) rows.push({ op: '~', path: `<header>.${h}`, before, after })
  }
  for (const k of keys) {
    if (!fa.has(k)) rows.push({ op: '+', path: k, after: fb.get(k) })
    else if (!fb.has(k)) rows.push({ op: '-', path: k, before: fa.get(k) })
    else if (!same(fa.get(k), fb.get(k))) rows.push({ op: '~', path: k, before: fa.get(k), after: fb.get(k) })
  }
  return rows
}
