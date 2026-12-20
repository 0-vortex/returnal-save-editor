// The three files of a Returnal save slot, and the checks run on each one when it loads.

import { type Prop, type Save, dump, load, ownerOf } from './gvas'
import { editor } from './schema'

export const SAVE_FILES = ['SaveProfile.sav', 'SaveProfile.susres.sav', 'SaveProfile.susresvalid.sav'] as const
export type SaveFileName = (typeof SAVE_FILES)[number]

export const PROFILE: SaveFileName = 'SaveProfile.sav'

export const FILE_ROLE: Record<SaveFileName, string> = {
  'SaveProfile.sav': 'progress and settings',
  'SaveProfile.susres.sav': 'suspended cycle',
  'SaveProfile.susresvalid.sav': 'suspended cycle validity',
}

export const isSaveFile = (name: string): name is SaveFileName => (SAVE_FILES as readonly string[]).includes(name)

export interface LoadedFile {
  name: SaveFileName
  bytes: Uint8Array
  save: Save | null
  error?: string
  /** writing the parsed save reproduces the file byte for byte */
  roundTrip: boolean
  /** fields the game's schema does not know, wrong tag types, bad enum values */
  issues: string[]
  /** struct sizes the file got wrong (hand-edited saves), corrected when written */
  repaired: string[]
}

export const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i])

function staleSizes(props: Prop[], path: string, out: string[]): string[] {
  for (const p of props) {
    const here = `${path}${p.name}`
    if (p.sizeWas !== undefined) out.push(here)
    const v = p.value
    if (v && typeof v === 'object' && !Array.isArray(v) && 'props' in v) staleSizes(v.props, `${here}.`, out)
    if (Array.isArray(v)) v.forEach((e, i) => e && typeof e === 'object' && !Array.isArray(e) && 'props' in e && staleSizes(e.props, `${here}[${i}].`, out))
  }
  return out
}

export function inspect(name: SaveFileName, bytes: Uint8Array): LoadedFile {
  try {
    const save = load(bytes)
    return {
      name,
      bytes,
      save,
      roundTrip: sameBytes(dump(save), bytes),
      issues: editor.validate(save.props, ownerOf(save)),
      repaired: [...(save.repairs ?? []), ...staleSizes(save.props, '', []).map((p) => `${p}: wrong size field`)],
    }
  } catch (e) {
    return { name, bytes, save: null, error: (e as Error).message, roundTrip: false, issues: [], repaired: [] }
  }
}

/** Bytes for a save, after checking they parse back to the same bytes. */
export function encode(save: Save): Uint8Array {
  const data = dump(save)
  if (!sameBytes(dump(load(data)), data)) throw new Error('The written save does not parse back to the same bytes')
  return data
}
