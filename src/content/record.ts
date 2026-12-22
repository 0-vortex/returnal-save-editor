// The consolidated test record: every change tried in game, from this site's experiments and from
// the research sessions, plus the history of the maintainer's own save versions (field changes only;
// identity fields and the save files themselves are not published).
import entries from './record.json'
import history from './history.json'

export type RecordResult = 'worked' | 'failed' | 'unclear' | 'untested'

export interface RecordEntry {
  id: string
  area: string
  title: string
  change: string
  date: string | null
  result: RecordResult
  outcome: string
  /** file in the repository, optionally followed by # and a heading */
  source: string
}

export interface HistoryEntry {
  at: string
  label: string
  source: string
  files: string[]
  changes: { path: string; op: string; before: string | null; after: string | null }[]
}

export const RECORD = entries as RecordEntry[]
export const HISTORY = history as HistoryEntry[]

const REPO = 'https://github.com/0-vortex/returnal-save-editor/blob/main/'

// GitHub's heading anchors: lower case, punctuation dropped, spaces to hyphens.
const anchor = (heading: string) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')

export function sourceUrl(source: string): string {
  const [file, heading] = source.split('#')
  return `${/^https?:/.test(file!) ? '' : REPO}${file}${heading ? `#${anchor(heading)}` : ''}`
}
