import { useMemo, useState } from 'react'
import { HISTORY, RECORD, type RecordResult, sourceUrl } from '~/content/record'

const RESULT: { [K in RecordResult]: { t: string; c: string } } = {
  worked: { t: 'Worked', c: 'v v-strong' },
  failed: { t: 'Did not work', c: 'v v-now' },
  unclear: { t: 'Unclear', c: 'v' },
  untested: { t: 'Not tested', c: 'v v-out' },
}
const ORDER: RecordResult[] = ['worked', 'failed', 'unclear', 'untested']

export function TestRecord() {
  const areas = useMemo(() => [...new Set(RECORD.map((r) => r.area))], [])
  const [area, setArea] = useState('')
  const [result, setResult] = useState<RecordResult | ''>('')
  const rows = RECORD.filter((r) => (!area || r.area === area) && (!result || r.result === result))
  const count = (k: RecordResult) => RECORD.filter((r) => r.result === k).length

  return (
    <section className="band" id="record">
      <div className="wrap">
        <div className="head">
          <h2>Record</h2>
          <p className="sub">
            Everything tried in game so far, from this site&rsquo;s experiments and from the research sessions, with what happened. Each row
            links to its notes in the repository.
          </p>
        </div>
        <p className="small">
          {ORDER.map((k) => `${count(k)} ${RESULT[k].t.toLowerCase()}`).join(' · ')}, {RECORD.length} in all.
        </p>
        <div className="ctl">
          <label>
            Area
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">All</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            Result
            <select value={result} onChange={(e) => setResult(e.target.value as RecordResult | '')}>
              <option value="">All</option>
              {ORDER.map((k) => (
                <option key={k} value={k}>
                  {RESULT[k].t}
                </option>
              ))}
            </select>
          </label>
        </div>
        <table className="stack">
          <thead>
            <tr>
              <th>Test</th>
              <th>What was tried</th>
              <th>Result</th>
              <th>What happened</th>
              <th>When</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.area}-${r.id}`}>
                <td>
                  <b>{r.id}</b>
                  <div className="small">{r.area}</div>
                </td>
                <td>
                  {r.title}
                  <div className="small">{r.change}</div>
                </td>
                <td>
                  <span className={RESULT[r.result].c}>{RESULT[r.result].t}</span>
                </td>
                <td>
                  {r.outcome}{' '}
                  <a className="small" href={sourceUrl(r.source)} target="_blank" rel="noreferrer">
                    notes
                  </a>
                </td>
                <td className="small">{r.date ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>Save history behind this site&rsquo;s tests</h3>
        <p className="small">
          The maintainer&rsquo;s uploads and experiment downloads, with what each one changed. Identity fields are left out, and the save files
          themselves are not published.
        </p>
        <table className="stack">
          <thead>
            <tr>
              <th>When</th>
              <th>Version</th>
              <th>What it changed</th>
            </tr>
          </thead>
          <tbody>
            {HISTORY.map((h) => (
              <tr key={h.at + h.label}>
                <td className="small">{h.at.slice(0, 16).replace('T', ' ')}</td>
                <td>
                  {h.label}
                  <div className="small">{h.files.join(', ')}</div>
                </td>
                <td className="small">
                  {h.changes.length
                    ? h.changes.map((c) => (
                        <div key={c.path}>
                          <code>{c.path}</code>: {c.before ?? '–'} → {c.after ?? '–'}
                        </div>
                      ))
                    : '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
