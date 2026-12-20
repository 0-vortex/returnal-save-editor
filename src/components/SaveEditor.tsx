import { useMemo, useState } from 'react'
import { download } from '~/lib/download'
import { diff, flatten } from '~/lib/save/diff'
import { PROFILE, type SaveFileName, encode } from '~/lib/save/files'
import { ownerOf } from '~/lib/save/gvas'
import { toJson } from '~/lib/save/json'
import { useWorkspace } from '~/lib/workspace'
import { ChangeList } from './ChangeList'
import { PropsView } from './SaveTree'

function Search({ props, q }: { props: Parameters<typeof flatten>[0]; q: string }) {
  const hits = useMemo(() => {
    const needle = q.toLowerCase()
    const out: [string, string][] = []
    for (const [k, v] of flatten(props)) {
      const s = typeof v === 'string' ? v : JSON.stringify(v)
      if (k.toLowerCase().includes(needle) || s.toLowerCase().includes(needle)) out.push([k, s.length > 160 ? `${s.slice(0, 157)}…` : s])
      if (out.length >= 300) break
    }
    return out
  }, [props, q])
  if (!hits.length) return <p className="empty">Nothing matches “{q}”.</p>
  return (
    <ul className="chg">
      {hits.map(([k, s]) => (
        <li key={k} className="op-mod">
          {k} = {s}
        </li>
      ))}
    </ul>
  )
}

export function SaveEditor() {
  const w = useWorkspace()
  const [which, setWhich] = useState<SaveFileName>(PROFILE)
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')

  const changes = useMemo(() => (w.profile?.save && w.edited ? diff(w.profile.save, w.edited) : []), [w.profile, w.edited])
  const file = w.files.find((f) => f.name === which) ?? w.profile ?? w.files[0]
  const isProfile = file?.name === PROFILE
  const save = isProfile ? (w.edited ?? file?.save) : file?.save

  const downloadEdits = async () => {
    if (!w.edited) return
    setMsg('')
    try {
      const bytes = encode(w.edited)
      download(PROFILE, bytes)
      await w.record('downloaded edits', `${changes.length} change(s)`, new Map([[PROFILE, bytes]]))
      setMsg('Downloaded SaveProfile.sav with your edits. A copy is in History.')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <section className="band alt" id="edit">
      <div className="wrap">
        <div className="head">
          <h2>Browse and edit</h2>
          <p className="sub">
            Edits apply to SaveProfile.sav. Fields the game left at their default are missing from the file: add them from the list under each
            block. Removing a field puts it back to the game's default.
          </p>
        </div>

        {!file || !save ? (
          <p className="empty">Upload a save to browse it.</p>
        ) : (
          <>
            <div className="choose">
              <label>
                File
                <select value={file.name} onChange={(e) => setWhich(e.target.value as SaveFileName)}>
                  {w.files.map((f) => (
                    <option key={f.name} value={f.name}>
                      {f.name}
                      {f.name === PROFILE ? '' : ' (read-only)'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Search fields and values
                <input type="text" value={q} placeholder="e.g. GameplayFlags" onChange={(e) => setQ(e.target.value)} />
              </label>
            </div>

            <div className="tree" aria-label={`${file.name} fields`}>
              {q.trim() ? (
                <Search props={save.props} q={q.trim()} />
              ) : (
                <PropsView props={save.props} at={(s) => s.props} owner={ownerOf(save)} edit={isProfile ? w.edit : null} />
              )}
            </div>

            <h3 className="sh">Your changes to SaveProfile.sav</h3>
            <ChangeList rows={changes} empty="No edits yet." />
            <div className="tbtns">
              <button type="button" className="pri" disabled={!w.edited || !changes.length} onClick={() => void downloadEdits()}>
                Download edited SaveProfile.sav
              </button>
              <button type="button" onClick={() => download(`${file.name}.json`, toJson(save), 'application/json')}>
                Download as JSON
              </button>
              <button type="button" disabled={!w.edited} onClick={w.resetEdits}>
                Discard edits
              </button>
            </div>
            {msg && (
              <p className="note" role="status">
                {msg}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}
