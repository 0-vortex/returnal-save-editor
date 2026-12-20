// IndexedDB for what localStorage cannot hold: save snapshots (binary). The handles
// store is unused since the save folder moved to the dev-server bridge.

const DB_NAME = 'returnal-save-editor'
const DB_VERSION = 1
export const SNAPSHOTS = 'snapshots'
export const HANDLES = 'handles'

let opening: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const d = req.result
      if (!d.objectStoreNames.contains(SNAPSHOTS)) d.createObjectStore(SNAPSHOTS, { keyPath: 'id' })
      if (!d.objectStoreNames.contains(HANDLES)) d.createObjectStore(HANDLES)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return opening
}

async function run<T>(store: string, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise<T>((resolve, reject) => {
    const tx = d.transaction(store, mode)
    const req = op(tx.objectStore(store))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error ?? req.error)
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

export const idbGet = <T>(store: string, key: IDBValidKey) => run<T | undefined>(store, 'readonly', (s) => s.get(key))
export const idbAll = <T>(store: string) => run<T[]>(store, 'readonly', (s) => s.getAll())
export const idbPut = (store: string, value: unknown, key?: IDBValidKey) => run(store, 'readwrite', (s) => s.put(value, key))
export const idbDelete = (store: string, key: IDBValidKey) => run(store, 'readwrite', (s) => s.delete(key))
