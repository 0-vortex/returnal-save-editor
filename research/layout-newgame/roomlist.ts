// Prints the (RoomIndex, RoomName) pairs a suspend file (SaveProfile.susres.sav) records per room, as
// list<TAB>index<TAB>name. Reads the file only.
//
//   node roomlist.mjs SaveProfile.susres.sav
import { readFileSync } from 'node:fs'
import { type Prop, load } from '../../src/lib/save/gvas'

const save = load(new Uint8Array(readFileSync(process.argv[2]!))) as unknown as { props: Prop[] }
const out = new Set<string>()
function visit(v: unknown, path: string): void {
  if (Array.isArray(v)) { v.forEach((e, i) => visit(e, `${path}[${i}]`)); return }
  if (!v || typeof v !== 'object' || !('props' in (v as object))) return
  const props = (v as { props: Prop[] }).props
  const idx = props.find((p) => p.name === 'RoomIndex')
  const name = props.find((p) => p.name === 'RoomName')
  if (idx && name) out.add(`${path.replace(/\[\d+\]/g, '[]').split('.').slice(-2).join('.')}\t${idx.value}\t${name.value}`)
  for (const p of props) visit(p.value, `${path}.${p.name}`)
}
for (const p of save.props) visit(p.value, p.name)
for (const x of [...out].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) console.log(x)
