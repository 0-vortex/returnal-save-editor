// Removes what identifies a player from a save before it is shared: the PSN link (account ids and
// display name), other players' account ids (e.g. SocialPlayerState.CorpseReplyList[].LastModifiedAccountId),
// the cached server config and the monitor id. Removed fields fall back to the game's defaults;
// story flags, layouts, settings and progress are kept.
import type { Prop, Save, Value } from './save/gvas'
import { isStruct } from './save/paths'

const DROP_TOP = new Set(['psnlinkdata', 'cachedserverconfig', 'currentmonitorid'])
const DROP_ANY = /accountid$|^displayname$|username|onlineid|userid|playername/i

export function anonymize(save: Save): { save: Save; removed: string[] } {
  const s = structuredClone(save)
  const removed: string[] = []

  const walkValue = (v: Value | undefined, path: string) => {
    if (isStruct(v)) v.props = walkProps(v.props, path, false)
    else if (Array.isArray(v))
      v.forEach((e, i) => {
        if (Array.isArray(e)) e.forEach((x) => walkValue(x as Value, `${path}[${i}]`))
        else walkValue(e as Value, `${path}[${i}]`)
      })
  }

  const walkProps = (props: Prop[], path: string, top: boolean): Prop[] =>
    props.filter((p) => {
      const here = path ? `${path}.${p.name}` : p.name
      if ((top && DROP_TOP.has(p.name.toLowerCase())) || DROP_ANY.test(p.name)) {
        removed.push(here)
        return false
      }
      walkValue(p.value, here)
      return true
    })

  s.props = walkProps(s.props, '', true)
  return { save: s, removed }
}

/** Removed paths with list indices folded, e.g. "A.B[].C ×12". */
export function summarize(removed: string[]): string[] {
  const counts = new Map<string, number>()
  for (const r of removed) {
    const k = r.replace(/\[\d+\]/g, '[]')
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return [...counts].map(([k, n]) => (n > 1 ? `${k} ×${n}` : k))
}
