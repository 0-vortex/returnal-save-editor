import { useMemo, useState } from 'react'
import type { CustomExperiment } from '~/content/experiments'
import { SRC } from '~/content/facts'
import { diff } from '~/lib/save/diff'
import { type LoadedFile, PROFILE, SAVE_FILES, inspect, isSaveFile } from '~/lib/save/files'
import type { Prop, Save, Value } from '~/lib/save/gvas'
import { names } from '~/lib/save/names'
import { copyable, isStruct, keyOf, propAt, schemaField } from '~/lib/save/paths'
import { editor } from '~/lib/save/schema'
import { useWorkspace } from '~/lib/workspace'
import { ChangeList } from './ChangeList'
import { useCustomExperiments, useExperimentLog } from './Experiments'
import { FilesTable } from './FilesTable'

// A finished save is the ground truth for how the game spells unlocks, flags,
// traits and abilities. It is only read here, never written anywhere: values and
// fields picked from it become one-change experiments on your own baseline.

/** The uploader's PSN link and other players' account ids: not progress, never shown. */
const IDENTITY = /PSNLinkData|AccountId|Username|DisplayName/i

/** A names() group that is a list we can add one item to: "A.B[]" or "A.B[].Key". */
function listTarget(groupPath: string): { path: string; key?: string } | null {
  const m = /^([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)\[\](?:\.([A-Za-z0-9_]+))?$/.exec(groupPath)
  if (!m || !copyable(m[1]!)) return null
  const f = schemaField(editor, m[1]!)
  if (f?.type !== 'Array') return null
  if (m[2] && f.inner?.type !== 'Struct') return null
  if (!m[2] && f.inner?.type === 'Struct') return null
  return { path: m[1]!, key: m[2] }
}

function summary(p: Prop): string {
  const v = p.value
  if (Array.isArray(v)) return `${v.length} item(s)`
  if (isStruct(v)) return `${v.props.length} field(s)`
  if (v === undefined) return 'kept verbatim'
  return typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v).slice(0, 40)
}

/** Whole fields that may be copied: top level and one struct down, known to the schema. */
function copyableFields(ref: Save): { path: string; prop: Prop }[] {
  const out: { path: string; prop: Prop }[] = []
  const consider = (path: string, prop: Prop) => {
    if (copyable(path) && !IDENTITY.test(path) && schemaField(editor, path) && prop.raw === undefined) out.push({ path, prop })
  }
  for (const p of ref.props) {
    consider(p.name, p)
    if (isStruct(p.value)) for (const q of p.value.props) consider(`${p.name}.${q.name}`, q)
  }
  return out.sort((a, b) => a.path.localeCompare(b.path))
}

export function Reference() {
  const w = useWorkspace()
  const [custom, setCustom] = useCustomExperiments()
  const [log] = useExperimentLog()
  const [files, setFiles] = useState<LoadedFile[]>([])
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [made, setMade] = useState('')
  const [field, setField] = useState('')

  const ref = files.find((f) => f.name === PROFILE)?.save ?? null
  const all = useMemo(() => (ref ? names(ref) : []), [ref])
  const groups = useMemo(() => all.filter((g) => !IDENTITY.test(g.path)), [all])
  const hidden = all.length - groups.length
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return groups
    return groups
      .map((g) => (g.path.toLowerCase().includes(needle) ? g : { ...g, values: g.values.filter((v) => v.toLowerCase().includes(needle)) }))
      .filter((g) => g.values.length)
  }, [groups, q])
  const fields = useMemo(() => (ref ? copyableFields(ref) : []), [ref])
  const rows = useMemo(
    () => (ref && w.profile?.save ? diff(w.profile.save, ref).filter((r) => !IDENTITY.test(r.path)) : null),
    [ref, w.profile],
  )

  const choose = async (list: File[]) => {
    setErr('')
    const picked = list.filter((f) => isSaveFile(f.name))
    if (!picked.length) return setErr(`Choose the reference ${SAVE_FILES.join(' / ')} files.`)
    const loaded: LoadedFile[] = []
    for (const f of picked) loaded.push(inspect(f.name as LoadedFile['name'], new Uint8Array(await f.arrayBuffer())))
    setFiles(loaded)
  }

  const add = (c: Omit<CustomExperiment, 'id' | 'at'>) => {
    const dupe = custom.find((x) => x.kind === c.kind && x.path === c.path && x.label === c.label)
    if (dupe) return setMade(`Already an experiment: ${dupe.id}.`)
    // never an id used before: a removed experiment's result stays in the log under its id
    const used = [...custom.map((x) => x.id), ...Object.keys(log)].filter((k) => /^R\d+$/.test(k))
    const id = `R${Math.max(0, ...used.map((k) => Number(k.slice(1)))) + 1}`
    setCustom((l) => [...l, { ...c, id, at: Date.now() }])
    setMade(`${id} added to Experiments.`)
  }

  const addValue = (target: { path: string; key?: string }, value: string) => {
    if (!ref) return
    if (!target.key) return add({ kind: 'value', path: target.path, label: value, item: value })
    const list = propAt(ref.props, target.path)?.value
    const item = Array.isArray(list) ? list.find((e: Value) => keyOf(e, target.key!) === value) : undefined
    if (!item) return setMade(`${value} not found in ${target.path}.`)
    add({ kind: 'value', path: target.path, label: value, item: structuredClone(item), key: target.key })
  }

  const addField = () => {
    const f = fields.find((x) => x.path === field)
    if (!f) return
    add({ kind: 'field', path: f.path, label: summary(f.prop), prop: structuredClone(f.prop) })
    setField('')
  }

  return (
    <section className="band" id="reference">
      <div className="wrap">
        <div className="head">
          <h2>Reference save</h2>
          <p className="sub">
            A finished save shows how the game writes every unlock, flag, trait and ability. Load one, such as the{' '}
            <a href={SRC.mod77.u} rel="noopener">
              story-complete PC save on Nexus Mods
            </a>
            , then click any value, or pick a whole field, to turn it into a one-change experiment on your baseline. The reference itself is only
            read; identities, online records and statistics are never copied.
          </p>
        </div>
        <div className="tbtns">
          <label className="btn">
            Choose reference .sav files
            <input
              type="file"
              multiple
              accept=".sav"
              hidden
              onChange={(e) => {
                const list = [...(e.target.files ?? [])]
                e.target.value = ''
                void choose(list)
              }}
            />
          </label>
        </div>
        {err && <p className="err">{err}</p>}
        {files.length > 0 && <FilesTable files={files} />}

        {ref && (
          <>
            <div className="choose wide2">
              <label>
                Filter names
                <input type="text" value={q} placeholder="e.g. HookShot" onChange={(e) => setQ(e.target.value)} />
              </label>
              <label>
                Copy a whole field into an experiment
                <select value={field} onChange={(e) => setField(e.target.value)}>
                  <option value="">Pick a field ({fields.length})…</option>
                  {fields.map((f) => (
                    <option key={f.path} value={f.path}>
                      {f.path}: {summary(f.prop)}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" disabled={!field} onClick={addField}>
                Make experiment
              </button>
            </div>
            {made && (
              <p className="note" role="status">
                {made} <a href="#experiments">Go to Experiments</a>
              </p>
            )}
            {hidden > 0 && (
              <p className="small">
                {hidden} identity field(s) hidden: the uploader's PSN link and other players' account IDs are not progress, and nothing here
                copies them.
              </p>
            )}
            <div className="names">
              {shown.map((g) => {
                const target = listTarget(g.path)
                return (
                  <details key={g.path} className="grp">
                    <summary>
                      <code>{g.path}</code>
                      <span className="small">
                        {g.values.length}
                        {target ? ' · click a value to make an experiment' : ''}
                      </span>
                    </summary>
                    <div className="vals">
                      {g.values.map((v) =>
                        target ? (
                          <button key={v} type="button" className="chip" title={`Experiment: add ${v} to ${target.path}`} onClick={() => addValue(target, v)}>
                            {v}
                          </button>
                        ) : (
                          <code key={v}>{v}</code>
                        ),
                      )}
                    </div>
                  </details>
                )
              })}
            </div>
            <details className="parked">
              <summary>Differences from your save{rows ? ` (${rows.length})` : ''}</summary>
              {rows ? <ChangeList rows={rows} limit={600} /> : <p className="small">Load your own save to compare.</p>}
            </details>
          </>
        )}
      </div>
    </section>
  )
}
