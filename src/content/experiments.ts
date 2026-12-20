import type { Editor } from '~/lib/save/editor'
import type { Prop, Save, Value } from '~/lib/save/gvas'
import { copyable, keyOf, parentFor, riskOf } from '~/lib/save/paths'

// Each experiment is the baseline save plus one change, so an in-game result can be
// pinned on that change alone. Nothing here is confirmed until its result in game is.

export interface Experiment {
  id: string
  title: string
  /** true: the baseline's suspend files go back too, so the same cycle resumes.
   *  false: no suspend files, the game starts a new cycle from the save. */
  keepCycle: boolean
  proves: string
  lookAt: string
  basis: string
  /** What happened when it was tried in game, once it has been. */
  tested?: { status: Exclude<ResultStatus, 'untested'>; note: string }
  risk?: string
  apply: (ed: Editor, save: Save) => void
}

const OWNER = 'TouristSaveGame'

const addAbility = (name: string, level: number) => (ed: Editor, s: Save) => {
  const inv = ed.struct(s.props, OWNER, 'InventoryData')
  const arr = ed.ensure(inv.props, inv.struct, 'GameplayAbilities')
  ;(arr.value as unknown[]).push(ed.newStructElem('InventoryGameplayAbility', { AbilityName: name, AbilityLevel: level }))
}

export const EXPERIMENTS: Experiment[] = [
  {
    id: 'T01',
    title: 'Write path: FOV 15 → 25',
    keepCycle: true,
    proves: 'The game loads a save this site wrote. The file size changes, so a hidden checksum would fail here.',
    lookAt: 'Settings › Graphics shows FOV 25, and the game loads without a corrupt-save prompt.',
    basis: 'FOVModifier is a plain Int in TouristSaveGame; your save has 15.',
    tested: {
      status: 'worked',
      note: 'The game loaded it without complaint and kept everything else. FOV read 15 because it was checked in Settings › Graphics, which puts anything above 15 back to 15 (T01b).',
    },
    apply: (ed, s) => void ed.set(s.props, OWNER, 'FOVModifier', 25),
  },
  {
    id: 'T01b',
    title: 'Past the slider: FOV 60',
    keepCycle: true,
    proves:
      'Whether the game uses a FOV above the Graphics slider’s top of 15. A much wider view means it does; a normal view means it clamps or ignores the value.',
    lookAt: 'The view as soon as the cycle resumes, before opening any menu. Then Settings › Graphics.',
    basis:
      'The Graphics settings slider stops at 15, and T01 (FOV 25) came back as 15 with the rest of the save kept. 60 rather than 90: if the game adds this to a base view of about 90°, 90 would reach 180°, where the picture breaks instead of widening.',
    tested: { status: 'worked', note: 'The view was wider right away, and FOV 60 held through two restarts.' },
    risk: 'Opening Settings › Graphics puts FOV back to 15, and the game saves that. Leave that screen closed to keep a value above 15.',
    apply: (ed, s) => void ed.set(s.props, OWNER, 'FOVModifier', 60),
  },
  {
    id: 'T09',
    title: 'Start offline: bStartOnline = 0',
    keepCycle: true,
    proves: 'Whether the game honours the save’s Start Online switch and starts disconnected.',
    lookAt: 'Whether the game connects when it starts, and what the settings show for Start Online.',
    basis:
      'Tried while chasing a black hang under notproton/CrossOver, which turned out to be the game’s VP9 videos (research/crossover). A finished save (Nexus mod 77) also has bStartOnline = 0.',
    tested: {
      status: 'worked',
      note: 'The game kept bStartOnline = 0 and plays disconnected; with Epic Online Services removed it also boots fast. The settings still show Start Online as on. Going online again is not tested yet.',
    },
    apply: (ed, s) => void ed.set(s.props, OWNER, 'bStartOnline', 0),
  },
  {
    id: 'T02',
    title: 'Suit: DLC_Prototype',
    keepCycle: true,
    proves: 'Whether the suit chosen in the save is honoured on its own, without a PSN link or the DLC.',
    lookAt:
      'Selene’s suit, then the suit locker in the ship, which opens once the big dog has killed you in the first cycle. Kept = the save alone is enough; back to default = the game checks on load.',
    tested: {
      status: 'unclear',
      note: 'So far: the game kept PlayerSuitType = DLC_Prototype through a cycle restart and a death, but Selene still wore the default suit. The suit locker is not checked yet: the ship stays shut until the big dog kills you.',
    },
    basis:
      'PlayerSuitType is an ESuitType enum. Nexus mod 38 sets it to DLC_Prototype, but together with a PSN link (T07, T08), so it does not show whether the field alone is enough.',
    apply: (ed, s) => void ed.set(s.props, OWNER, 'PlayerSuitType', 'DLC_Prototype'),
  },
  {
    id: 'T03',
    title: 'Suit: DLC_Tactical',
    keepCycle: true,
    proves: 'Same as T02 for the other DLC suit, which also tells us which suit is which.',
    lookAt: 'Same as T02.',
    basis: 'Second DLC value of ESuitType.',
    apply: (ed, s) => void ed.set(s.props, OWNER, 'PlayerSuitType', 'DLC_Tactical'),
  },
  {
    id: 'T04',
    title: 'Ether: SocialPlayerState.Clarity = 30',
    keepCycle: false,
    proves: 'Whether setting Clarity gives you that much Ether at the start of a cycle.',
    lookAt: 'Ether counter at the start of the new cycle: 30 = it works.',
    basis:
      "A finished save (Nexus mod 77) has SocialPlayerState.Clarity = 27 and no Keys array; Ether's code name is Clarity in Ben Lincoln's table.",
    risk: 'SocialPlayerState also holds online pedestal and challenge data.',
    apply: (ed, s) => {
      const sp = ed.struct(s.props, OWNER, 'SocialPlayerState')
      ed.set(sp.props, sp.struct, 'Clarity', 30)
    },
  },
  {
    id: 'T06',
    title: 'Grapnel on a first run: ability GA_HookShot_C',
    keepCycle: false,
    proves:
      'Whether the saved ability alone gives the Icarian Grapnel in Overgrown Ruins, without the story flags a finished save also has. This is the first step of skipping Crimson Wastes.',
    lookAt: 'Grapple prompts on Overgrown Ruins grapple points, including the way up to the Citadel gate; the grapnel in the suit screen.',
    basis: 'A finished save (Nexus mod 77) stores the grapnel exactly so: InventoryData.GameplayAbilities, AbilityName GA_HookShot_C, AbilityLevel 1.',
    apply: addAbility('GA_HookShot_C', 1),
  },
  {
    id: 'T07',
    title: 'Pre-order suits on PC: PSN link marked, no account IDs',
    keepCycle: false,
    proves: 'Whether the link state alone makes the PC build offer the pre-order suits.',
    lookAt: 'The suit locker in the ship, which opens once the big dog has killed you in the first cycle: are the pre-order suits there to pick?',
    basis:
      "On PC the pre-order suits come with a linked PSN account, and the save records the link in PSNLinkData. Nexus mod 38 unlocks them with PSNLinkData.LinkState = Linked and made-up account IDs. This sets only LinkState.",
    risk: "Mod 38's author reports that going online resets the link.",
    apply: (ed, s) => {
      const link = ed.struct(s.props, OWNER, 'PSNLinkData')
      ed.set(link.props, link.struct, 'LinkState', 'Linked')
    },
  },
  {
    id: 'T08',
    title: 'Pre-order suits on PC: PSN link marked, placeholder account IDs',
    keepCycle: false,
    proves: 'Whether the PC build also needs account IDs present, as mod 38 has them. Run it if T07 shows no suits.',
    lookAt: 'Same as T07.',
    basis:
      "Like mod 38, but with this site's own placeholders (x and 0 characters, the lengths of real IDs) rather than anyone's account.",
    risk: "Mod 38's author reports that going online resets the link.",
    apply: (ed, s) => {
      const link = ed.struct(s.props, OWNER, 'PSNLinkData')
      ed.set(link.props, link.struct, 'LinkState', 'Linked')
      ed.set(link.props, link.struct, 'LinkedAccountId', 'x'.repeat(27))
      ed.set(link.props, link.struct, 'AccountId', '0'.repeat(19))
    },
  },
]

export type ResultStatus = 'untested' | 'worked' | 'failed' | 'unclear'

export interface ExperimentLog {
  status: ResultStatus
  note: string
  /** when it was last written to the save folder, and the snapshots around that write */
  at?: number
  wrote?: string
  before?: string
}

// ------------------------------------------------------------------ from a reference save

/** An experiment made in the Reference section: one value, or one whole field, from a finished save. */
export interface CustomExperiment {
  id: string
  /** 'value' adds one item to a list; 'field' replaces a whole field */
  kind: 'value' | 'field'
  /** dotted path of the list or field, e.g. GameState.GameplayFlags */
  path: string
  /** what is added, for titles: a flag name, an ability name, or a field summary */
  label: string
  /** value: the item to add, a name or a struct element */
  item?: Value
  /** value on a list of structs: the field that tells items apart (e.g. AbilityName) */
  key?: string
  /** field: the property exactly as the reference has it */
  prop?: Prop
  at: number
}

export function applyCustom(ed: Editor, save: Save, c: CustomExperiment): void {
  if (!copyable(c.path)) throw new Error(`${c.path} is never copied from another save`)
  const { props, owner, name } = parentFor(ed, save, c.path)
  const p = ed.ensure(props, owner, name)
  if (c.kind === 'field') {
    props[props.indexOf(p)] = structuredClone(c.prop!)
    return
  }
  if (!Array.isArray(p.value)) throw new Error(`${c.path} is not a list`)
  const item = structuredClone(c.item!)
  const same = (e: Value) => (c.key ? JSON.stringify(keyOf(e, c.key)) === JSON.stringify(keyOf(item, c.key)) : JSON.stringify(e) === JSON.stringify(item))
  if (!p.value.some(same)) p.value.push(item)
}

export function fromCustom(c: CustomExperiment): Experiment {
  const value = c.kind === 'value'
  return {
    id: c.id,
    title: value ? `Add ${c.label} to ${c.path}` : `Copy ${c.path} from the reference`,
    keepCycle: false,
    proves: value
      ? 'Whether this one value changes anything in game on its own.'
      : `Whether the reference's ${c.path} carries over on its own (${c.label}).`,
    lookAt: 'Whatever this should unlock or change. Note what you see, including nothing.',
    basis: value ? `The reference save has ${c.label} in ${c.path}.` : `Copied whole from the reference save: ${c.label}.`,
    risk: riskOf(c.path),
    apply: (ed, s) => applyCustom(ed, s, c),
  }
}

/** The result to show: what you recorded, else what trying it in game already showed. */
export function statusOf(id: string, entry: ExperimentLog | undefined): ResultStatus {
  if (entry && entry.status !== 'untested') return entry.status
  return EXPERIMENTS.find((x) => x.id === id)?.tested?.status ?? 'untested'
}
