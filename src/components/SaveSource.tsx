import { when } from '~/lib/format'
import { useWorkspace } from '~/lib/workspace'
import { FilesTable } from './FilesTable'

export function SaveSource() {
  const w = useWorkspace()

  return (
    <section className="band" id="save">
      <div className="wrap">
        <div className="head">
          <h2>Your save</h2>
          <p className="sub">
            Upload your save files. They are read in this browser and never sent anywhere, and everything you change comes back as a download.
          </p>
        </div>

        <div className="tbtns">
          <label className="btn pri">
            Upload save files
            <input
              type="file"
              multiple
              accept=".sav"
              hidden
              onChange={(e) => {
                const list = [...(e.target.files ?? [])]
                e.target.value = ''
                void w.upload(list)
              }}
            />
          </label>
        </div>

        <details className="parked">
          <summary>Where Returnal keeps its save</summary>
          <ul className="src">
            <li>
              Windows: <code>%LOCALAPPDATA%\Returnal\Steam\Saved\SaveGames</code>
            </li>
            <li>
              Steam on macOS through CrossOver:{' '}
              <code>~/Library/Application Support/Steam/steamapps/compatdata/1649240/pfx/drive_c/users/steamuser/AppData/Local/Returnal/Steam/Saved/SaveGames</code>
            </li>
            <li>
              A slot is up to three files: <code>SaveProfile.sav</code> (progress and settings), <code>SaveProfile.susres.sav</code> (a suspended
              cycle) and <code>SaveProfile.susresvalid.sav</code>.
            </li>
          </ul>
        </details>

        {w.note && (
          <p className={`note ${w.note.kind === 'err' ? 'err' : ''}`} role="status">
            {w.note.text}
          </p>
        )}

        {w.files.length ? (
          <>
            <p className="small">Current save: {w.source}.</p>
            <FilesTable files={w.files} />
          </>
        ) : (
          <p className="empty">No save uploaded yet.</p>
        )}

        <div className="undo">
          <span className="small">
            {w.baseline
              ? `Baseline: ${w.baseline.label} (${w.baseline.source}), ${when(w.baseline.at)}. Every experiment starts from it.`
              : 'No baseline yet: the first save you upload becomes the one every experiment starts from.'}
          </span>
          {w.files.length > 0 && (
            <button type="button" className="del" disabled={w.busy} onClick={() => void w.pinBaseline()}>
              Use the current save as baseline
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
