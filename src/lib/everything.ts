// One file with everything this browser holds for the editor: experiment results, notes and
// the baseline choice (localStorage) plus every save snapshot in History (IndexedDB). Browser
// storage belongs to one website address, so this is how a record moves between localhost,
// the published site and another browser.
import { SNAPSHOTS, idbAll, idbPut } from './idb'
import { exportData, importData } from './store'
import type { Snapshot } from './workspace'

const KIND = 'returnal-save-editor/everything'

interface StoredSnapshot extends Omit<Snapshot, 'files'> {
  files: { name: string; base64: string }[]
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
  const snapshots = (await idbAll<Snapshot>(SNAPSHOTS)).sort((a, b) => a.at - b.at)
  const data: Everything = {
    kind: KIND,
    version: 1,
    exportedAt: Date.now(),
    store: JSON.parse(exportData()) as Record<string, unknown>,
    snapshots: snapshots.map((s) => ({ ...s, files: s.files.map((f) => ({ name: f.name, base64: toBase64(f.bytes) })) })),
  }
  return JSON.stringify(data)
}

/** Adds the file's snapshots (same id: replaced) and its records (same key: replaced). */
export async function importEverything(text: string): Promise<{ snapshots: number }> {
  const d = JSON.parse(text) as Partial<Everything>
  if (d.kind !== KIND || d.version !== 1 || !Array.isArray(d.snapshots) || !d.store) throw new Error('Not an export from this page')
  for (const s of d.snapshots) {
    const snap: Snapshot = { ...s, files: s.files.map((f) => ({ name: f.name, bytes: fromBase64(f.base64) })) }
    await idbPut(SNAPSHOTS, snap)
  }
  importData(JSON.stringify({ ...(JSON.parse(exportData()) as object), ...d.store }))
  return { snapshots: d.snapshots.length }
}
