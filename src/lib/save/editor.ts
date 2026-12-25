// Schema-aware editing. The schema is the game's own reflection data for the save
// classes (lib/game/reflect.ts). The game writes only fields that differ from their
// defaults, so most fields are absent from a fresh save: the schema is what lets
// us create them with the exact tag layout the game expects.

import { type Prop, type Value, blankStruct } from './gvas'

export interface Field {
  name: string
  type: string
  /** null: a struct from another module the scan could not name */
  struct?: string | null
  enum?: string
  underlying?: string
  inner?: Field
  key?: Field
  value?: Field
}

export interface Schema {
  classes: Record<string, Field[]>
  structs: Record<string, Field[]>
  /** enum name -> enumerator names as the game stores them ("EBiome::Citadel") */
  enums: Record<string, string[]>
}

const ZERO_GUID = '0'.repeat(32)

/** Reflection type -> property tag type. UE 4.25 tags class references as object properties. */
export const TAG_TYPE: Record<string, string> = {
  Int: 'IntProperty', Int8: 'Int8Property', Int16: 'Int16Property', Int64: 'Int64Property',
  UInt16: 'UInt16Property', UInt32: 'UInt32Property', UInt64: 'UInt64Property',
  Float: 'FloatProperty', Double: 'DoubleProperty', Bool: 'BoolProperty',
  Name: 'NameProperty', Str: 'StrProperty', Text: 'TextProperty',
  Object: 'ObjectProperty', Class: 'ObjectProperty', SoftObject: 'SoftObjectProperty', SoftClass: 'SoftObjectProperty',
  Enum: 'EnumProperty', Byte: 'ByteProperty', Struct: 'StructProperty',
  Array: 'ArrayProperty', Set: 'SetProperty', Map: 'MapProperty',
}

const lc = (s: string): string => s.toLowerCase()

export class Editor {
  readonly schema: Schema

  constructor(schema: Schema) {
    this.schema = schema
  }

  fields(owner: string): Field[] | undefined {
    return this.schema.classes[owner] ?? this.schema.structs[owner]
  }

  /** FNames compare case-insensitively, so field lookups do too. */
  field(owner: string, name: string): Field {
    const f = this.fields(owner)?.find((x) => lc(x.name) === lc(name))
    if (!f) throw new Error(`${owner}.${name} is not in the game schema`)
    return f
  }

  enumValues(enumName: string): string[] {
    const values = this.schema.enums[enumName]
    if (!values) throw new Error(`enum ${enumName} is not in the schema`)
    return values.map((v) => v.split('::').pop()!)
  }

  static get(props: Prop[], name: string): Prop | undefined {
    return props.find((p) => lc(p.name) === lc(name))
  }

  private newTag(f: Field): Prop {
    const type = TAG_TYPE[f.type]
    if (!type) throw new Error(`cannot create ${f.type} property ${f.name}`)
    const p: Prop = { name: f.name, type }
    switch (f.type) {
      case 'Struct':
        if (!f.struct) throw new Error(`struct type of ${f.name} unknown; cannot create it`)
        p.struct = f.struct
        p.sguid = ZERO_GUID
        // native structs (DateTime, Vector, Guid…) are stored as values, not as a field list
        p.value = blankStruct(f.struct)
        break
      case 'Enum':
        p.enum = f.enum
        p.value = `${f.enum}::${this.enumValues(f.enum!)[0]}`
        break
      case 'Byte':
        p.enum = f.enum ?? 'None'
        p.value = f.enum ? `${f.enum}::${this.enumValues(f.enum)[0]}` : 0
        break
      case 'Array':
      case 'Set': {
        const inner = f.inner!
        p.inner = TAG_TYPE[inner.type]
        p.value = []
        if (inner.type === 'Struct') {
          if (f.type === 'Set') throw new Error('creating sets of structs is not supported')
          p.itag = { name: f.name, type: 'StructProperty', struct: inner.struct!, sguid: ZERO_GUID }
        }
        break
      }
      case 'Map':
        p.ktype = TAG_TYPE[f.key!.type]
        p.vtype = TAG_TYPE[f.value!.type]
        p.value = []
        break
      case 'Int64':
      case 'UInt64':
        p.value = '0'
        break
      case 'Name':
        p.value = 'None'
        break
      case 'Str':
        p.value = null
        break
      default:
        p.value = 0
    }
    return p
  }

  /** The property, created in schema order if the save omitted it. */
  ensure(props: Prop[], owner: string, name: string): Prop {
    const found = Editor.get(props, name)
    if (found) return found
    const p = this.newTag(this.field(owner, name))
    const order = this.fields(owner)!.map((x) => lc(x.name))
    const pos = order.indexOf(lc(name))
    let at = props.findIndex((q) => order.includes(lc(q.name)) && order.indexOf(lc(q.name)) > pos)
    if (at < 0) at = props.length
    props.splice(at, 0, p)
    return p
  }

  set(props: Prop[], owner: string, name: string, value: Value): Prop {
    const p = this.ensure(props, owner, name)
    const f = this.field(owner, name)
    if (f.type === 'Enum' && f.enum) {
      const short = String(value).split('::').pop()!
      const allowed = this.enumValues(f.enum)
      if (!allowed.includes(short)) throw new Error(`${String(value)} is not in ${f.enum}: ${allowed.join(', ')}`)
      value = `${f.enum}::${short}`
    }
    p.value = value
    return p
  }

  /** Props of a struct-typed field (created if absent) and the struct's type name. */
  struct(props: Prop[], owner: string, name: string): { props: Prop[]; struct: string } {
    const p = this.ensure(props, owner, name)
    return { props: (p.value as { props: Prop[] }).props, struct: p.struct! }
  }

  newStructElem(struct: string, values: Record<string, Value>): { props: Prop[] } {
    const props: Prop[] = []
    for (const [k, v] of Object.entries(values)) this.set(props, struct, k, v)
    return { props }
  }

  /** Schema mismatches: unknown names, wrong tag types, bad enum values. */
  validate(props: Prop[], owner: string, path = ''): string[] {
    const issues: string[] = []
    const fields = new Map((this.fields(owner) ?? []).map((f) => [lc(f.name), f]))
    if (!fields.size) return issues
    for (const p of props) {
      const f = fields.get(lc(p.name))
      const here = `${path}${p.name}`
      if (!f) {
        issues.push(`${here}: not in ${owner} (Blueprint-only field?)`)
        continue
      }
      if (TAG_TYPE[f.type] !== p.type) {
        issues.push(`${here}: tag ${p.type} but the game declares ${f.type}`)
        continue
      }
      const v = p.value
      if (f.type === 'Struct' && v && typeof v === 'object' && 'props' in v) {
        issues.push(...this.validate(v.props, p.struct!, `${here}.`))
      }
      if (f.type === 'Array' && Array.isArray(v) && f.inner?.type === 'Struct') {
        v.forEach((e, i) => {
          if (e && typeof e === 'object' && 'props' in e) {
            issues.push(...this.validate(e.props, f.inner!.struct!, `${here}[${i}].`))
          }
        })
      }
      if (f.type === 'Enum' && f.enum && typeof v === 'string' && !this.enumValues(f.enum).includes(v.split('::').pop()!)) {
        issues.push(`${here}: ${v} is not a value of ${f.enum}`)
      }
    }
    return issues
  }
}
