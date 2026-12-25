// IndexedDB for what localStorage cannot hold: save snapshots (binary). Since version 2 each
// distinct file is stored once in BLOBS, keyed by its SHA-256, and snapshots refer to it
// (src/lib/history.ts); snapshots written before that hold their bytes inline and still read.
// The handles store is unused since the save folder moved to the dev-server bridge.

const DB_NAME = 'returnal-save-editor'
const DB_VERSION = 2
export const SNAPSHOTS = 'snapshots'
export const BLOBS = 'blobs'
export const HANDLES = 'handles'

let opening: Promise<IDBDatabase> | null = null

// The connection is opened once and reused. It is dropped, and opened again on the next call,
// when the open fails, when the browser closes it (site data cleared, Safari's lost connection)
// and when another tab upgrades the database.
function db(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    let blocked = false
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const d = req.result
      if (!d.objectStoreNames.contains(SNAPSHOTS)) d.createObjectStore(SNAPSHOTS, { keyPath: 'id' })
      if (!d.objectStoreNames.contains(HANDLES)) d.createObjectStore(HANDLES)
      if (!d.objectStoreNames.contains(BLOBS)) d.createObjectStore(BLOBS)
    }
    req.onsuccess = () => {
      const d = req.result
      if (blocked) return d.close()
      d.onversionchange = () => {
        d.close()
        opening = null
      }
      d.onclose = () => {
        opening = null
      }
      resolve(d)
    }
    req.onerror = () => {
      opening = null
      reject(req.error)
    }
    req.onblocked = () => {
      blocked = true
      opening = null
      reject(new Error('Another tab of this page holds an older version of its storage: close it and reload.'))
    }
  })
  return opening
}

/** Runs one transaction; a connection the browser closed meanwhile is reopened once. */
async function tx<T>(stores: string | string[], mode: IDBTransactionMode, fill: (t: IDBTransaction) => () => T): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const d = await db()
    try {
      return await new Promise<T>((resolve, reject) => {
        const t = d.transaction(stores, mode)
        const result = fill(t)
        t.oncomplete = () => resolve(result())
        t.onerror = () => reject(t.error)
        t.onabort = () => reject(t.error ?? new Error('IndexedDB transaction aborted'))
      })
    } catch (e) {
      if (attempt === 0 && (e as DOMException | null)?.name === 'InvalidStateError') {
        opening = null
        continue
      }
      throw e
    }
  }
}

function run<T>(store: string, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return tx(store, mode, (t) => {
    const req = op(t.objectStore(store))
    return () => req.result
  })
}

export const idbGet = <T>(store: string, key: IDBValidKey) => run<T | undefined>(store, 'readonly', (s) => s.get(key))
export const idbAll = <T>(store: string) => run<T[]>(store, 'readonly', (s) => s.getAll())
export const idbKeys = (store: string) => run<IDBValidKey[]>(store, 'readonly', (s) => s.getAllKeys())
export const idbPut = (store: string, value: unknown, key?: IDBValidKey) => run(store, 'readwrite', (s) => s.put(value, key))
export const idbDelete = (store: string, key: IDBValidKey) => run(store, 'readwrite', (s) => s.delete(key))

/** Several writes over several stores, all or nothing. */
export const idbWrite = (stores: string[], fill: (t: IDBTransaction) => void) =>
  tx(stores, 'readwrite', (t) => {
    fill(t)
    return () => undefined
  })
