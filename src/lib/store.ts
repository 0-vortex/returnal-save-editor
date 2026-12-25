import { useCallback, useEffect, useState } from 'react'

// Everything the visitor records lives in one localStorage entry, loaded after
// mount so the prerendered HTML and the first browser render match.
const KEY = 'returnal-save-editor-v1'
type Data = Record<string, unknown>

let cache: Data | null = null
const listeners = new Set<() => void>()

/** What localStorage holds now; when storage is blocked, what this visit has. */
function fresh(): Data {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || '{}') as Data
  } catch {
    return cache ?? {}
  }
}

function read(): Data {
  cache ??= fresh()
  return cache
}

// Another tab wrote: take its record, so this tab neither shows nor writes back a stale copy.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return
    cache = fresh()
    listeners.forEach((l) => l())
  })
}

function write(next: Data) {
  cache = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage blocked: keep working in memory for this visit
  }
  listeners.forEach((l) => l())
}

export function usePersisted<T>(field: string, initial: T) {
  const [value, setValue] = useState<T>(initial)

  useEffect(() => {
    const sync = () => {
      const d = read()
      if (field in d) setValue(d[field] as T)
    }
    sync()
    listeners.add(sync)
    return () => {
      listeners.delete(sync)
    }
  }, [field])

  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      // read again before writing: another tab may have changed other fields since
      const d = fresh()
      const prev = (field in d ? d[field] : initial) as T
      const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v
      write({ ...d, [field]: next })
    },
    // initial only seeds a missing field
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [field],
  )

  return [value, set] as const
}

export const exportData = () => JSON.stringify(read())

export function importData(text: string) {
  const d = JSON.parse(text) as unknown
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Not a backup')
  write(d as Data)
}
