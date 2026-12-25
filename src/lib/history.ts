// History's storage. A snapshot names its files; each distinct file is stored once, keyed by the
// SHA-256 of its bytes, so a suspend file kept by ten versions takes the space of one, in
// IndexedDB and in memory (versions that share a file share one Uint8Array).
import { BLOBS, SNAPSHOTS, idbAll, idbGet, idbWrite } from './idb'

export interface SnapshotFile {
  name: string
  bytes: Uint8Array
  /** SHA-256 of bytes, hex */
  hash: string
}

export interface Snapshot {
  id: string
  label: string
  at: number
  source: string
  files: SnapshotFile[]
}

/** What IndexedDB holds: since version 2 a file's hash; before it, its bytes. */
interface StoredSnapshot extends Omit<Snapshot, 'files'> {
  files: { name: string; hash?: string; bytes?: Uint8Array }[]
}

export async function sha256(bytes: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice()))
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** The files with their hashes, reusing a Uint8Array already held for the same bytes. */
export async function filesOf(m: Map<string, Uint8Array>, held: Snapshot[] = []): Promise<SnapshotFile[]> {
  const known = new Map(held.flatMap((s) => s.files).map((f) => [f.hash, f.bytes]))
  const out: SnapshotFile[] = []
  for (const [name, bytes] of m) {
    const hash = await sha256(bytes)
    out.push({ name, hash, bytes: known.get(hash) ?? bytes })
  }
  return out
}

export async function saveSnapshot(s: Snapshot): Promise<void> {
  const stored: StoredSnapshot = { ...s, files: s.files.map((f) => ({ name: f.name, hash: f.hash })) }
  // a blob is put again even when present (same key, same bytes), so a delete running at the same
  // time can't leave this snapshot pointing at nothing
  await idbWrite([SNAPSHOTS, BLOBS], (t) => {
    for (const f of s.files) t.objectStore(BLOBS).put(f.bytes, f.hash)
    t.objectStore(SNAPSHOTS).put(stored)
  })
}

/** Every snapshot, newest first, with its bytes; files with the same bytes share one array. */
export async function loadSnapshots(): Promise<Snapshot[]> {
  const stored = await idbAll<StoredSnapshot>(SNAPSHOTS)
  const bytesOf = new Map<string, Uint8Array>()
  const out: Snapshot[] = []
  for (const s of stored) {
    const files: SnapshotFile[] = []
    for (const f of s.files) {
      const hash = f.hash ?? (f.bytes ? await sha256(f.bytes) : '')
      let bytes = bytesOf.get(hash)
      if (!bytes) {
        bytes = f.bytes ?? (await idbGet<Uint8Array>(BLOBS, hash))
        if (!bytes) continue // a blob that is gone: the version shows without that file
        bytesOf.set(hash, bytes)
      }
      files.push({ name: f.name, hash, bytes })
    }
    out.push({ ...s, files })
  }
  return out.sort((a, b) => b.at - a.at)
}

/** Deletes a snapshot and every stored file no other snapshot uses, in one transaction so a save
 *  running at the same time can't lose a file it shares. */
export async function deleteSnapshot(id: string): Promise<void> {
  await idbWrite([SNAPSHOTS, BLOBS], (t) => {
    const snaps = t.objectStore(SNAPSHOTS)
    const blobs = t.objectStore(BLOBS)
    snaps.delete(id)
    const all = snaps.getAll()
    all.onsuccess = () => {
      const used = new Set((all.result as StoredSnapshot[]).flatMap((s) => s.files.map((f) => f.hash ?? '')))
      const keys = blobs.getAllKeys()
      keys.onsuccess = () => {
        for (const k of keys.result) if (!used.has(String(k))) blobs.delete(k)
      }
    }
  })
}
