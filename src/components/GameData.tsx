import { useMemo, useState } from 'react'
import { SRC } from '~/content/facts'
import { download } from '~/lib/download'
import { bytes } from '~/lib/format'
import { Pak } from '~/lib/game/pak'
import { reflect, saveSchema, sortedJson } from '~/lib/game/reflect'
import { SCHEMA } from '~/lib/save/schema'

function SchemaPanel() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [json, setJson] = useState<string | null>(null)
  const counts = `${Object.keys(SCHEMA.classes).length} save classes, ${Object.keys(SCHEMA.structs).length} structs, ${Object.keys(SCHEMA.enums).length} enums`

  const rebuild = async (f: File) => {
    setBusy(true)
    setMsg(null)
    setJson(null)
    try {
      const full = reflect(new Uint8Array(await f.arrayBuffer()))
      const text = sortedJson(saveSchema(full))
      setJson(text)
      setMsg(
        text === sortedJson(SCHEMA)
          ? { ok: true, text: `Same as the schema this site ships (${counts}).` }
          : { ok: false, text: 'Differs from the shipped schema: the game was probably updated. Download it and replace src/lib/save/schema.json.' },
      )
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h3>Save schema</h3>
      <p className="small">
        Field names and types come from the game's own reflection data: {counts}. After a game update, rebuild them from{' '}
        <code>Returnal/Binaries/Win64/Returnal-Returnal-Win64-Shipping.dll</code>. The DLL is read, never run.
      </p>
      <div className="tbtns">
        <label className="btn">
          {busy ? 'Reading…' : 'Choose the game DLL'}
          <input
            type="file"
            accept=".dll"
            hidden
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void rebuild(f)
            }}
          />
        </label>
        {json && (
          <button type="button" onClick={() => download('schema.json', json, 'application/json')}>
            Download schema.json
          </button>
        )}
      </div>
      {msg && <p className={msg.ok ? 'small' : 'err'}>{msg.text}</p>}
    </div>
  )
}

const MAX_HITS = 200

function PaksPanel() {
  const [paks, setPaks] = useState<Pak[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')

  const open = async (list: File[]) => {
    setBusy(true)
    setErr('')
    try {
      const out: Pak[] = []
      for (const f of list.filter((x) => x.name.endsWith('.pak')).sort((a, b) => a.name.localeCompare(b.name))) out.push(await Pak.open(f, f.name))
      if (!out.length) throw new Error('Choose the .pak files from Returnal/Content/Paks.')
      setPaks(out)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const summary = useMemo(() => {
    const by = new Map<string, number>()
    let n = 0
    for (const p of paks)
      for (const e of p.entries.values()) {
        const m = p.methodOf(e)
        by.set(m, (by.get(m) ?? 0) + 1)
        n++
      }
    return { n, by: [...by].sort((a, b) => b[1] - a[1]) }
  }, [paks])

  const hits = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (needle.length < 3) return []
    const out: { pak: Pak; path: string }[] = []
    for (const p of paks) {
      for (const path of p.entries.keys()) {
        if (path.toLowerCase().includes(needle)) out.push({ pak: p, path })
        if (out.length >= MAX_HITS) return out
      }
    }
    return out
  }, [paks, q])

  const extract = async (pak: Pak, path: string) => {
    setErr('')
    try {
      download(path.split('/').pop()!, await pak.extract(path))
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  return (
    <div>
      <h3>Game files</h3>
      <p className="small">
        Lists every file in the paks; only the index is read, not the gigabytes. Stored and zlib entries extract here. Oodle entries, which
        include the item and flag catalogs in <code>Content/RawData</code>, need{' '}
        <a href={SRC.unpacker.u} rel="noopener">
          u4pakreturnal or FModel
        </a>
        .
      </p>
      <div className="tbtns">
        <label className="btn">
          {busy ? 'Reading…' : 'Choose .pak files'}
          <input
            type="file"
            multiple
            accept=".pak"
            hidden
            disabled={busy}
            onChange={(e) => {
              const list = [...(e.target.files ?? [])]
              e.target.value = ''
              void open(list)
            }}
          />
        </label>
      </div>
      {err && <p className="err">{err}</p>}
      {paks.length > 0 && (
        <>
          <p className="small">
            {paks.length} pak(s), {summary.n.toLocaleString()} files: {summary.by.map(([m, c]) => `${c.toLocaleString()} ${m}`).join(', ')}.
          </p>
          <label className="block">
            Find files (3+ characters)
            <input type="text" value={q} placeholder="e.g. PermaUpgrades" onChange={(e) => setQ(e.target.value)} />
          </label>
          {q.trim().length >= 3 && (
            <ul className="chg">
              {hits.map(({ pak, path }) => {
                const e = pak.entries.get(path)!
                return (
                  <li key={pak.name + path} className="op-mod pakrow">
                    <span>
                      {path} <span className="pt">{pak.methodOf(e)} · {bytes(e.usize)}</span>
                    </span>
                    {pak.canExtract(e) && (
                      <button type="button" className="del" onClick={() => void extract(pak, path)}>
                        Extract
                      </button>
                    )}
                  </li>
                )
              })}
              {!hits.length && <li className="op-mod">Nothing matches.</li>}
              {hits.length >= MAX_HITS && <li className="op-mod">First {MAX_HITS} shown: narrow the search.</li>}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

export function GameData() {
  return (
    <section className="band alt" id="game">
      <div className="wrap">
        <div className="head">
          <h2>Game data</h2>
          <p className="sub">Rebuild the schema after a game update and look inside the game's packages. Everything is read in this browser.</p>
        </div>
        <div className="lab">
          <SchemaPanel />
          <PaksPanel />
        </div>
      </div>
    </section>
  )
}
