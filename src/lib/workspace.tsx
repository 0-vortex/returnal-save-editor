import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { newId } from './format'
import { type Snapshot, deleteSnapshot, filesOf, loadSnapshots, saveSnapshot } from './history'
import { type LoadedFile, PROFILE, SAVE_FILES, inspect, isSaveFile } from './save/files'
import type { Save } from './save/gvas'
import { exportData, usePersisted } from './store'

// The save the user uploaded, the edits made to it, and a history of the versions
// uploaded and downloaded. Files are read in the browser and never sent anywhere.

export type { Snapshot } from './history'

export type Note = { kind: 'ok' | 'err'; text: string } | null

interface Ctx {
  files: LoadedFile[]
  profile: LoadedFile | null
  /** SaveProfile.sav with the edits made on this page; null when unedited */
  edited: Save | null
  source: string | null
  /** when the current save was uploaded or opened */
  loadedAt: number
  /** when a save was last uploaded on this page (0: none since it opened) */
  uploadedAt: number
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
  const [uploadedAt, setUploadedAt] = useState(0)
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const [baselineId, setBaselineId] = usePersisted<string>('baseline', '')
  // the History version the loaded files are, if they are one (an upload once recorded, or an open)
  const [currentId, setCurrentId] = useState('')
  const held = useRef<Snapshot[]>([])
  held.current = snapshots
  // set once the user uploads or opens a save, so the baseline opened on load doesn't replace it
  const touched = useRef(false)

  // History is read once; after that each write updates the list in place, so a version's bytes
  // are never copied out of IndexedDB again, and versions that share a file share its bytes.
  const record = useCallback(async (label: string, src: string, m: Map<string, Uint8Array>) => {
    const s: Snapshot = { id: newId(), label, at: Date.now(), source: src, files: await filesOf(m, held.current) }
    await saveSnapshot(s)
    setSnapshots((l) => [s, ...l])
    return s
  }, [])

  const show = useCallback((m: Map<string, Uint8Array>, src: string, id = '') => {
    setFiles(ordered(m))
    setEdited(null)
    setSource(src)
    setLoadedAt(Date.now())
    setCurrentId(id)
  }, [])

  // On load: History, and the pinned baseline open as the loaded save.
  useEffect(() => {
    let gone = false
    void (async () => {
      const all = await loadSnapshots()
      if (gone) return
      setSnapshots(all)
      const pinned = (JSON.parse(exportData()) as { baseline?: string }).baseline
      const base = all.find((x) => x.id === pinned)
      // a save the user uploaded or opened meanwhile is left as it is
      if (base && !touched.current) show(new Map(base.files.map((x) => [x.name, x.bytes])), base.label, base.id)
    })().catch(() => undefined)
    return () => {
      gone = true
    }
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
        touched.current = true
        show(m, 'upload')
        setUploadedAt(Date.now())
        const s = await record('uploaded', [...m.keys()].join(', '), m)
        setCurrentId(s.id)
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
      touched.current = true
      show(new Map(s.files.map((f) => [f.name, f.bytes])), `history: ${s.label}`, s.id)
      setNote({ kind: 'ok', text: `Opened “${s.label}”.` })
    },
    [show],
  )

  const removeSnapshot = useCallback(
    async (id: string) => {
      await deleteSnapshot(id)
      if (id === baselineId) setBaselineId('')
      if (id === currentId) setCurrentId('')
      setSnapshots((l) => l.filter((s) => s.id !== id))
    },
    [baselineId, setBaselineId, currentId],
  )

  const profile = files.find((f) => f.name === PROFILE) ?? null

  const pinBaseline = useCallback(async () => {
    if (!files.length) return
    // the loaded files are already a History version: pin that one instead of storing a copy
    const id = currentId && snapshots.some((s) => s.id === currentId) ? currentId : (await record('baseline', source ?? 'current save', new Map(files.map((f) => [f.name, f.bytes])))).id
    setBaselineId(id)
    setNote({ kind: 'ok', text: 'The current save is now the baseline experiments start from.' })
  }, [files, source, record, setBaselineId, currentId, snapshots])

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
      uploadedAt,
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
    [files, profile, edited, source, loadedAt, uploadedAt, snapshots, baselineId, busy, note, upload, open, edit, record, removeSnapshot, pinBaseline],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const c = useContext(WorkspaceContext)
  if (!c) throw new Error('useWorkspace needs WorkspaceProvider')
  return c
}
