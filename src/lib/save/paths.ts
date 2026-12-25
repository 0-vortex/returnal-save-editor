// Dotted field paths (e.g. "GameState.GameplayFlags"), and the rules for what may be
// copied out of someone else's save.

import type { Editor, Field } from './editor'
import type { Prop, Save, Value } from './gvas'

export const OWNER = 'TouristSaveGame'

/** Never copied from another save: identities, online records and statistics. */
const BLOCKED = [
  /^PSNLinkData(\.|$)/,
  /^SocialPlayerState$/,
  /^SocialPlayerState\.(?!Clarity$)/,
  /^TimeslessTowerData(\.|$)/,
  /^Stats(\.|$)/,
  /^CachedServerConfig$/,
  /^CurrentMonitorID$/,
  /AccountId|Username|DisplayName/i,
  /^(AchievementsCompletion|HiddenAchievementsCompletion|SeenTrophies)(\.|\[|$)/,
]

export const copyable = (path: string): boolean => !BLOCKED.some((r) => r.test(path))

/** Never edited on this site (the project's rule): statistics, challenge and Tower submissions,
 *  and achievement records. */
const PROTECTED = [
  /^Stats(\.|\[|$)/,
  /^SocialPlayerState\.(ChallengeSubmissions|TimelessTowerSubmission)(\.|\[|$)/,
  /^(AchievementsCompletion|HiddenAchievementsCompletion|SeenTrophies)(\.|\[|$)/,
]

export const editable = (path: string): boolean => !PROTECTED.some((r) => r.test(path))

/** Paths read by online features or the platform: worth testing offline. */
export function riskOf(path: string): string | undefined {
  if (/^(AchievementsCompletion|HiddenAchievementsCompletion|SeenTrophies)(\.|$)/.test(path)) {
    return 'Achievement data: the game may award achievements or trophies when it reads it.'
  }
  if (path.startsWith('SocialPlayerState')) return 'SocialPlayerState also holds online pedestal and challenge data.'
  return undefined
}

export const isStruct = (v: Value | undefined): v is { props: Prop[] } =>
  !!v && typeof v === 'object' && !Array.isArray(v) && 'props' in v

/** The property at a dotted path, through struct fields only. */
export function propAt(props: Prop[], path: string): Prop | undefined {
  let list = props
  const segs = path.split('.')
  for (let i = 0; i < segs.length; i++) {
    const p = list.find((x) => x.name.toLowerCase() === segs[i]!.toLowerCase())
    if (!p || i === segs.length - 1) return p
    if (!isStruct(p.value)) return undefined
    list = p.value.props
  }
  return undefined
}

/** The schema field a dotted path names, if the game declares it. */
export function schemaField(ed: Editor, path: string): Field | undefined {
  let owner = OWNER
  const segs = path.split('.')
  try {
    for (let i = 0; i < segs.length; i++) {
      const f = ed.field(owner, segs[i]!)
      if (i === segs.length - 1) return f
      if (f.type !== 'Struct' || !f.struct) return undefined
      owner = f.struct
    }
  } catch {
    return undefined
  }
  return undefined
}

/** Walks to the props list holding the path's last field, creating structs on the way. */
export function parentFor(ed: Editor, save: Save, path: string): { props: Prop[]; owner: string; name: string } {
  const segs = path.split('.')
  let props = save.props
  let owner = OWNER
  for (const seg of segs.slice(0, -1)) {
    const s = ed.struct(props, owner, seg)
    props = s.props
    owner = s.struct
  }
  return { props, owner, name: segs[segs.length - 1]! }
}

export const keyOf = (v: Value, key: string): Value | undefined => (isStruct(v) ? v.props.find((p) => p.name === key)?.value : undefined)
