import { useMemo, useState } from 'react'
import { downloadFiles } from '~/lib/download'
import { bytes, when } from '~/lib/format'
import { diff } from '~/lib/save/diff'
import { PROFILE } from '~/lib/save/files'
import { load } from '~/lib/save/gvas'
import { type Snapshot, useWorkspace } from '~/lib/workspace'
import { ChangeList } from './ChangeList'

function Compare({ s }: { s: Snapshot }) {
  const w = useWorkspace()
  const rows = useMemo(() => {
    const b = s.files.find((f) => f.name === PROFILE)?.bytes
    if (!b || !w.profile?.save) return null
    try {
      return diff(load(b), w.profile.save)
    } catch {
      return null
    }
  }, [s, w.profile])
  if (!rows) return <p className="small">Nothing to compare: this version or the current save has no {PROFILE}.</p>
  return <ChangeList rows={rows} empty="The current SaveProfile.sav is identical to this version." />
}

export function Snapshots() {
  const w = useWorkspace()
  const [open, setOpen] = useState<string | null>(null)

  return (
    <section className="band alt" id="history">
      <div className="wrap">
        <div className="head">
          <h2>History</h2>
          <p className="sub">Every save you upload and every file you download, kept in this browser so you can go back, compare or download again.</p>
        </div>
        {!w.snapshots.length ? (
          <p className="empty">Nothing yet.</p>
        ) : (
          <table className="stack">
            <thead>
              <tr>
                <th>Version</th>
                <th>When</th>
                <th>Details</th>
                <th>Files</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {w.snapshots.map((s) => (
                <tr key={s.id}>
                  <td>
                    {s.label}
                    {w.baseline?.id === s.id && <span className="conf v">baseline</span>}
                    {open === s.id && <Compare s={s} />}
                  </td>
                  <td>{when(s.at)}</td>
                  <td>{s.source}</td>
                  <td className="small">
                    {s.files.map((f) => (
                      <div key={f.name}>
                        {f.name} · {bytes(f.bytes.length)}
                      </div>
                    ))}
                  </td>
                  <td>
                    <div className="tbtns">
                      <button type="button" className="del" onClick={() => w.open(s)}>
                        Open
                      </button>
                      <button type="button" className="del" onClick={() => setOpen(open === s.id ? null : s.id)}>
                        {open === s.id ? 'Hide diff' : 'Diff with current'}
                      </button>
                      <button type="button" className="del" onClick={() => downloadFiles(`returnal-${s.label.replace(/[^\w.-]+/g, '-')}-${s.id}.zip`, new Map(s.files.map((f) => [f.name, f.bytes])))}>
                        Download
                      </button>
                      <button
                        type="button"
                        className="del"
                        onClick={() => {
                          if (window.confirm(`Delete “${s.label}” from ${when(s.at)}? This cannot be undone.`)) void w.removeSnapshot(s.id)
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
