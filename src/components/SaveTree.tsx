import { useState, type MouseEvent, type ReactNode } from 'react'
import type { Field } from '~/lib/save/editor'
import type { Prop, Save, Value } from '~/lib/save/gvas'
import { editable as isEditable } from '~/lib/save/paths'
import { editor } from '~/lib/save/schema'
import { fieldNote } from '~/content/fieldNotes'

// Tree view of a save. Branches render only while open, so even the 500 KB
// suspended-cycle file stays quick. With `edit`, scalars are editable in place,
// list items can be added and removed, and fields the game left at their default
// can be added from the schema.

/** Finds a props list inside a draft copy of the save. */
export type Locate = (s: Save) => Prop[]
export type EditFn = ((fn: (draft: Save) => void) => void) | null

const short = (t: string) => t.replace(/Property$/, '')
const isStruct = (v: Value): v is { props: Prop[] } => !!v && typeof v === 'object' && !Array.isArray(v) && 'props' in v

function fieldOf(owner: string | undefined, name: string): Field | undefined {
  if (!owner) return undefined
  try {
    return editor.field(owner, name)
  } catch {
    return undefined
  }
}

function fieldType(f: Field): string {
  if (f.type === 'Struct') return f.struct ?? 'Struct'
  if (f.type === 'Enum') return f.enum ?? 'Enum'
  if (f.type === 'Array' || f.type === 'Set') return `${f.type}<${f.inner ? fieldType(f.inner) : '?'}>`
  if (f.type === 'Map') return `Map<${f.key ? fieldType(f.key) : '?'}, ${f.value ? fieldType(f.value) : '?'}>`
  return f.type
}

function typeLabel(p: Prop): string {
  if (p.type === 'StructProperty') return p.struct ?? 'Struct'
  if (p.type === 'ArrayProperty' || p.type === 'SetProperty') {
    return `${short(p.type)}<${p.itag ? p.itag.struct : short(p.inner ?? '?')}>`
  }
  if (p.type === 'MapProperty') return `Map<${short(p.ktype ?? '?')}, ${short(p.vtype ?? '?')}>`
  if (p.enum && p.enum !== 'None') return p.enum
  return short(p.type)
}

function display(v: Value): string {
  if (v === null) return '(empty)'
  if (typeof v === 'string' || typeof v === 'number') return String(v)
  if (isStruct(v)) return '{…}'
  if (!Array.isArray(v) && 'u16' in v) return v.u16
  return JSON.stringify(v)
}

function Fold({ summary, children }: { summary: ReactNode; children: () => ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {open && children()}
    </details>
  )
}

// ------------------------------------------------------------------ scalars

const INTS: Record<string, [number, number]> = {
  IntProperty: [-(2 ** 31), 2 ** 31 - 1],
  UInt32Property: [0, 2 ** 32 - 1],
  Int16Property: [-32768, 32767],
  UInt16Property: [0, 65535],
  Int8Property: [-128, 127],
}

type Parsed = { ok: true; v: Value } | { ok: false }

function parse(type: string, text: string, prev: Value): Parsed {
  const t = text.trim()
  if (type in INTS) {
    if (!/^-?\d+$/.test(t)) return { ok: false }
    const n = Number(t)
    const [lo, hi] = INTS[type]!
    return n >= lo && n <= hi ? { ok: true, v: n } : { ok: false }
  }
  if (type === 'Int64Property' || type === 'UInt64Property') {
    if (!/^-?\d+$/.test(t)) return { ok: false }
    // the writer would wrap a value past 64 bits without a word
    const v = BigInt(t)
    const [lo, hi] = type === 'Int64Property' ? [-(2n ** 63n), 2n ** 63n - 1n] : [0n, 2n ** 64n - 1n]
    return v >= lo && v <= hi ? { ok: true, v: v.toString() } : { ok: false }
  }
  if (type === 'FloatProperty' || type === 'DoubleProperty') {
    const n = Number(t)
    return t !== '' && Number.isFinite(n) ? { ok: true, v: n } : { ok: false }
  }
  if (type === 'ByteProperty' && typeof prev === 'number') {
    const n = Number(t)
    return /^\d+$/.test(t) && n <= 255 ? { ok: true, v: n } : { ok: false }
  }
  // names, strings, enum names, object paths
  if (prev && typeof prev === 'object' && !Array.isArray(prev) && 'u16' in prev) return { ok: true, v: { u16: text } }
  if (text === '' && prev === null) return { ok: true, v: null }
  // the engine writes a string with any character past ASCII as UTF-16, and reads such characters
  // in an ANSI string as '?'
  if ([...text].some((c) => c.charCodeAt(0) > 0x7f)) return { ok: true, v: { u16: text } }
  return { ok: true, v: text }
}

function TextCommit({ type, value, onCommit }: { type: string; value: Value; onCommit: (v: Value) => void }) {
  const shown = value === null ? '' : display(value)
  const [text, setText] = useState(shown)
  const [bad, setBad] = useState(false)
  const [seen, setSeen] = useState(shown)
  if (seen !== shown) {
    // the value changed outside this input (reset, reload): follow it
    setSeen(shown)
    setText(shown)
    setBad(false)
  }
  const commit = () => {
    if (text === shown) return
    const r = parse(type, text, value)
    if (r.ok) {
      setBad(false)
      onCommit(r.v)
    } else {
      setBad(true)
    }
  }
  return (
    <input
      type="text"
      value={text}
      size={Math.min(Math.max(text.length + 1, 4), 48)}
      aria-invalid={bad}
      aria-label="value"
      className={bad ? 'bad' : undefined}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') {
          setText(shown)
          setBad(false)
        }
      }}
    />
  )
}

function Scalar({ type, value, enumName, onCommit }: { type: string; value: Value; enumName?: string; onCommit: ((v: Value) => void) | null }) {
  if (!onCommit) return <code className="pv">{display(value)}</code>
  if (type === 'BoolProperty') {
    return <input type="checkbox" checked={value === 1} aria-label="value" onChange={(e) => onCommit(e.target.checked ? 1 : 0)} />
  }
  const values = enumName && enumName !== 'None' ? editor.schema.enums[enumName] : undefined
  if (values && typeof value === 'string') {
    const list = values.includes(value) ? values : [value, ...values]
    return (
      <select value={value} aria-label="value" onChange={(e) => onCommit(e.target.value)}>
        {list.map((v) => (
          <option key={v} value={v}>
            {v.split('::').pop()}
          </option>
        ))}
      </select>
    )
  }
  return <TextCommit type={type} value={value} onCommit={onCommit} />
}

function AddItem({ inner, enumName, onAdd }: { inner: string; enumName?: string; onAdd: (v: Value) => void }) {
  const values = enumName ? editor.schema.enums[enumName] : undefined
  const [text, setText] = useState(values?.[0] ?? '')
  const [bad, setBad] = useState(false)
  const prev: Value = inner in INTS || inner === 'FloatProperty' || inner === 'DoubleProperty' ? 0 : ''
  const add = () => {
    if (inner === 'BoolProperty') return onAdd(0)
    const r = parse(inner, text, prev)
    if (!r.ok || r.v === '') return setBad(true)
    setBad(false)
    onAdd(r.v)
    if (!values) setText('')
  }
  return (
    <span className="pr">
      {values ? (
        <select value={text} aria-label="new item" onChange={(e) => setText(e.target.value)}>
          {values.map((v) => (
            <option key={v} value={v}>
              {v.split('::').pop()}
            </option>
          ))}
        </select>
      ) : inner === 'BoolProperty' ? null : (
        <input
          type="text"
          value={text}
          placeholder="new item"
          aria-label="new item"
          aria-invalid={bad}
          className={bad ? 'bad' : undefined}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
      )}
      <button type="button" onClick={add}>
        Add
      </button>
    </span>
  )
}

// ------------------------------------------------------------------ rows

interface RowProps {
  p: Prop
  i: number
  at: Locate
  owner?: string
  edit: EditFn
  /** the dotted path of the list this row is in ('' at the top) */
  path: string
}

const stop = (fn: () => void) => (e: MouseEvent) => {
  e.preventDefault()
  fn()
}

/** First name-like value inside a struct, to tell list items apart. */
function preview(props: Prop[]): string {
  const p = props.find((x) => (x.type === 'NameProperty' || x.type === 'StrProperty' || x.type === 'EnumProperty') && typeof x.value === 'string')
  return p ? String(p.value) : ''
}

function StructItems({ p, i, at, edit, path }: RowProps) {
  const items = p.value as Value[]
  const struct = p.itag!.struct
  const itemAt = (j: number): Locate => (s) => ((at(s)[i]!.value as Value[])[j] as { props: Prop[] }).props
  const del = (j: number) => edit?.((d) => void (at(d)[i]!.value as Value[]).splice(j, 1))
  return (
    <ul>
      {items.map((e, j) => (
        <li key={j}>
          {isStruct(e) ? (
            <Fold
              summary={
                <span className="pr">
                  <span className="pn">[{j}]</span>
                  <span className="pt">{struct}</span>
                  <code className="pv">{preview(e.props)}</code>
                  {edit && (
                    <button type="button" className="x" onClick={stop(() => del(j))}>
                      remove
                    </button>
                  )}
                </span>
              }
            >
              {() => <PropsView props={e.props} at={itemAt(j)} owner={struct} edit={edit} path={`${path}[${j}]`} />}
            </Fold>
          ) : (
            <span className="pr">
              <span className="pn">[{j}]</span>
              <code className="pv">{JSON.stringify(e)}</code>
            </span>
          )}
        </li>
      ))}
      {edit && editor.fields(struct) && (
        <li>
          <button type="button" onClick={() => edit((d) => void (at(d)[i]!.value as Value[]).push({ props: [] }))}>
            Add {struct}
          </button>
        </li>
      )}
    </ul>
  )
}

function ScalarItems({ p, i, at, owner, edit }: RowProps) {
  const items = p.value as Value[]
  const enumName = fieldOf(owner, p.name)?.inner?.enum
  const list = (d: Save) => at(d)[i]!.value as Value[]
  return (
    <ul>
      {items.map((e, j) => (
        <li key={j}>
          <span className="pr">
            <span className="pn">[{j}]</span>
            <Scalar type={p.inner!} value={e} enumName={enumName} onCommit={edit ? (v) => edit((d) => void (list(d)[j] = v)) : null} />
            {edit && (
              <button type="button" className="x" onClick={() => edit((d) => void list(d).splice(j, 1))}>
                remove
              </button>
            )}
          </span>
        </li>
      ))}
      {edit && (
        <li>
          <AddItem inner={p.inner!} enumName={enumName} onAdd={(v) => edit((d) => void list(d).push(v))} />
        </li>
      )}
    </ul>
  )
}

function PropRow(props: RowProps) {
  const { p, i, at, owner } = props
  const here = props.path ? `${props.path}.${p.name}` : p.name
  // statistics, challenge submissions and achievement records are never edited here
  const edit = isEditable(here) ? props.edit : null
  const label = (
    <>
      <span className="pn">
        {p.name}
        {p.index ? `[${p.index}]` : ''}
      </span>
      <span className="pt">{typeLabel(p)}</span>
    </>
  )
  const remove = edit ? (
    <button type="button" className="x" title="Remove the field: the game falls back to its default" onClick={stop(() => edit((d) => void at(d).splice(i, 1)))}>
      remove
    </button>
  ) : null

  if (p.raw !== undefined) {
    return (
      <li>
        <span className="pr">
          {label}
          <span className="pt">{p.raw.length / 2} bytes kept exactly as they are</span>
        </span>
      </li>
    )
  }
  const v = p.value!

  if (p.type === 'StructProperty') {
    if (isStruct(v)) {
      return (
        <li>
          <Fold
            summary={
              <span className="pr">
                {label}
                {remove}
              </span>
            }
          >
            {() => <PropsView props={v.props} at={(s) => (at(s)[i]!.value as { props: Prop[] }).props} owner={p.struct} edit={edit} path={here} />}
          </Fold>
        </li>
      )
    }
    return (
      <li>
        <span className="pr">
          {label}
          <code className="pv">{JSON.stringify(v)}</code>
          {remove}
        </span>
      </li>
    )
  }

  if (p.type === 'ArrayProperty' || p.type === 'SetProperty') {
    if (!Array.isArray(v)) {
      return (
        <li>
          <span className="pr">
            {label}
            <span className="pt">{display(v)}</span>
            {remove}
          </span>
        </li>
      )
    }
    const structs = p.type === 'ArrayProperty' && p.inner === 'StructProperty'
    const editable = p.type === 'ArrayProperty' ? edit : null
    return (
      <li>
        <Fold
          summary={
            <span className="pr">
              {label}
              <span className="pt">{v.length} item(s)</span>
              {remove}
            </span>
          }
        >
          {() => (structs ? <StructItems {...props} edit={editable} path={here} /> : <ScalarItems {...props} edit={editable} path={here} />)}
        </Fold>
      </li>
    )
  }

  if (p.type === 'MapProperty') {
    const items = v as Value[][]
    return (
      <li>
        <Fold
          summary={
            <span className="pr">
              {label}
              <span className="pt">{items.length} entr{items.length === 1 ? 'y' : 'ies'}, read-only</span>
              {remove}
            </span>
          }
        >
          {() => (
            <pre className="mapv">
              {items
                .slice(0, 100)
                .map(([k, val]) => `${display(k!)} = ${display(val!)}`)
                .join('\n')}
            </pre>
          )}
        </Fold>
      </li>
    )
  }

  const onCommit = edit ? (nv: Value) => edit((d) => void (at(d)[i]!.value = nv)) : null
  const note = fieldNote(owner, p.name)
  return (
    <li>
      <span className="pr">
        {label}
        <Scalar type={p.type} value={v} enumName={p.enum} onCommit={onCommit} />
        {remove}
      </span>
      {note && <p className="fnote">{note}</p>}
    </li>
  )
}

// ------------------------------------------------------------------ add a field

const CREATABLE = new Set(['Int', 'Int8', 'Int16', 'Int64', 'UInt16', 'UInt32', 'UInt64', 'Float', 'Double', 'Bool', 'Name', 'Str', 'Enum', 'Byte', 'Struct', 'Array', 'Map'])

function creatable(f: Field): boolean {
  if (!CREATABLE.has(f.type)) return false
  if (f.type === 'Struct') return !!f.struct
  if (f.type === 'Enum') return !!f.enum && !!editor.schema.enums[f.enum]
  if (f.type === 'Array') {
    const inner = f.inner
    if (!inner) return false
    return inner.type === 'Struct' ? !!inner.struct : CREATABLE.has(inner.type) && !['Array', 'Map', 'Struct'].includes(inner.type)
  }
  if (f.type === 'Map') return !!f.key && !!f.value && CREATABLE.has(f.key.type) && CREATABLE.has(f.value.type)
  return true
}

function AddField({ props, at, owner, edit, path }: { props: Prop[]; at: Locate; owner: string; edit: (fn: (draft: Save) => void) => void; path: string }) {
  const [pick, setPick] = useState('')
  const have = new Set(props.map((p) => p.name.toLowerCase()))
  const missing = (editor.fields(owner) ?? []).filter((f) => !have.has(f.name.toLowerCase()) && creatable(f) && isEditable(path ? `${path}.${f.name}` : f.name))
  if (!missing.length) return null
  return (
    <li className="addf">
      <span className="pr">
        <select value={pick} aria-label={`Add a field to ${owner}`} onChange={(e) => setPick(e.target.value)}>
          <option value="">Add a field left at its default ({missing.length})…</option>
          {missing.map((f) => (
            <option key={f.name} value={f.name}>
              {f.name}: {fieldType(f)}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!pick}
          onClick={() => {
            edit((d) => void editor.ensure(at(d), owner, pick))
            setPick('')
          }}
        >
          Add
        </button>
      </span>
    </li>
  )
}

export function PropsView({ props, at, owner, edit, path = '' }: { props: Prop[]; at: Locate; owner?: string; edit: EditFn; path?: string }) {
  return (
    <ul>
      {props.map((p, i) => (
        <PropRow key={`${p.name}#${p.index ?? 0}`} p={p} i={i} at={at} owner={owner} edit={edit} path={path} />
      ))}
      {edit && owner && editor.fields(owner) && <AddField props={props} at={at} owner={owner} edit={edit} path={path} />}
    </ul>
  )
}
