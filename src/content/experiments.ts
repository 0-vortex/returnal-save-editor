import type { Editor } from '~/lib/save/editor'
import type { Prop, Save, Value } from '~/lib/save/gvas'
import { copyable, keyOf, parentFor, riskOf } from '~/lib/save/paths'
import PAST_DOG from './past-dog.json'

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

/** Story progress up to the big dog killing you (Nexus mod 38), added to whatever the save already has. */
const pastTheDog = (ed: Editor, s: Save) => {
  const gs = ed.struct(s.props, OWNER, 'GameState')
  const flags = ed.ensure(gs.props, gs.struct, 'GameplayFlags').value as Value[]
  for (const f of PAST_DOG.flags) if (!flags.includes(f)) flags.push(f)
  const tutorials = ed.ensure(gs.props, gs.struct, 'Tutorials').value as Value[]
  for (const t of PAST_DOG.tutorials as unknown as Value[]) {
    const name = keyOf(t, 'TutorialName')
    if (!tutorials.some((e) => keyOf(e, 'TutorialName') === name)) tutorials.push(structuredClone(t))
  }
  const inv = ed.struct(s.props, OWNER, 'InventoryData')
  for (const list of ['UnlockedItems', 'NewItems']) {
    const items = ed.ensure(inv.props, inv.struct, list).value as Value[]
    for (const x of PAST_DOG.unlocked) if (!items.includes(x)) items.push(x)
  }
  // Blueprint-only fields are not in the native schema; the game writes them first.
  const missing = (PAST_DOG.blueprint as unknown as Prop[]).filter((p) => !s.props.some((q) => q.name === p.name))
  s.props.unshift(...structuredClone(missing))
}

/** The pre-order suits on PC as Nexus mod 38 sets them: the PSN link marked as linked, with placeholder ids. */
const preorderSuit = (suit: string) => (ed: Editor, s: Save) => {
  pastTheDog(ed, s)
  const link = ed.struct(s.props, OWNER, 'PSNLinkData')
  if (link.props.find((p) => p.name.toLowerCase() === 'linkstate')?.value !== 'EPSNLinkState::Linked') {
    ed.set(link.props, link.struct, 'LinkState', 'Linked')
    ed.set(link.props, link.struct, 'LinkedAccountId', 'x'.repeat(27))
    ed.set(link.props, link.struct, 'AccountId', '0'.repeat(19))
  }
  ed.set(s.props, OWNER, 'PlayerSuitType', suit)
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
    id: 'T10',
    title: 'Pre-order suits, past the big dog',
    keepCycle: false,
    proves:
      'Whether a save alone gives the pre-order suits on PC: story progress up to the big dog killing you (so the ship opens), the PSN link marked as linked with placeholder ids, and PlayerSuitType = DLC_Prototype.',
    lookAt: 'A new cycle, started without your suspend files: Selene’s suit, then the suit locker in the ship.',
    basis:
      'Nexus mod 38 sets the link with made-up ids and the suit, and its author reports the suits need the link. The suit field alone left Selene in the default suit before the big dog. The story progress is mod 38’s; its achievements, stats and activities are not copied.',
    tested: {
      status: 'worked',
      note: 'Selene wore the Prototype suit, the second in the ship’s suit locker. The third, DLC_Tactical, could be picked too; the game saved the choice and kept the placeholder link.',
    },
    risk: 'Going online resets the link, as mod 38’s author reports.',
    apply: preorderSuit('DLC_Prototype'),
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
