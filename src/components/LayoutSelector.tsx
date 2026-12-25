import { useEffect, useMemo, useState } from 'react'
import { download } from '~/lib/download'
import { BIOMES, type Catalog, type Layout, currentLayout, loadCatalog, toBoss, toLayout, withLayout } from '~/lib/layouts'
import { encode } from '~/lib/save/files'
import type { LoadedFile } from '~/lib/save/files'
import { type RoomPick, roomPicks, withVariants } from '~/lib/variants'
import { useWorkspace } from '~/lib/workspace'

type SortKey = 'boss' | 'metres' | 'rewards' | 'health' | 'maxHp' | 'spawns'
const SORTS: { k: SortKey; t: string; by: (l: Layout) => number | null; desc?: boolean }[] = [
  { k: 'boss', t: 'Fewest rooms to the boss', by: (l) => toBoss(l).rooms },
  { k: 'metres', t: 'Shortest walk to the boss', by: (l) => toBoss(l).metres },
  { k: 'spawns', t: 'Fewest enemy spawn points', by: (l) => l.spawns },
  { k: 'rewards', t: 'Most reward rooms', by: (l) => l.rewards, desc: true },
  { k: 'health', t: 'Most health pickups', by: (l) => l.health, desc: true },
  { k: 'maxHp', t: 'Most max-health pickups', by: (l) => l.maxHp, desc: true },
]

const dash = (n: number | null) => (n === null ? '–' : n.toLocaleString())

export function LayoutSelector() {
  const w = useWorkspace()
  const susres = w.files.find((f) => f.name === 'SaveProfile.susres.sav')
  const cur = useMemo(() => (susres?.save ? currentLayout(susres.save) : null), [susres])
  const [cat, setCat] = useState<Catalog | null>(null)
  const [msg, setMsg] = useState('')
  const [sort, setSort] = useState<SortKey>('boss')
  const [variant, setVariant] = useState('')
  const [limit, setLimit] = useState(25)

  useEffect(() => {
    setCat(null)
    setMsg('')
    if (!cur) return
    // a catalog that arrives after the save changed belongs to the old cycle: drop it
    let stale = false
    loadCatalog(cur.generator, cur.flags)
      .then((c) => {
        if (stale) return
        if (c) setCat(c)
        else setMsg(`No shipped layouts are catalogued for ${cur.generator} story state ${cur.flags}.`)
      })
      .catch((e: Error) => {
        if (!stale) setMsg(`Could not load the layouts: ${e.message}`)
      })
    return () => {
      stale = true
    }
  }, [cur?.generator, cur?.flags]) // eslint-disable-line react-hooks/exhaustive-deps

  const layouts = useMemo(() => (cat ? cat.layouts.map(toLayout) : []), [cat])
  const current = useMemo(
    () => (cat && cur ? layouts.find((l) => cat.files[l.file]!.name === cur.name && l.seed === cur.seed) : undefined),
    [cat, cur, layouts],
  )
  const variants = useMemo(() => (cat ? [...new Set(cat.files.map((f) => f.variant))].filter(Boolean) : []), [cat])
  const rows = useMemo(() => {
    if (!cat) return []
    const s = SORTS.find((x) => x.k === sort)!
    const key = (l: Layout) => s.by(l) ?? (s.desc ? -Infinity : Infinity)
    return layouts
      .filter((l) => !variant || cat.files[l.file]!.variant === variant)
      .sort((a, b) => (s.desc ? key(b) - key(a) : key(a) - key(b)))
  }, [cat, layouts, sort, variant])

  const name = (l: Layout) => {
    const f = cat!.files[l.file]!
    return `${f.variant ? `${f.variant} · ` : ''}${f.name.replace('.biolayout', '')} · #${l.index}`
  }

  const choose = async (l: Layout) => {
    if (!susres?.save || !cat || !cur) return
    if (cat.generator !== cur.generator || cat.flags !== cur.flags) return setMsg('The layouts are still loading for this cycle; try again in a moment.')
    try {
      const bytes = encode(withLayout(susres.save, cat, l))
      const files = new Map(w.files.map((f) => [f.name, f.bytes] as const))
      files.set('SaveProfile.susres.sav', bytes)
      // download first: a History write that fails must not cost the file
      download('SaveProfile.susres.sav', bytes)
      await w.record(`layout ${name(l)}`, 'layout selector', files)
      setMsg(`Downloaded SaveProfile.susres.sav on layout ${name(l)}. It is also in History.`)
    } catch (e) {
      setMsg(`Could not write the suspend file: ${(e as Error).message}`)
    }
  }

  return (
    <section className="band" id="layout">
      <div className="wrap">
        <div className="head">
          <h2>Layout</h2>
          <p className="sub">
            Move your suspended cycle to another of the layouts the game ships for your story state: sort them by rooms or metres to the
            boss, enemies, rewards or health, and download the suspend file.
          </p>
        </div>

        {!susres ? (
          <p className="empty">Upload your save with its SaveProfile.susres.sav (the suspended cycle) to choose a layout.</p>
        ) : !cur ? (
          <p className="empty">This suspend file names no layout the catalog knows.</p>
        ) : (
          <>
            <p>
              <b>Your cycle:</b> {BIOMES[cur.generator] ?? cur.generator}, story state <code>{cur.flags}</code>
              {current && cat ? (
                <>
                  , layout <code>{name(current)}</code>: {dash(toBoss(current).rooms)} rooms and {dash(toBoss(current).metres)} m to the boss,{' '}
                  {dash(current.spawns)} enemy spawn points, {dash(current.rewards)} reward rooms.
                </>
              ) : (
                <>
                  , file <code>{cur.name}</code>, seed {cur.seed}.
                </>
              )}
            </p>
            <p className="note small">
              Tested on PC: a cycle suspended in its <b>start room</b> loads the chosen layout when resumed (CS, CF and NG-A in the Record).
              Suspended anywhere else, it is untested. Only your story state&rsquo;s own layouts are offered, because the game builds the rooms
              from the layout and your story flags. The download is <code>SaveProfile.susres.sav</code> only; your other two save files stay
              as they are.
            </p>
            {msg && <p className="small">{msg}</p>}
            {susres.save && <RoomVariants susres={susres} />}
            {!cat ? (
              !msg && <p className="small">Loading the layouts…</p>
            ) : (
              <>
                <div className="ctl">
                  <label>
                    Sort
                    <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                      {SORTS.map((s) => (
                        <option key={s.k} value={s.k}>
                          {s.t}
                        </option>
                      ))}
                    </select>
                  </label>
                  {variants.length > 1 && (
                    <label>
                      Variant
                      <select value={variant} onChange={(e) => setVariant(e.target.value)}>
                        <option value="">All ({cat.files.length} files)</option>
                        {variants.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <span className="small">{rows.length.toLocaleString()} layouts</span>
                </div>
                <table className="stack">
                  <thead>
                    <tr>
                      <th>Layout</th>
                      <th>Rooms to boss</th>
                      <th>Metres</th>
                      <th>Enemy spawns</th>
                      <th>Rewards</th>
                      <th>Shops</th>
                      <th>Health</th>
                      <th>Max health</th>
                      {cat.exits.map((x) => (
                        <th key={x}>To {x.replace(/^[A-Z]+_Exit/, '').replace(/_\d+$/, '')}</th>
                      ))}
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, limit).map((l) => (
                      <tr key={`${l.file}-${l.index}`} className={l === current ? 'cur' : undefined}>
                        <td>
                          <code>{name(l)}</code>
                          {l === current && <span className="conf v">yours</span>}
                        </td>
                        <td>{dash(toBoss(l).rooms)}</td>
                        <td>{dash(toBoss(l).metres)}</td>
                        <td>{dash(l.spawns)}</td>
                        <td>{dash(l.rewards)}</td>
                        <td>{dash(l.shops)}</td>
                        <td>{dash(l.health)}</td>
                        <td>{dash(l.maxHp)}</td>
                        {l.exits.map((h, i) => (
                          <td key={i}>{dash(h)}</td>
                        ))}
                        <td>
                          <button type="button" disabled={l === current} onClick={() => void choose(l)}>
                            Use this layout
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > limit && (
                  <button type="button" onClick={() => setLimit((n) => n + 50)}>
                    Show 50 more
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}

const short = (room: string, sublevel: string) => (sublevel.toLowerCase().startsWith(`${room.toLowerCase()}_`) ? sublevel.slice(room.length + 1) : sublevel)

function RoomVariants({ susres }: { susres: LoadedFile }) {
  const w = useWorkspace()
  const picks = useMemo<RoomPick[]>(() => (susres.save ? roomPicks(susres.save) : []), [susres])
  const [choice, setChoice] = useState<Record<number, string>>({})
  const [msg, setMsg] = useState('')
  useEffect(() => setChoice({}), [susres])
  if (!picks.length) return null
  const changed = picks.filter((p) => choice[p.index] && choice[p.index] !== p.pick)

  const save = async () => {
    try {
      const bytes = encode(withVariants(susres.save!, new Map(changed.map((p) => [p.index, choice[p.index]!]))))
      const files = new Map(w.files.map((f) => [f.name, f.bytes] as const))
      files.set('SaveProfile.susres.sav', bytes)
      const label = changed.map((p) => `${p.room} ${short(p.room, choice[p.index]!)}`).join(', ')
      download('SaveProfile.susres.sav', bytes)
      await w.record(`variants ${label}`, 'layout selector', files)
      setMsg(`Downloaded SaveProfile.susres.sav with ${label}. It is also in History.`)
    } catch (e) {
      setMsg(`Could not write the suspend file: ${(e as Error).message}`)
    }
  }

  return (
    <>
      <h3>Room variants</h3>
      <p className="small">
        The rooms whose variant your cycle has already picked, which are the ones near where you suspended. Choose another and download:
        the game loads the chosen variant when the cycle resumes (rooms tests R10 and R10-2 in the Record, confirmed in game). The
        percentages are the game&rsquo;s own odds for a new roll in this biome.
      </p>
      <table className="stack">
        <thead>
          <tr>
            <th>Room</th>
            <th>Variant</th>
          </tr>
        </thead>
        <tbody>
          {picks.map((p) => (
            <tr key={p.index}>
              <td>
                <code>{p.room}</code> <span className="small">#{p.index}</span>
              </td>
              <td>
                <select value={choice[p.index] ?? p.pick} onChange={(e) => setChoice((c) => ({ ...c, [p.index]: e.target.value }))}>
                  {p.options.map((o) => (
                    <option key={o.sublevel} value={o.sublevel}>
                      {short(p.room, o.sublevel)} ({Math.round(o.chance * 100)}%){o.required ? `, needs ${o.required}` : ''}
                      {o.forbidden ? `, not with ${o.forbidden}` : ''}
                      {o.sublevel.toLowerCase() === p.pick.toLowerCase() ? ', yours' : ''}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="tbtns">
        <button type="button" disabled={!changed.length} onClick={() => void save()}>
          Download with these variants
        </button>
      </div>
      {msg && <p className="small">{msg}</p>}
    </>
  )
}
