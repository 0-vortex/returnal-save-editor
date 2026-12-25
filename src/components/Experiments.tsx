import { useMemo, useRef, useState } from 'react'
import { type CustomExperiment, EXPERIMENTS, type Experiment, type ExperimentLog, type ResultStatus, fromCustom, statusOf } from '~/content/experiments'
import { downloadFiles } from '~/lib/download'
import { when } from '~/lib/format'
import { diff } from '~/lib/save/diff'
import { PROFILE, SAVE_FILES, type SaveFileName, encode } from '~/lib/save/files'
import { type Save, load } from '~/lib/save/gvas'
import { editor } from '~/lib/save/schema'
import { usePersisted } from '~/lib/store'
import { type Snapshot, useWorkspace } from '~/lib/workspace'
import { ChangeList } from './ChangeList'

const BLANK: ExperimentLog = { status: 'untested', note: '' }
const STATUS: { v: ResultStatus; t: string }[] = [
  { v: 'untested', t: 'Not tested' },
  { v: 'worked', t: 'Worked in game' },
  { v: 'failed', t: 'Did not work' },
  { v: 'unclear', t: 'Unclear' },
]

export function useExperimentLog() {
  return usePersisted<Record<string, ExperimentLog>>('experiments', {})
}

/** Experiments made from a reference save, kept in this browser like the results. */
export function useCustomExperiments() {
  return usePersisted<CustomExperiment[]>('custom', [])
}

const fileOf = (s: Snapshot | undefined, name: string) => s?.files.find((f) => f.name === name)?.bytes

/** The files an experiment downloads: the baseline's SaveProfile.sav with its single change,
 *  plus the baseline's suspend files when the experiment keeps the cycle. */
function filesFor(withCycle: boolean, base: Snapshot, profile: Uint8Array): Map<SaveFileName, Uint8Array> {
  const out = new Map<SaveFileName, Uint8Array>([[PROFILE, profile]])
  if (withCycle) {
    for (const n of SAVE_FILES.slice(1)) {
      const b = fileOf(base, n)
      if (b) out.set(n, b)
    }
  }
  return out
}

function Card({ x, base, baseSave, onRemove }: { x: Experiment; base: Snapshot; baseSave: Save; onRemove?: () => void }) {
  const w = useWorkspace()
  const [log, setLog] = useExperimentLog()
  const [msg, setMsg] = useState('')
  const [withCycle, setWithCycle] = useState(x.keepCycle)
  const hasCycle = SAVE_FILES.slice(1).some((n) => fileOf(base, n))
  const entry = log[x.id] ?? BLANK
  const status = statusOf(x.id, log[x.id])
  const update = (patch: Partial<ExperimentLog>) => setLog((l) => ({ ...l, [x.id]: { ...(l[x.id] ?? BLANK), ...patch } }))

  const built = useMemo(() => {
    try {
      const s = structuredClone(baseSave)
      x.apply(editor, s)
      return { rows: diff(baseSave, s), bytes: encode(s), error: '', issues: editor.validate(s.props, 'TouristSaveGame') }
    } catch (e) {
      return { rows: [], bytes: null, error: (e as Error).message, issues: [] }
    }
  }, [x, baseSave])

  const wrote = w.snapshots.find((s) => s.id === entry.wrote)
  const wroteProfile = fileOf(wrote, PROFILE)
  const sinceWritten = useMemo(() => {
    // only a save uploaded after the download can show what the game did: not the baseline the
    // page opens with, and not a version opened from History
    if (!wroteProfile || !w.profile?.save || !entry.at || w.uploadedAt <= entry.at) return null
    return diff(load(wroteProfile), w.profile.save)
  }, [wroteProfile, w.profile, w.uploadedAt, entry.at])

  const downloadAll = async () => {
    if (!built.bytes) return
    setMsg('')
    try {
      const files = filesFor(withCycle && hasCycle, base, built.bytes)
      const got = downloadFiles(`returnal-${x.id}.zip`, files)
      const snap = await w.record(`downloaded ${x.id}`, 'experiment', files)
      update({ at: Date.now(), wrote: snap.id })
      setMsg(`Downloaded ${files.size > 1 ? `${got} (${[...files.keys()].join(', ')})` : got}. After playing, upload the save again to see what the game changed.`)
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <article className="xp" id={x.id}>
      <header>
        <span className="tag">{x.id}</span>
        <span className="hb">
          <span className={`v ${status === 'worked' ? 'v-strong' : status === 'failed' ? 'v-now' : 'v-out'}`}>
            {STATUS.find((s) => s.v === status)!.t}
          </span>
          {onRemove && (
            <button type="button" className="del" onClick={onRemove}>
              Remove
            </button>
          )}
        </span>
      </header>
      <h3>{x.title}</h3>
      {x.tested && (
        <p className="note tried">
          <b>Already tried in game:</b> {x.tested.note}
        </p>
      )}
      <p>{x.proves}</p>
      <p className="small">
        <b>Look at:</b> {x.lookAt}
      </p>
      <p className="small">
        <b>Why this field:</b> {x.basis}
      </p>
      <p className="small">
        <b>Files:</b>{' '}
        {withCycle && hasCycle
          ? 'SaveProfile.sav plus your baseline’s suspend files, so the same cycle resumes.'
          : 'SaveProfile.sav only. With your suspend files in place the game resumes that cycle; without them it starts a new one from this save.'}
      </p>
      {hasCycle && (
        <label className="cyc">
          <input type="checkbox" checked={withCycle} onChange={(e) => setWithCycle(e.target.checked)} /> Include your baseline’s suspend
          files
        </label>
      )}
      {x.risk && <p className="warn">{x.risk}</p>}

      {built.error ? <p className="err">{built.error}</p> : <ChangeList rows={built.rows} />}
      {built.issues.length > 0 && (
        <p className="warn">
          Not in the game's schema, written anyway: {built.issues.slice(0, 5).join('; ')}
          {built.issues.length > 5 ? '…' : ''}
        </p>
      )}

      <div className="tbtns">
        <button type="button" className="pri" disabled={!built.bytes} onClick={() => void downloadAll()}>
          Download
        </button>
      </div>
      {msg && (
        <p className="note" role="status">
          {msg}
        </p>
      )}

      {entry.at && (
        <div className="since">
          <h4>What the game did with it</h4>
          {sinceWritten ? (
            <>
              <p className="small">Downloaded {when(entry.at)}, compared with the save uploaded {when(w.uploadedAt)}:</p>
              <ChangeList rows={sinceWritten} empty="Identical to what was downloaded." />
            </>
          ) : (
            <p className="small">Downloaded {when(entry.at)}. Upload the save after playing to compare.</p>
          )}
        </div>
      )}

      <div className="ctl">
        <label>
          Result
          <select value={status} onChange={(e) => update({ status: e.target.value as ResultStatus })}>
            {STATUS.map((s) => (
              <option key={s.v} value={s.v}>
                {s.t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Note
          <input type="text" value={entry.note} placeholder="what you saw" onChange={(e) => update({ note: e.target.value })} />
        </label>
      </div>
    </article>
  )
}

export function Experiments() {
  const w = useWorkspace()
  const [custom, setCustom] = useCustomExperiments()
  // one Experiment object per unchanged custom entry, so adding one doesn't rebuild the others' cards
  const made = useRef(new Map<string, Experiment>())
  const customX = useMemo(
    () =>
      custom.map((c) => {
        const k = JSON.stringify(c)
        if (!made.current.has(k)) made.current.set(k, fromCustom(c))
        return made.current.get(k)!
      }),
    [custom],
  )
  const base = w.baseline
  // keyed on the version, not the object: a version's bytes never change under its id
  const baseBytes = fileOf(base ?? undefined, PROFILE)
  const baseSave = useMemo(() => {
    try {
      return baseBytes ? load(baseBytes) : null
    } catch {
      return null
    }
  }, [base?.id, baseBytes]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="band" id="experiments">
      <div className="wrap">
        <div className="head">
          <h2>Experiments</h2>
          <p className="sub">
            Each one is your baseline plus a single change, so whatever happens in game is down to that change. Download one, and after
            playing upload the save again: the page shows what the game changed. Experiments from R1 on come from the Reference section.
          </p>
        </div>
        {!base || !baseSave ? (
          <p className="empty">Upload a save first: the first one you upload becomes the baseline.</p>
        ) : (
          <div className="xps">
            {EXPERIMENTS.map((x) => (
              <Card key={x.id} x={x} base={base} baseSave={baseSave} />
            ))}
            {customX.map((x) => (
              <Card
                key={x.id}
                x={x}
                base={base}
                baseSave={baseSave}
                onRemove={() => {
                  if (window.confirm(`Remove experiment ${x.id} (${x.title})?`)) setCustom((l) => l.filter((c) => c.id !== x.id))
                }}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
