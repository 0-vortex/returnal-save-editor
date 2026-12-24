// Returnal Tower of Sisyphus layouts: the list. Every Tower layout, with filters in the page address and the runners'
// room ratings and exclusions in this browser; each layout's map opens in its own tab (tower-map.html).
// A phase's climbs share one skeleton of slots: some always hold the same room, the others draw from a pool. The climb
// steps panel shows each slot's rooms, like the story list's route steps, and the table keeps only columns that vary.
// Data: data/tower/list.js (research/rooms/scripts/build-viewer.py --tower).
'use strict'

const TOWER = SRV.tower
if (!TOWER || !TOWER.rooms) throw new Error('the Tower data is from another version of the page')
const ROOMS = TOWER.rooms
const ROOM_ID = new Map(ROOMS.map((r, i) => [r.n, i]))
const KI = Object.fromEntries(TOWER.k.map((k, i) => [k, i]))
const CI = Object.fromEntries(TOWER.counts.map((k, i) => [k, i]))
const COUNT_LABEL = Object.fromEntries(INDEX.counts.map((c) => [c.key, c.label]))
const PHASES = TOWER.phases
const ALWAYS = new Set(['Bottom', 'StartMid', 'Boss', 'SpecialLevelBlocker', ''])
const GAP = '-' // a slot this climb leaves off: phase 3's RoomAB starter forks there
// The folders are two flag digits, not yet matched to the game's flags. 01 and 11 hold one short climb per template.
const FOLDERS = [
  { key: '', label: '00 + 10', title: 'Folders 00 and 10: every full-length climb' },
  { key: '10', label: '10', title: 'Folder 10: the climbs without the SuperWeapon_00 room' },
  { key: '00', label: '00', title: 'Folder 00: every climb has the SuperWeapon_00 room. Test profiles that had never entered the Tower loaded this folder.' },
  { key: 'short', label: '01 + 11', title: 'Folders 01 and 11: one short climb per template, 3 each (11 rooms in phase 1, 5 in phase 2). Probably the trailer flag; not shown unless picked.' },
]
const TEMPLATE_SETS = [
  { key: 'midpoint', id: '#tmid', label: 'Midpoint', p3only: false },
  { key: 'variety', id: '#tvar', label: 'Variety', p3only: true },
  { key: 'starter', id: '#tsta', label: 'Starter', p3only: true },
]
const isShort = (st) => st[1] === '1'
const folderOk = (l, fo) => (fo === '' ? !l.short : fo === 'short' ? l.short : l.st === fo)

const ROWS = TOWER.layouts
ROWS.forEach((l, i) => {
  const ch = TOWER.chunks[l.ch]
  l.lx = l.i // the layout's index in its file
  l.i = i // its row
  l.chunk = ch.key
  l.st = ch.st
  l.short = isShort(ch.st)
  l.v = ch.v
  l.t = ch.t
  l.tm = Object.fromEntries(ch.t.split(' + ').map((x) => [x.slice(0, x.indexOf(' ')), x.slice(x.indexOf(' ') + 1)]))
  l.names = l.rt.map((id) => ROOMS[id].n)
  l.types = l.rt.map((id) => ROOMS[id].t)
  l.hay = [String(l.s), PHASE_LABEL[l.p], `folder ${l.st}`, l.v, l.t, ...l.names, ...l.names.map(nick), ...l.sd.map((id) => ROOMS[id].n)].join(' ').toLowerCase()
})
// Each phase's climbs line up slot by slot. A climb one room short (phase 3's RoomAB starter, whose fork leaves the
// next slot off the climb) gets a gap where its room types fit the others' best; on a tie, the later gap.
;(function alignSlots() {
  const groups = new Map()
  for (const l of ROWS) {
    const g = `${l.p}/${l.short ? 'short' : 'full'}`
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g).push(l)
  }
  for (const rows of groups.values()) {
    const lengths = new Map()
    for (const l of rows) lengths.set(l.rt.length, (lengths.get(l.rt.length) || 0) + 1)
    const L = [...lengths].sort((a, b) => b[1] - a[1])[0][0]
    const slotTypes = Array.from({ length: L }, () => new Set())
    for (const l of rows) if (l.rt.length === L) l.types.forEach((t, k) => slotTypes[k].add(t))
    const cache = new Map()
    for (const l of rows) {
      if (l.rt.length !== L - 1) { l.slots = l.rt.slice(); continue }
      const key = l.types.join(',')
      if (!cache.has(key)) {
        let best = -1, at = 1
        for (let gap = 1; gap < L - 1; gap++) {
          let fit = 0
          for (let k = 0; k < L; k++) if (k !== gap && slotTypes[k].has(l.types[k < gap ? k : k - 1])) fit++
          if (fit >= best) { best = fit; at = gap }
        }
        cache.set(key, at)
      }
      const at = cache.get(key)
      l.slots = [...l.rt.slice(0, at), null, ...l.rt.slice(at)]
    }
  }
})()
const slotName = (l, i) => (l.slots[i] === null ? GAP : l.slots[i] === undefined ? undefined : ROOMS[l.slots[i]].n)

let R = loadRatings()
const DEFAULT_SORT = { key: 'rating', dir: 1 }
const state = { phases: new Set(), folder: '', tm: {}, marks: '', q: '', filters: [], steps: new Map(), sort: { ...DEFAULT_SORT }, limit: 300 }
let tokens = []
const oneP3 = () => state.phases.size === 1 && state.phases.has('p3')

const num = (key) => (l) => l.k[KI[key]]
const cnt = (key) => (l) => l.cr[CI[key]]
const markOf = (l) => R.marks[layoutKey(l.chunk, l.lx)] || ''
const COLS = [
  { key: 's', label: 'Seed', always: true, get: (l) => l.s, show: (l) => String(l.s), cls: 'seed', noFilter: true },
  { key: 'mark', label: 'Mark', always: true, text: true, noFilter: true, title: 'your mark: click to cycle pick, reject, none', get: (l) => markOf(l) },
  { key: 'phase', label: 'Phase', text: true, get: (l) => PHASE_LABEL[l.p] },
  { key: 'folder', label: 'Folder', text: true, title: 'the game\'s folder: two flag digits, not matched to the game\'s flags yet', get: (l) => l.st },
  { key: 't', label: 'Template', always: true, text: true, title: 'the variant\'s templates: midpoint, and in phase 3 the variety and the starter too', get: (l) => l.t },
  { key: 'rating', label: 'Rating', always: true, title: 'your rating of the climb: its slow rooms minus its fast ones, lower is better; ties: fewest enemy spawn points first', get: (l) => l.score, show: (l) => (l.score === 0 && !l.rated ? '–' : `${l.score > 0 ? '+' : ''}${l.score}`) },
  { key: 'enemies', label: 'Enemy spawns', title: 'enemy spawn points in the climb\'s rooms: the places enemies can appear, not how many do (waves are rolled in play)', get: cnt('enemies_min') },
  { key: 'climb', label: 'Metres up', title: 'height of the boss room over the start room. It only varies in phase 1, where the rooms chain door to door; in phases 2 and 3 every room hangs off the hub', get: num('climb') },
  { key: 'healing', label: 'Silphium', pic: 'healing' },
  { key: 'maxhealth', label: 'Resin', pic: 'maxhealth' },
  { key: 'obolites', label: 'Obolites', pic: 'obolites' },
  { key: 'calibrators', label: 'Calibr.', pic: 'calibrators' },
  { key: 'consumables', label: 'Consum.', pic: 'consumables' },
  { key: 'chests', label: 'Chests', pic: 'chests' },
  { key: 'elites', label: 'Elites', pic: 'elites' },
  { key: 'malignant', label: 'Malignant', pic: 'malignant' },
  { key: 'parasites', label: 'Parasites', pic: 'parasites' },
  { key: 'artifacts', label: 'Artifacts', pic: 'artifacts' },
  { key: 'weapons', label: 'Weapons', pic: 'weapons' },
]
for (const c of COLS) {
  if (!c.get) c.get = cnt(c.key)
  if (!c.show) c.show = c.text ? c.get : (l) => fmt(c.get(l))
  c.title ||= `${COUNT_LABEL[c.key] || c.label} on the climb`
}
const COL = Object.fromEntries(COLS.map((c) => [c.key, c]))
const MOST_FIRST = new Set(['healing', 'maxhealth', 'obolites', 'calibrators', 'consumables', 'chests', 'parasites', 'artifacts', 'weapons'])
const OPS = { ge: ['≥', (v, x) => v >= x], le: ['≤', (v, x) => v <= x], eq: ['=', (v, x) => v === x] }
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const picHtml = (key) => `<svg class="pic" viewBox="-7 -7 14 14" width="14" height="14" aria-hidden="true"><use href="#g-${key}" x="-6" y="-6" width="12" height="12"/></svg>`

// ---- ratings applied to the rows
function rate() {
  for (const l of ROWS) {
    l.score = scoreOf(R, l.names, l.types)
    l.rated = l.names.some((n, k) => roomRating(R, n, l.types[k]))
  }
}

// ---- filtering and sorting
/** skip: a filter to leave out ('phase', 'folder', a template set's key); skipStep: a slot's pick to leave out (-2: all). */
function matches(l, { skip = '', skipStep = -1, keepExcluded = false, skipP3only = false } = {}) {
  if (!keepExcluded && l.score === null) return false // an excluded room on the climb
  if (skip !== 'phase' && state.phases.size && !state.phases.has(l.p)) return false
  if (skip !== 'folder' && !folderOk(l, state.folder)) return false
  for (const ts of TEMPLATE_SETS) if (skip !== ts.key && !(skipP3only && ts.p3only) && state.tm[ts.key] && l.tm[ts.key] !== state.tm[ts.key]) return false
  const mk = markOf(l)
  if (state.marks === 'picks' && mk !== 'pick') return false
  if (state.marks === 'norejects' && mk === 'reject') return false
  if (skipStep !== -2) for (const [i, n] of state.steps) if (i !== skipStep && slotName(l, i) !== n) return false
  for (const f of state.filters) {
    const v = COL[f.key] && COL[f.key].get(l)
    if (v === null || v === undefined || !OPS[f.op][1](v, f.v)) return false
  }
  if (tokens.length && !tokens.every((tk) => l.hay.includes(tk))) return false
  return true
}
function sortRows(rows) {
  const col = COL[state.sort.key] || COL[DEFAULT_SORT.key]
  const dir = state.sort.dir
  const en = CI.enemies_min
  return rows.sort((a, b) => {
    const x = col.get(a), y = col.get(b)
    const xn = x === null || x === undefined || x === '', yn = y === null || y === undefined || y === ''
    if (xn !== yn) return xn ? 1 : -1
    if (!xn) { const d = col.text ? String(x).localeCompare(String(y)) : x - y; if (d) return d * dir }
    return a.cr[en] - b.cr[en] || a.s - b.s
  })
}
// the layouts the phase and folder pick: a column is shown only if it varies among them
const scopeKey = () => `${[...state.phases].sort().join(',')}|${state.folder}`
const inScope = (l) => (!state.phases.size || state.phases.has(l.p)) && folderOk(l, state.folder)
let scopeCache = { key: null }
function scope() {
  const key = scopeKey()
  if (scopeCache.key === key) return scopeCache
  const rows = ROWS.filter(inScope)
  const cols = rows.length ? COLS.filter((c) => c.always || rows.some((l) => c.get(l) !== c.get(rows[0]))) : COLS.filter((c) => c.always)
  scopeCache = { key, rows, cols }
  return scopeCache
}

// ---- the address: every filter is in it (ratings stay in this browser)
function toParams() {
  const p = new URLSearchParams()
  if (state.phases.size) p.set('ph', [...state.phases].join(','))
  if (state.folder) p.set('fo', state.folder)
  for (const ts of TEMPLATE_SETS) if (state.tm[ts.key]) p.set(ts.key.slice(0, 3), state.tm[ts.key])
  if (state.marks) p.set('mk', state.marks)
  if (state.q) p.set('q', state.q)
  if (state.steps.size) p.set('steps', [...state.steps].sort((a, b) => a[0] - b[0]).map(([i, n]) => `${i + 1}:${n}`).join(','))
  if (state.filters.length) p.set('f', state.filters.map((f) => `${f.key}:${f.op}:${f.v}`).join(','))
  if (state.sort.key !== DEFAULT_SORT.key || state.sort.dir !== DEFAULT_SORT.dir) p.set('sort', `${state.sort.dir < 0 ? '-' : ''}${state.sort.key}`)
  return p
}
function fromParams(p) {
  const keys = new Set(PHASES.map((x) => x.key))
  state.phases = new Set((p.get('ph') || '').split(',').filter((x) => keys.has(x)))
  const fo = p.get('fo') || ''
  state.folder = ['01', '11'].includes(fo) ? 'short' : FOLDERS.some((f) => f.key === fo) ? fo : ''
  state.tm = {}
  for (const ts of TEMPLATE_SETS) {
    const v = p.get(ts.key.slice(0, 3))
    if (v && ROWS.some((l) => l.tm[ts.key] === v) && (!ts.p3only || oneP3())) state.tm[ts.key] = v
  }
  state.marks = ['picks', 'norejects'].includes(p.get('mk')) ? p.get('mk') : ''
  state.q = p.get('q') || ''
  state.steps = new Map(state.phases.size === 1 ? (p.get('steps') || '').split(',').map((x) => [Number(x.slice(0, x.indexOf(':'))) - 1, x.slice(x.indexOf(':') + 1)]).filter(([i, n]) => i >= 0 && n) : [])
  state.filters = (p.get('f') || '').split(',').map((x) => { const at = x.lastIndexOf(':'), at2 = x.lastIndexOf(':', at - 1); return [x.slice(0, at2), x.slice(at2 + 1, at), x.slice(at + 1)] })
    .filter(([k, op, v]) => COL[k] && OPS[op] && v !== '' && Number.isFinite(Number(v))).map(([key, op, v]) => ({ key, op, v: Number(v) }))
  const sk = (p.get('sort') || '').replace(/^-/, '')
  state.sort = COL[sk] ? { key: sk, dir: (p.get('sort') || '').startsWith('-') ? -1 : 1 } : { ...DEFAULT_SORT }
}
function saveParams() {
  const p = toParams().toString()
  history.replaceState(null, '', p ? `#${p}` : location.pathname + location.search)
  localStorage.setItem('srv-tower-list', p)
}
/** A new phase or folder: slot picks belong to one phase's skeleton, and the variety and starter to phase 3. */
function newScope() {
  state.steps.clear()
  for (const ts of TEMPLATE_SETS) if (ts.p3only && !oneP3()) delete state.tm[ts.key]
  state.limit = 300
}

// ---- rendering
function render() {
  tokens = state.q.toLowerCase().split(/\s+/).filter(Boolean)
  const rows = sortRows(ROWS.filter((l) => matches(l)))
  renderPhases()
  renderFolders()
  renderTemplates()
  renderToggles()
  renderChips()
  renderTypes()
  renderSteps()
  renderTable(rows)
  const sc = scope()
  const hidden = sc.rows.filter((l) => l.score === null).length
  $('#count').textContent = `${rows.length.toLocaleString('en-GB')} of ${sc.rows.length.toLocaleString('en-GB')} layouts` +
    (hidden ? ` · ${hidden.toLocaleString('en-GB')} hidden by your exclusions` : '') + ' · click a row to open its map in a new tab'
  saveParams()
}
function renderPhases() {
  // what each button would give: picking another phase drops the slot picks, and the variety and starter unless it's phase 3 alone
  const n = Object.fromEntries(PHASES.map((x) => [x.key, 0]))
  for (const l of ROWS) if (matches(l, { skip: 'phase', skipStep: -2, skipP3only: l.p !== 'p3' })) n[l.p]++
  let total = 0
  for (const l of ROWS) if (matches(l, { skip: 'phase', skipStep: -2, skipP3only: true })) total++
  const all = h('button', { class: state.phases.size ? '' : 'on', onclick: () => { state.phases.clear(); newScope(); render() } }, 'All ', h('span', { class: 'n' }, total))
  $('#biomes').replaceChildren(all, ...PHASES.map((x) => h('button', {
    class: state.phases.has(x.key) ? 'on' : '', title: `${x.name}. Click for this one alone; Shift- or Cmd-click to add or remove it.`,
    onclick: (e) => {
      if (e.shiftKey || e.metaKey || e.ctrlKey) state.phases.has(x.key) ? state.phases.delete(x.key) : state.phases.add(x.key)
      else state.phases = state.phases.size === 1 && state.phases.has(x.key) ? new Set() : new Set([x.key])
      newScope()
      render()
    },
  }, x.name, ' ', h('span', { class: 'n' }, n[x.key]))))
}
function renderFolders() {
  const n = Object.fromEntries(FOLDERS.map((f) => [f.key, 0]))
  for (const l of ROWS) if (matches(l, { skip: 'folder', skipStep: -2 })) for (const f of FOLDERS) if (folderOk(l, f.key)) n[f.key]++
  $('#folders').replaceChildren(h('span', { class: 'lab', title: 'The game\'s own folders, split by two flag digits not matched to the game\'s flags yet' }, 'Folder'),
    ...FOLDERS.filter((f) => n[f.key] || state.folder === f.key).map((f) => h('button', { class: state.folder === f.key ? 'on' : '', title: f.title, onclick: () => { state.folder = f.key; newScope(); render() } },
      f.label, ' ', h('span', { class: 'n' }, n[f.key].toLocaleString('en-GB')))))
}
function renderTemplates() {
  for (const ts of TEMPLATE_SETS) {
    const box = $(ts.id)
    box.hidden = ts.p3only && !oneP3()
    if (box.hidden) continue
    const n = new Map()
    for (const l of ROWS) if (l.tm[ts.key] && matches(l, { skip: ts.key })) n.set(l.tm[ts.key], (n.get(l.tm[ts.key]) || 0) + 1)
    const opts = [...new Set(ROWS.filter((l) => l.tm[ts.key] && (!state.phases.size || state.phases.has(l.p))).map((l) => l.tm[ts.key]))]
    const set = (v) => () => { if (v) state.tm[ts.key] = v; else delete state.tm[ts.key]; state.limit = 300; render() }
    box.replaceChildren(h('span', { class: 'lab' }, ts.label),
      h('button', { class: state.tm[ts.key] ? '' : 'on', onclick: set('') }, 'any'),
      ...opts.map((v) => h('button', { class: state.tm[ts.key] === v ? 'on' : '', title: `${ts.label} template ${v}`, onclick: set(state.tm[ts.key] === v ? '' : v) },
        v.replace(' Dominant', ''), ' ', h('span', { class: 'n' }, (n.get(v) || 0).toLocaleString('en-GB')))))
  }
}
function renderToggles() {
  for (const b of document.querySelectorAll('#marks button')) b.classList.toggle('on', b.dataset.v === state.marks)
  if ($('#q').value !== state.q) $('#q').value = state.q
}
function renderChips() {
  const chips = state.filters.map((f, k) => h('button', { class: 'chip', title: 'Remove this filter', onclick: () => { state.filters.splice(k, 1); render() } },
    COL[f.key].pic ? pic(COL[f.key].pic, 13) : null, `${COL[f.key].label} ${OPS[f.op][0]} `, h('b', {}, fmt(f.v)), ' ×'))
  for (const [i, n] of [...state.steps].sort((a, b) => a[0] - b[0])) {
    chips.push(h('button', { class: 'chip step', title: `Remove: ${n === GAP ? 'no room (the fork)' : n}`, onclick: () => { state.steps.delete(i); render() } }, `Step ${i + 1}: `, h('b', {}, n === GAP ? 'no room' : shortTT(n)), ' ×'))
  }
  const ex = [...Object.entries(R.types).filter(([, v]) => v === 'x').map(([t]) => `type ${t}`), ...Object.entries(R.rooms).filter(([, v]) => v === 'x').map(([n]) => shortTT(n))]
  if (ex.length) chips.push(h('span', { class: 'chip static', title: 'Layouts with one of these on the climb are hidden. Change it on the room\'s card or its type.' }, 'Excluded: ', h('b', {}, ex.join(', '))))
  const any = state.filters.length || state.q || state.marks || state.steps.size || Object.keys(state.tm).length
  if (any) chips.push(h('button', { class: 'ghost', onclick: () => { state.filters = []; state.q = ''; state.marks = ''; state.steps.clear(); state.tm = {}; render() } }, 'Clear filters'))
  $('#chips').replaceChildren(...chips)
}

function ratingButtons(current, onpick, what) {
  return h('span', { class: 'rates', role: 'group', 'aria-label': `Rating of ${what}` },
    RATINGS.map(([v, label]) => h('button', { class: `rate r-${v || 'none'}${current === v ? ' on' : ''}`, title: `${what}: ${label}`, onclick: (e) => { e.stopPropagation(); onpick(v) } },
      { '': '–', fast: 'fast', slow: 'slow', x: '✕' }[v])))
}
function setRoom(name, v) { if (v) R.rooms[name] = v; else delete R.rooms[name]; saveRatings(R); rate(); render() }
function setType(t, v) { if (v) R.types[t] = v; else delete R.types[t]; saveRatings(R); rate(); render() }
function renderTypes() {
  const rows = scope().rows
  const has = new Map(), rooms = new Map()
  for (const l of rows) {
    for (const t of new Set(l.types)) has.set(t, (has.get(t) || 0) + 1)
    l.types.forEach((t, k) => { if (!rooms.has(t)) rooms.set(t, new Set()); rooms.get(t).add(l.names[k]) })
  }
  const types = [...has].filter(([t]) => !ALWAYS.has(t)).sort((a, b) => b[1] - a[1]).map(([t]) => t)
  $('#types').replaceChildren(h('span', { class: 'lab', title: 'Rate or exclude every room of a type at once. The share is how many of these climbs have one.' }, 'Room types'),
    ...types.map((t) => {
      const n = has.get(t)
      return h('span', { class: 'typeopt', title: `${t}: ${rooms.get(t).size} rooms, on ${n.toLocaleString('en-GB')} of ${rows.length.toLocaleString('en-GB')} climbs. ✕ hides those layouts.` },
        h('span', { class: 'nm' }, `${t} `, h('span', { class: 'n' }, `${Math.round((100 * n) / Math.max(1, rows.length))}%`)), ratingButtons(R.types[t] || '', (v) => setType(t, v), `every ${t} room`))
    }))
}

// ---- the climb steps: for each slot of one phase's climbs, the rooms it can hold, with how many layouts
const svgCache = new Map()
function roomSvg(id) {
  if (!svgCache.has(id)) {
    if (id < 0) svgCache.set(id, '<svg width="104" height="64" viewBox="0 0 104 64" aria-hidden="true"><path d="M22 32 H46 L70 16 M46 32 L70 48" fill="none" stroke="#7f9c99" stroke-width="2" stroke-dasharray="5 4"/></svg>')
    else { const r = ROOMS[id]; svgCache.set(id, cardSvg(r.sh ? bandsOf(r.sh, false) : [], kindOf(r.t, r.n, r.lk), [], 104, 64)) }
  }
  return svgCache.get(id)
}
const prefs = () => JSON.parse(localStorage.getItem('srv-prefs') || '{}')
const cardsOn = () => prefs().cards ?? true
const setCards = (on) => localStorage.setItem('srv-prefs', JSON.stringify({ ...prefs(), cards: on }))
function renderSteps() {
  const box = $('#steps')
  if (state.phases.size !== 1) {
    box.replaceChildren(h('div', { class: 'hint' }, 'Pick one phase to see its climb step by step: the rooms each slot can hold, with how many layouts take each, and their ratings.'))
    return
  }
  // the slots' rooms come from every layout these filters keep, excluded ones too, so an excluded room can be let back in
  const pool = ROWS.filter((l) => matches(l, { skipStep: -2, keepExcluded: true }))
  const slots = Math.max(0, ...pool.map((l) => l.slots.length))
  const cards = cardsOn()
  const cols = [], rows = [], shared = []
  for (let i = 0; i < slots; i++) {
    const opts = new Map() // room name -> [layouts left, layouts hidden by exclusions]
    for (const l of pool) {
      const n = slotName(l, i)
      if (n === undefined || !matches(l, { skipStep: i, keepExcluded: true })) continue
      const o = opts.get(n) || [0, 0]
      o[l.score === null ? 1 : 0]++
      opts.set(n, o)
    }
    const picked = state.steps.get(i)
    if (picked !== undefined && !opts.has(picked)) opts.set(picked, [0, 0])
    if (!opts.size) continue
    const same = opts.size === 1 && picked === undefined
    const sorted = [...opts].sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1] || a[0].localeCompare(b[0]))
    const pick = (n) => () => { picked === n ? state.steps.delete(i) : state.steps.set(i, n); state.limit = 300; render() }
    const label = (n) => (n === GAP ? 'no room' : shortTT(n))
    const title = (n) => (n === GAP ? 'No room on the climb here: the RoomAB starter forks, and the next slot\'s room is on one of its two branches' : `${named(n)} · ${ROOMS[ROOM_ID.get(n)].t}`)
    const countText = ([left, hid]) => `${left.toLocaleString('en-GB')} layout${left === 1 ? '' : 's'}${hid ? ` · ${hid.toLocaleString('en-GB')} hidden` : ''}`
    if (!cards) {
      cols.push(h('div', { class: `stepcol${same ? ' shared' : ''}` }, h('div', { class: 'stephead' }, `${i + 1}`),
        sorted.map(([n, c]) => h('button', { class: `opt${picked === n ? ' on' : ''}`, title: `${title(n)} · ${countText(c)}`, onclick: pick(n) },
          h('span', { class: 'nm' }, label(n)), h('span', { class: 'n' }, c[0])))))
    } else if (same) {
      shared.push(h('span', { class: 'sharedstep', title: title(sorted[0][0]) }, h('b', {}, `${i + 1}`), ' ', label(sorted[0][0])))
    } else {
      if (shared.length) rows.push(h('div', { class: 'sharedrow' }, shared.splice(0)))
      rows.push(h('div', { class: 'steprow' }, h('div', { class: 'stephead' }, `${i + 1}`), h('div', { class: 'stepcards' }, sorted.map(([n, c]) => {
        const id = n === GAP ? -1 : ROOM_ID.get(n)
        const r = id >= 0 ? ROOMS[id] : null
        const own = r ? R.rooms[r.n] || '' : '', eff = r ? roomRating(R, r.n, r.t) : ''
        const btn = h('button', { class: 'pickbtn', title: title(n), onclick: pick(n) }, h('span', { class: 'pic' }), h('span', { class: 'nm' }, label(n)), h('span', { class: 'n' }, countText(c)))
        btn.querySelector('.pic').innerHTML = roomSvg(id)
        return h('div', { class: `towercard${picked === n ? ' on' : ''}${eff ? ` r-${eff}` : ''}` }, btn,
          r ? ratingButtons(own, (v) => setRoom(r.n, v), shortTT(r.n)) : null,
          r && !own && R.types[r.t] ? h('span', { class: 'inherit' }, `type ${r.t}: ${{ fast: 'fast', slow: 'slow', x: 'excluded' }[R.types[r.t]]}`) : null)
      }))))
    }
  }
  if (shared.length) rows.push(h('div', { class: 'sharedrow' }, shared.splice(0)))
  const toggle = h('button', { class: `ghost${cards ? ' on' : ''}`, title: 'The climb steps as room cards (with ratings) or as names', onclick: () => { setCards(!cards); render() } }, cards ? 'Cards' : 'Names')
  const phase = PHASES.find((x) => state.phases.has(x.key)).name.toLowerCase()
  box.replaceChildren(h('div', { class: 'hint' }, toggle, ' ', `Climb of ${phase}, step by step: pick the room a slot holds to keep the layouts that have it there, and rate rooms on their cards (fast, slow, or ✕ to hide every layout that climbs through one). Grey steps are the same in every layout left.`),
    cards ? h('div', { class: 'steprows' }, rows) : h('div', { class: 'stepgrid' }, cols))
}

function renderTable(rows) {
  const cols = scope().cols
  const fcol = cols.filter((c) => !c.text && !c.noFilter)
  if ($('#fcol').dataset.key !== scopeKey()) {
    const keep = $('#fcol').value
    $('#fcol').replaceChildren(...fcol.map((c) => h('option', { value: c.key }, c.label)))
    $('#fcol').value = fcol.some((c) => c.key === keep) ? keep : (fcol[0] || {}).key || ''
    $('#fcol').dataset.key = scopeKey()
  }
  $('#table thead').innerHTML = `<tr>${cols.map((c) => `<th class="${[c.text ? 'text' : '', state.sort.key === c.key ? 'sorted' : '', c.pic ? 'pic' : ''].join(' ')}" data-k="${esc(c.key)}" title="${esc(c.title)}">${c.pic ? picHtml(c.pic) : ''}<span>${esc(c.label)}</span>${state.sort.key === c.key ? (state.sort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>`
  const out = []
  for (const l of rows.slice(0, state.limit)) {
    out.push(`<tr data-i="${l.i}">${cols.map((c) => {
      const v = c.get(l)
      const cls = [c.text ? 'text' : '', c.cls || '', !c.text && v === 0 ? 'zero' : '', c.key === 'mark' ? `mark m-${v || 'none'}` : ''].join(' ')
      let body = esc(c.show(l))
      if (c.key === 's') body = `<a href="${towerMapUrl(l.chunk, l.lx)}" target="_blank" rel="noopener">${l.s}</a>`
      if (c.key === 'mark') body = `<button class="markbtn" title="Cycle: pick, reject, none">${v === 'pick' ? '★ pick' : v === 'reject' ? '✕ reject' : '·'}</button>`
      return `<td class="${cls}">${body}</td>`
    }).join('')}</tr>`)
  }
  if (!rows.length) out.push(`<tr><td class="text empty" colspan="${cols.length}">No layout matches these filters${Object.values(R.rooms).includes('x') || Object.values(R.types).includes('x') ? ' and your exclusions' : ''}.</td></tr>`)
  if (rows.length > state.limit) out.push(`<tr><td class="text more" colspan="${cols.length}"><button id="more">Show ${Math.min(300, rows.length - state.limit)} more of ${(rows.length - state.limit).toLocaleString('en-GB')}</button></td></tr>`)
  $('#table tbody').innerHTML = out.join('')
  const more = $('#more')
  if (more) more.addEventListener('click', (e) => { e.stopPropagation(); state.limit += 300; render() })
}

// ---- start
function addFilter() {
  const key = $('#fcol').value, op = $('#fop').value, v = Number($('#fval').value)
  if (!COL[key] || $('#fval').value.trim() === '' || !Number.isFinite(v)) return $('#fval').focus()
  state.filters = state.filters.filter((f) => !(f.key === key && f.op === op)).concat({ key, op, v })
  $('#fval').value = ''
  state.limit = 300
  render()
}
function cycleMark(l) {
  const k = layoutKey(l.chunk, l.lx)
  const next = { '': 'pick', pick: 'reject', reject: '' }[R.marks[k] || '']
  if (next) R.marks[k] = next; else delete R.marks[k]
  saveRatings(R)
  render()
}
function openRow(e) {
  if (e.target.closest('a') || e.target.closest('#more')) return
  const tr = e.target.closest('tr[data-i]')
  if (!tr || String(window.getSelection())) return
  const l = ROWS[Number(tr.dataset.i)]
  if (e.target.closest('.markbtn')) return cycleMark(l)
  window.open(towerMapUrl(l.chunk, l.lx), '_blank', 'noopener')
}
function init() {
  injectSymbols()
  const saved = localStorage.getItem('srv-tower-list')
  fromParams(location.hash.length > 1 ? new URLSearchParams(location.hash.slice(1)) : new URLSearchParams(saved || ''))
  if (location.hash.length <= 1 && saved === null) state.phases = new Set(['p1']) // a first visit opens on phase 1's climb
  rate()
  for (const b of document.querySelectorAll('#marks button')) b.addEventListener('click', () => { state.marks = b.dataset.v; render() })
  let timer = 0
  $('#q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value.trim(); state.limit = 300; render() }, 150) })
  $('#fadd').addEventListener('click', addFilter)
  $('#fval').addEventListener('keydown', (e) => { if (e.key === 'Enter') addFilter() })
  $('#copylink').addEventListener('click', (e) => copy(location.href, e.currentTarget))
  $('#copyratings').addEventListener('click', (e) => copy(ratingsText(R), e.currentTarget))
  $('#importratings').addEventListener('click', () => { $('#importtext').value = ''; $('#importer').showModal() })
  $('#importer').addEventListener('close', () => {
    if ($('#importer').returnValue !== 'go') return
    R = mergeRatings(R, parseRatings($('#importtext').value))
    saveRatings(R)
    rate()
    render()
  })
  $('#table thead').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-k]')
    if (!th) return
    const k = th.dataset.k
    state.sort = { key: k, dir: state.sort.key === k ? -state.sort.dir : MOST_FIRST.has(k) ? -1 : 1 }
    render()
  })
  $('#table tbody').addEventListener('click', openRow)
  $('#table tbody').addEventListener('auxclick', (e) => { if (e.button === 1) openRow(e) })
  $('#help').addEventListener('click', towerAbout)
  $('#credits').addEventListener('click', (e) => { e.preventDefault(); towerAbout() })
  window.addEventListener('storage', (e) => { if (e.key === TOWER_KEY) { R = loadRatings(); rate(); render() } })
  window.addEventListener('hashchange', () => { fromParams(new URLSearchParams(location.hash.slice(1))); render() })
  render()
}
init()
