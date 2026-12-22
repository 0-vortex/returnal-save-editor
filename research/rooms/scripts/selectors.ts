// Reads every room selector (<Room>_Selector.uasset, a Blueprint whose defaults list the room's sublevels)
// into one TSV: per selector and sublevel entry its type, biome mask, flags and weight. Reads files only.
//
//   tsx selectors.ts READER.ts SELECTORS_DIR OUT.tsv
//
// READER is the asset session's package reader (uasset.ts, `readPackage`). SELECTORS_DIR holds the unpacked
// selector .uasset/.uexp pairs under any folder layout. The selector's DefaultLevelName is the room's level.

import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

interface Prop {
  name: string
  value?: unknown
}
interface ExportData {
  name: string
  className: string
  isCDO?: boolean
  properties?: Prop[]
}

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (/_Selector\.uasset$/i.test(name)) yield p
  }
}

const list = (v: unknown): string => (Array.isArray(v) ? v.map(String).join(' ') : '')

async function main(): Promise<void> {
  const [reader, dir, out] = process.argv.slice(2)
  if (!reader || !dir || !out) throw new Error('usage: tsx selectors.ts READER.ts SELECTORS_DIR OUT.tsv')
  const { readPackage } = (await import(pathToFileURL(resolve(reader)).href)) as {
    readPackage: (file: string, bytecode: boolean) => { exports: ExportData[] }
  }
  const head = ['selector', 'room_level', 'selection_chance', 'sublevel', 'type', 'allowed_in_biomes', 'required_flags', 'forbidden_flags', 'required_instance_flags', 'forbidden_instance_flags', 'weight']
  const rows: string[] = [head.join('\t')]
  let selectors = 0
  const odd: string[] = []
  for (const file of walk(dir)) {
    const { exports } = readPackage(file, false)
    const cdo = exports.find((e) => e.isCDO || e.name.startsWith('Default__'))
    const props = cdo?.properties ?? []
    const room = String(props.find((p) => p.name === 'DefaultLevelName')?.value ?? '')
    // DressingSelectionChance (percent): set on some selectors only; empty when the selector leaves it at its default
    const chance = props.find((p) => p.name === 'DressingSelectionChance')?.value
    const other = props.filter((p) => !['DefaultLevelName', 'SublevelDressings', 'DressingSelectionChance'].includes(p.name)).map((p) => p.name)
    if (other.length) odd.push(`${file.slice(file.lastIndexOf('/') + 1)}: other defaults ${other.join(', ')}`)
    const entries = props.find((p) => p.name === 'SublevelDressings')?.value as { props: Prop[] }[] | { items?: { props: Prop[] }[] } | undefined
    const items = Array.isArray(entries) ? entries : (entries?.items ?? [])
    selectors++
    if (!items.length) odd.push(`${file.slice(file.lastIndexOf('/') + 1)}: no SublevelDressings (props: ${props.map((p) => p.name).join(', ')})`)
    for (const it of items) {
      const f = (n: string): unknown => it.props.find((p) => p.name === n)?.value
      rows.push([
        file.slice(file.lastIndexOf('/') + 1, -'.uasset'.length), room, chance === undefined ? '' : String(chance), String(f('LevelName') ?? ''),
        String(f('DressingType') ?? '').replace(/^EDressingType::/, ''), String(f('AllowedInBiomes') ?? ''),
        list(f('RequiredGameplayFlags')), list(f('ForbiddenGameplayFlags')),
        list(f('RequiredGameInstanceFlags')), list(f('ForbiddenGameInstanceFlags')), String(f('OccurrenceWeight') ?? ''),
      ].join('\t'))
    }
  }
  writeFileSync(out, rows.join('\n') + '\n')
  console.log(`${selectors} selectors, ${rows.length - 1} entries -> ${out}`)
  for (const o of odd.slice(0, 10)) console.log(`  ${o}`)
}

await main()
