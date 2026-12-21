import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { newId } from './format'
import { SNAPSHOTS, idbAll, idbDelete, idbPut } from './idb'
import { importEverything } from './everything'
import { type LoadedFile, PROFILE, SAVE_FILES, inspect, isSaveFile } from './save/files'
import type { Save } from './save/gvas'
import { exportData, usePersisted } from './store'

// The save the user uploaded, the edits made to it, and a history of the versions
// uploaded and downloaded. Files are read in the browser and never sent anywhere.

export interface Snapshot {
  id: string
  label: string
  at: number
  source: string
  files: { name: string; bytes: Uint8Array }[]
}

export type Note = { kind: 'ok' | 'err'; text: string } | null

interface Ctx {
  files: LoadedFile[]
  profile: LoadedFile | null
  /** SaveProfile.sav with the edits made on this page; null when unedited */
  edited: Save | null
  source: string | null
  /** when the current save was uploaded or opened */
  loadedAt: number
  /** versions uploaded and downloaded, newest first */
  snapshots: Snapshot[]
  baseline: Snapshot | null
  busy: boolean
  note: Note
  setNote: (n: Note) => void
  upload: (list: File[]) => Promise<void>
  /** Makes a version from the history the current save. */
  open: (s: Snapshot) => void
  edit: (fn: (draft: Save) => void) => void
  resetEdits: () => void
  /** Adds a version to the history, e.g. files that were just downloaded. */
  record: (label: string, source: string, files: Map<string, Uint8Array>) => Promise<Snapshot>
  removeSnapshot: (id: string) => Promise<void>
  pinBaseline: () => Promise<void>
}

const WorkspaceContext = createContext<Ctx | null>(null)

const ordered = (m: Map<string, Uint8Array>): LoadedFile[] =>
  SAVE_FILES.filter((n) => m.has(n)).map((n) => inspect(n, m.get(n)!))

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<LoadedFile[]>([])
  const [edited, setEdited] = useState<Save | null>(null)
  const [source, setSource] = useState<string | null>(null)
  const [loadedAt, setLoadedAt] = useState(0)
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const [baselineId, setBaselineId] = usePersisted<string>('baseline', '')

  const refresh = useCallback(async () => {
    const all = await idbAll<Snapshot>(SNAPSHOTS)
    setSnapshots(all.sort((a, b) => b.at - a.at))
  }, [])


  const record = useCallback(
    async (label: string, src: string, m: Map<string, Uint8Array>) => {
      const s: Snapshot = { id: newId(), label, at: Date.now(), source: src, files: [...m].map(([name, bytes]) => ({ name, bytes })) }
      await idbPut(SNAPSHOTS, s)
      await refresh()
      return s
    },
    [refresh],
  )

  const show = useCallback((m: Map<string, Uint8Array>, src: string) => {
    setFiles(ordered(m))
    setEdited(null)
    setSource(src)
    setLoadedAt(Date.now())
  }, [])

  // First visit in a browser: start from the maintainer's record (src/content/default-state.json),
  // with its History, experiment results and baseline, and the baseline open as the loaded save.
  useEffect(() => {
    void (async () => {
      if (!(await idbAll<Snapshot>(SNAPSHOTS)).length) {
        const { default: text } = await import('~/content/default-state.json?raw')
        await importEverything(text)
      }
      const all = await idbAll<Snapshot>(SNAPSHOTS)
      setSnapshots(all.sort((x, y) => y.at - x.at))
      const pinned = (JSON.parse(exportData()) as { baseline?: string }).baseline
      const base = all.find((x) => x.id === pinned)
      if (base) show(new Map(base.files.map((f) => [f.name, f.bytes])), base.label)
    })().catch(() => undefined)
  }, [show])

  const upload = useCallback(
    async (list: File[]) => {
      setBusy(true)
      setNote(null)
      try {
        const m = new Map<string, Uint8Array>()
        const skipped: string[] = []
        for (const f of list) {
          if (isSaveFile(f.name)) m.set(f.name, new Uint8Array(await f.arrayBuffer()))
          else skipped.push(f.name)
        }
        if (!m.size) throw new Error(`None of those is a Returnal save file (${SAVE_FILES.join(', ')}).`)
        show(m, 'upload')
        const s = await record('uploaded', [...m.keys()].join(', '), m)
        // the first upload is the baseline experiments start from, until another is chosen
        if (!baselineId) setBaselineId(s.id)
        setNote({ kind: 'ok', text: `Uploaded ${[...m.keys()].join(', ')}${skipped.length ? `; skipped ${skipped.join(', ')}` : ''}.` })
      } catch (e) {
        setNote({ kind: 'err', text: (e as Error).message })
      } finally {
        setBusy(false)
      }
    },
    [show, record, baselineId, setBaselineId],
  )

  const open = useCallback(
    (s: Snapshot) => {
      show(new Map(s.files.map((f) => [f.name, f.bytes])), `history: ${s.label}`)
      setNote({ kind: 'ok', text: `Opened “${s.label}”.` })
    },
    [show],
  )

  const removeSnapshot = useCallback(
    async (id: string) => {
      await idbDelete(SNAPSHOTS, id)
      if (id === baselineId) setBaselineId('')
      await refresh()
    },
    [baselineId, setBaselineId, refresh],
  )

  const profile = files.find((f) => f.name === PROFILE) ?? null

  const pinBaseline = useCallback(async () => {
    if (!files.length) return
    const s = await record('baseline', source ?? 'current save', new Map(files.map((f) => [f.name, f.bytes])))
    setBaselineId(s.id)
    setNote({ kind: 'ok', text: 'The current save is now the baseline experiments start from.' })
  }, [files, source, record, setBaselineId])

  const edit = useCallback(
    (fn: (draft: Save) => void) => {
      setEdited((prev) => {
        const base = prev ?? profile?.save
        if (!base) return prev
        const next = structuredClone(base)
        fn(next)
        return next
      })
    },
    [profile],
  )

  const value = useMemo<Ctx>(
    () => ({
      files,
      profile,
      edited,
      source,
      loadedAt,
      snapshots,
      baseline: snapshots.find((s) => s.id === baselineId) ?? null,
      busy,
      note,
      setNote,
      upload,
      open,
      edit,
      resetEdits: () => setEdited(null),
      record,
      removeSnapshot,
      pinBaseline,
    }),
    [files, profile, edited, source, loadedAt, snapshots, baselineId, busy, note, upload, open, edit, record, removeSnapshot, pinBaseline],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const c = useContext(WorkspaceContext)
  if (!c) throw new Error('useWorkspace needs WorkspaceProvider')
  return c
}
