import { useState } from 'react'
import { exportData, importData } from '~/lib/store'

export function Backup() {
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  return (
    <details className="parked">
      <summary>Back up or move your data</summary>
      <p className="small">Experiment results, notes and the baseline choice are saved in this browser. Copy a backup to keep them or move them to another browser. Save snapshots are not in it: download those from Snapshots.</p>
      <div className="tbtns">
        <button
          type="button"
          onClick={async () => {
            const data = exportData()
            try {
              await navigator.clipboard.writeText(data)
              setMsg('Backup copied.')
            } catch {
              setText(data)
              setMsg('Copy it from the box below.')
            }
          }}
        >
          Copy backup
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              importData(text)
              setText('')
              setMsg('Backup restored.')
            } catch {
              setMsg('That text is not a backup from this page.')
            }
          }}
        >
          Restore from text
        </button>
      </div>
      <label htmlFor="b-text" className="block">
        Backup text
        <textarea id="b-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a backup here" />
      </label>
      {msg && <p className="small">{msg}</p>}
    </details>
  )
}
