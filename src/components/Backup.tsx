import { useRef, useState } from 'react'
import { download } from '~/lib/download'
import { exportEverything, importEverything } from '~/lib/everything'

const stamp = () => new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16)

export function Backup() {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  return (
    <details className="parked">
      <summary>Move your record to another browser or to the published site</summary>
      <p className="small">
        Experiment results, notes, the baseline choice and every save in History are kept by this browser, for this address only:{' '}
        <code>localhost:3000</code> and the published site each keep their own. Download everything on one and load it on the other.
      </p>
      <div className="tbtns">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              download(`returnal-save-editor-record-${stamp()}.json`, await exportEverything(), 'application/json')
              setMsg('Downloaded.')
            } catch (e) {
              setMsg(`Could not export: ${(e as Error).message}`)
            } finally {
              setBusy(false)
            }
          }}
        >
          Download everything
        </button>
        <button type="button" disabled={busy} onClick={() => input.current?.click()}>
          Load everything
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            setBusy(true)
            try {
              const { snapshots } = await importEverything(await file.text())
              setMsg(`Loaded ${snapshots} save version(s) and your results. Reloading…`)
              setTimeout(() => location.reload(), 800)
            } catch (err) {
              setMsg(`That file is not an export from this page (${(err as Error).message}).`)
              setBusy(false)
            }
          }}
        />
      </div>
      {msg && <p className="small">{msg}</p>}
    </details>
  )
}
