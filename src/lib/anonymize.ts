// Removes what identifies a player from a save before it is shared: the PSN link (account ids and
// display name), other players' account ids (e.g. SocialPlayerState.CorpseReplyList[].LastModifiedAccountId),
// ghost replays and corpse server keys (a replay carries its owner's id), leaderboard submissions
// and the Tower's best score (with the challenge, a rank or an exact score finds the player's name
// on the board), the cached server config, the monitor id, and any field the reader could not
// parse (it can't be checked). Removed fields fall back to the game's defaults; story flags,
// layouts, settings and progress are kept.
import type { Prop, Save, Value } from './save/gvas'
import { isStruct } from './save/paths'

const DROP_TOP = new Set(['psnlinkdata', 'cachedserverconfig', 'currentmonitorid'])
const DROP_ANY = /accountid$|^displayname$|username|onlineid|userid|playername|^ghostreplay$|^unsupportedreplay$|^payloadid$|^corpseid$/i
const DROP_PATH = /^SocialPlayerState\.(ChallengeSubmissions|TimelessTowerSubmission)$|^TimeslessTowerData\.BestScore$/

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
      const corpseKey = p.name.toLowerCase() === 'id' && /corpse/i.test(path)
      if ((top && DROP_TOP.has(p.name.toLowerCase())) || DROP_ANY.test(p.name) || DROP_PATH.test(here) || corpseKey) {
        removed.push(here)
        return false
      }
      if (p.raw !== undefined) {
        removed.push(`${here} (unreadable)`)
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
