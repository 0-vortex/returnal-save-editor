// One file with everything this browser holds for the editor: experiment results, notes and
// the baseline choice (localStorage) plus every save snapshot in History (IndexedDB). Browser
// storage belongs to one website address, so this is how a record moves between localhost,
// the published site and another browser.
import { type Snapshot, filesOf, loadSnapshots, saveSnapshot } from './history'
import { exportData, importData } from './store'

const KIND = 'returnal-save-editor/everything'

interface StoredSnapshot extends Omit<Snapshot, 'files'> {
  files: { name: string; base64: string; hash?: string }[]
}

export interface Everything {
  kind: typeof KIND
  version: 1
  exportedAt: number
  store: Record<string, unknown>
  snapshots: StoredSnapshot[]
}

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function exportEverything(): Promise<string> {
  const snapshots = (await loadSnapshots()).sort((a, b) => a.at - b.at)
  const data: Everything = {
    kind: KIND,
    version: 1,
    exportedAt: Date.now(),
    store: JSON.parse(exportData()) as Record<string, unknown>,
    snapshots: snapshots.map((s) => ({ ...s, files: s.files.map((f) => ({ name: f.name, base64: toBase64(f.bytes) })) })),
  }
  return JSON.stringify(data)
}

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const isIdList = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.every((x) => isMap(x) && typeof x.id === 'string')

/** This browser's records with the file's added: per experiment (same id: the file's wins), per
 *  custom experiment (same id: the file's wins), and the file's baseline only if none is chosen. */
function merged(mine: Record<string, unknown>, theirs: Record<string, unknown>): Record<string, unknown> {
  const out = { ...mine }
  for (const [k, v] of Object.entries(theirs)) {
    const cur = out[k]
    if (k === 'baseline') out[k] = cur || v
    else if (isMap(cur) && isMap(v)) out[k] = { ...cur, ...v }
    else if (isIdList(cur) && isIdList(v)) out[k] = [...cur.filter((x) => !v.some((y) => y.id === x.id)), ...v]
    else out[k] = v
  }
  return out
}

/** Adds the file's snapshots (same id: replaced) and merges its records into this browser's. */
export async function importEverything(text: string): Promise<{ snapshots: number }> {
  const d = JSON.parse(text) as Partial<Everything>
  if (d.kind !== KIND || d.version !== 1 || !Array.isArray(d.snapshots) || !d.store) throw new Error('Not an export from this page')
  const held: Snapshot[] = []
  for (const s of d.snapshots) {
    const snap: Snapshot = { ...s, files: await filesOf(new Map(s.files.map((f) => [f.name, fromBase64(f.base64)])), held) }
    await saveSnapshot(snap)
    held.push(snap)
  }
  importData(JSON.stringify(merged(JSON.parse(exportData()) as Record<string, unknown>, d.store)))
  return { snapshots: d.snapshots.length }
}
