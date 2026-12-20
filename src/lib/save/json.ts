// Lossless JSON for the save model. The only JSON gap is negative zero
// (JSON.stringify(-0) === '0'); it is written as the literal -0, which JSON.parse reads back.

import type { Save } from './gvas'

const NEG_ZERO = '\u0000neg-zero\u0000'

export function toJson(save: Save, space: number | string = 1): string {
  const text = JSON.stringify(save, (_k, v) => (typeof v === 'number' && Object.is(v, -0) ? NEG_ZERO : v), space)
  return text.replaceAll(JSON.stringify(NEG_ZERO), '-0')
}

export function fromJson(text: string): Save {
  return JSON.parse(text) as Save
}
