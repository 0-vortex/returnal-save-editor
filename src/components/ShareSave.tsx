import { useState } from 'react'
import { anonymize, summarize } from '~/lib/anonymize'
import { download } from '~/lib/download'
import { encode, isSaveFile } from '~/lib/save/files'
import { load } from '~/lib/save/gvas'
import { zip } from '~/lib/zip'

const PATHS = [
  { os: 'Windows', path: '%LOCALAPPDATA%\\Returnal\\Steam\\Saved\\SaveGames', how: 'paste it into the file window’s address bar' },
  {
    os: 'Steam Deck, Linux',
    path: '~/.local/share/Steam/steamapps/compatdata/1649240/pfx/drive_c/users/steamuser/AppData/Local/Returnal/Steam/Saved/SaveGames',
    how: 'press Ctrl+L in the file window and paste it',
  },
  {
    os: 'Mac (CrossOver)',
    path: '~/Library/Application Support/Steam/steamapps/compatdata/1649240/pfx/drive_c/users/steamuser/AppData/Local/Returnal/Steam/Saved/SaveGames',
    how: 'press Cmd+Shift+G in the file window and paste it',
  },
]

interface Result {
  name: string
  zip: Uint8Array
  files: { name: string; removed: string[] }[]
  skipped: string[]
  failed: string[]
}

export function ShareSave() {
  const [res, setRes] = useState<Result | null>(null)
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState('')

  const run = async (list: File[]) => {
    setMsg('')
    setRes(null)
    const files: { name: string; data: Uint8Array }[] = []
    const report: Result['files'] = []
    const skipped: string[] = []
    const failed: string[] = []
    for (const f of list) {
      if (!isSaveFile(f.name)) {
        skipped.push(f.name)
        continue
      }
      try {
        const { save, removed } = anonymize(load(new Uint8Array(await f.arrayBuffer())))
        files.push({ name: f.name, data: encode(save) })
        report.push({ name: f.name, removed: summarize(removed) })
      } catch {
        failed.push(f.name)
      }
    }
    if (!files.length) {
      setMsg('None of those could be read as a Returnal save (SaveProfile.sav, SaveProfile.susres.sav, SaveProfile.susresvalid.sav).')
      return
    }
    const note = [
      'Anonymized with https://0-vortex.github.io/returnal-save-editor/',
      `on ${new Date().toISOString()}.`,
      '',
      ...report.map((r) => `${r.name}: ${r.removed.length ? `removed ${r.removed.join('; ')}` : 'nothing to remove'}`),
    ].join('\n')
    const data = zip([...files, { name: 'ANONYMIZED.txt', data: new TextEncoder().encode(`${note}\n`) }])
    const name = `returnal-save-anonymized-${new Date().toISOString().slice(0, 10)}.zip`
    setRes({ name, zip: data, files: report, skipped, failed })
    download(name, data, 'application/zip')
  }

  return (
    <section className="band alt" id="share">
      <div className="wrap">
        <div className="head">
          <h2>Anonymize and share your save</h2>
          <p className="sub">
            Pick your save files. This page removes your account details and downloads one zip to post on Discord or send by email. Nothing is
            uploaded.
          </p>
        </div>
        <ol className="small">
          <li>
            Close the game. Your save is in this folder:
            <ul>
              {PATHS.map((p) => (
                <li key={p.os}>
                  <b>{p.os}:</b> <code>{p.path}</code>{' '}
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(p.path).then(() => setCopied(p.os))
                    }}
                  >
                    {copied === p.os ? 'Copied' : 'Copy'}
                  </button>{' '}
                  ({p.how})
                </li>
              ))}
            </ul>
          </li>
          <li>Choose all three files there: SaveProfile.sav, SaveProfile.susres.sav and SaveProfile.susresvalid.sav.</li>
          <li>Post the zip that downloads.</li>
        </ol>
        <div className="tbtns">
          <label className="btn pri">
            Choose save files
            <input
              type="file"
              multiple
              accept=".sav"
              hidden
              onChange={(e) => {
                const list = [...(e.target.files ?? [])]
                e.target.value = ''
                if (list.length) void run(list)
              }}
            />
          </label>
        </div>
        {msg && <p className="note err">{msg}</p>}
        {res && (
          <div className="note">
            <p>
              <b>Downloaded {res.name}.</b>{' '}
              <button type="button" onClick={() => download(res.name, res.zip, 'application/zip')}>
                Download again
              </button>
            </p>
            <ul className="small">
              {res.files.map((f) => (
                <li key={f.name}>
                  {f.name}: {f.removed.length ? `removed ${f.removed.join('; ')}` : 'no account details in it'}
                </li>
              ))}
              {res.failed.map((f) => (
                <li key={f} className="warn">
                  {f}: left out, because it could not be read and so could not be anonymized
                </li>
              ))}
              {res.skipped.length > 0 && <li>Not save files, left out: {res.skipped.join(', ')}</li>}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
