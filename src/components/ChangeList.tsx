import type { Change } from '~/lib/save/diff'

const show = (v: unknown) => {
  const s = typeof v === 'string' ? v : (JSON.stringify(v) ?? '–')
  return s.length > 140 ? `${s.slice(0, 137)}…` : s
}

const CLS = { '+': 'op-add', '-': 'op-del', '~': 'op-mod' } as const

export function ChangeList({ rows, empty = 'No differences.', limit = 200 }: { rows: Change[]; empty?: string; limit?: number }) {
  if (!rows.length) return <p className="small">{empty}</p>
  return (
    <>
      <ul className="chg">
        {rows.slice(0, limit).map((c) => (
          <li key={c.op + c.path} className={CLS[c.op]}>
            <b>{c.op}</b> {c.path}
            {c.op === '~' && <>: {show(c.before)} → {show(c.after)}</>}
            {c.op === '+' && <> = {show(c.after)}</>}
            {c.op === '-' && <> (was {show(c.before)})</>}
          </li>
        ))}
      </ul>
      {rows.length > limit && <p className="small">{rows.length - limit} more not shown.</p>}
    </>
  )
}
