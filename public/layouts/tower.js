// Returnal Tower of Sisyphus layouts: the list. Every Tower layout, with filters in the page address and the runners'
// room ratings and exclusions in this browser; each layout's map opens in its own tab (tower-map.html).
// Data: data/tower/list.js (research/rooms/scripts/build-viewer.py --tower).
'use strict'

const TOWER = SRV.tower
if (!TOWER || !TOWER.rooms) throw new Error('the Tower data is from another version of the page')
const ROOMS = TOWER.rooms
const KI = Object.fromEntries(TOWER.k.map((k, i) => [k, i]))
const CI = Object.fromEntries(TOWER.counts.map((k, i) => [k, i]))
const COUNT_LABEL = Object.fromEntries(INDEX.counts.map((c) => [c.key, c.label]))
const PHASES = TOWER.phases
// the climb's room types worth a column: every type that varies, in order of how often it appears
const ALWAYS = new Set(['Bottom', 'StartMid', 'Boss', 'SpecialLevelBlocker', ''])
const ROWS = TOWER.layouts
const typeTotal = new Map()
ROWS.forEach((l, i) => {
  const ch = TOWER.chunks[l.ch]
  l.lx = l.i // the layout's index in its file
  l.i = i // its row
  l.chunk = ch.key
  l.st = ch.st
  l.v = ch.v
  l.t = ch.t
  l.names = l.rt.map((id) => ROOMS[id].n)
  l.types = l.rt.map((id) => ROOMS[id].t)
  l.tc = {}
  for (const t of l.types) l.tc[t] = (l.tc[t] || 0) + 1
  for (const [t, n] of Object.entries(l.tc)) typeTotal.set(t, (typeTotal.get(t) || 0) + n)
  l.hay = [String(l.s), PHASE_LABEL[l.p], `folder ${l.st}`, l.v, l.t, ...l.names, ...l.names.map(nick), ...l.sd.map((id) => ROOMS[id].n)].join(' ').toLowerCase()
})
const TYPES = [...typeTotal].filter(([t]) => !ALWAYS.has(t)).sort((a, b) => b[1] - a[1]).map(([t]) => t)

let R = loadRatings()
const DEFAULT_SORT = { key: 'rating', dir: 1 }
const state = { phases: new Set(), folder: '', marks: '', q: '', filters: [], sort: { ...DEFAULT_SORT }, limit: 300 }
let tokens = []

const num = (key) => (l) => l.k[KI[key]]
const cnt = (key) => (l) => l.cr[CI[key]]
const markOf = (l) => R.marks[layoutKey(l.chunk, l.lx)] || ''
const COLS = [
  { key: 's', label: 'Seed', get: (l) => l.s, show: (l) => String(l.s), cls: 'seed', noFilter: true },
  { key: 'mark', label: 'Mark', text: true, noFilter: true, title: 'your mark: click to cycle pick, reject, none', get: (l) => markOf(l) },
  { key: 'phase', label: 'Phase', text: true, get: (l) => PHASE_LABEL[l.p] },
  { key: 'folder', label: 'Folder', text: true, title: 'the game\'s folder: two flag digits, not matched to the game\'s flags yet', get: (l) => l.st },
  { key: 't', label: 'Templates', text: true, title: 'the variant\'s template sets (variety, midpoint, starter)', get: (l) => l.t },
  { key: 'rating', label: 'Rating', title: 'your rating of the climb: its slow rooms minus its fast ones (lower is better)', get: (l) => l.score, show: (l) => (l.score === 0 && !l.rated ? '–' : `${l.score > 0 ? '+' : ''}${l.score}`) },
  { key: 'climbRooms', label: 'Rooms', title: 'rooms on the climb, from the start room to the boss', get: (l) => l.rt.length },
  { key: 'climb', label: 'Metres up', title: 'height of the boss room over the start room', get: num('climb') },
  { key: 'routeMetres', label: 'Route m', title: 'straight lines between the climb\'s room centres: a rough guide', get: num('routeMetres') },
  ...TYPES.map((t) => ({ key: `type:${t}`, label: t, title: `${t} rooms on the climb`, get: (l) => l.tc[t] || 0 })),
  { key: 'side', label: 'Side rooms', title: 'the layout\'s rooms off the climb', get: (l) => l.sd.length },
  { key: 'elites', label: 'Elites', pic: 'elites' },
  { key: 'malignant', label: 'Malignant', pic: 'malignant' },
  { key: 'healing', label: 'Silphium', pic: 'healing' },
  { key: 'maxhealth', label: 'Resin', pic: 'maxhealth' },
  { key: 'obolites', label: 'Obolites', pic: 'obolites' },
  { key: 'calibrators', label: 'Calibr.', pic: 'calibrators' },
  { key: 'parasites', label: 'Parasites', pic: 'parasites' },
  { key: 'artifacts', label: 'Artifacts', pic: 'artifacts' },
  { key: 'consumables', label: 'Consum.', pic: 'consumables' },
  { key: 'weapons', label: 'Weapons', pic: 'weapons' },
  { key: 'chests', label: 'Chests', pic: 'chests' },
  { key: 'rooms', label: 'All rooms', title: 'rooms in the whole layout', get: num('rooms') },
]
// pickup columns no Tower layout has anything in are left out
for (let k = COLS.length - 1; k >= 0; k--) {
  const c = COLS[k]
  if (!c.get && CI[c.key] !== undefined && !ROWS.some((l) => l.cr[CI[c.key]])) COLS.splice(k, 1)
}
for (const c of COLS) {
  if (!c.get) c.get = cnt(c.key)
  if (!c.show) c.show = c.text ? c.get : (l) => fmt(c.get(l))
  c.title ||= COUNT_LABEL[c.key] || c.label
}
const COL = Object.fromEntries(COLS.map((c) => [c.key, c]))
const MOST_FIRST = new Set(['healing', 'maxhealth', 'obolites', 'calibrators', 'parasites', 'artifacts', 'consumables', 'weapons', 'chests'])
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
function matches(l, { anyPhase = false, anyFolder = false } = {}) {
  if (l.score === null) return false // an excluded room on the climb
  if (!anyPhase && state.phases.size && !state.phases.has(l.p)) return false
  if (!anyFolder && state.folder && l.st !== state.folder) return false
  const mk = markOf(l)
  if (state.marks === 'picks' && mk !== 'pick') return false
  if (state.marks === 'norejects' && mk === 'reject') return false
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
  return rows.sort((a, b) => {
    const x = col.get(a), y = col.get(b)
    const xn = x === null || x === undefined || x === '', yn = y === null || y === undefined || y === ''
    if (xn !== yn) return xn ? 1 : -1
    if (!xn) { const d = col.text ? String(x).localeCompare(String(y)) : x - y; if (d) return d * dir }
    return a.rt.length - b.rt.length || (a.k[KI.climb] ?? 1e9) - (b.k[KI.climb] ?? 1e9) || a.s - b.s
  })
}

// ---- the address: every filter is in it (ratings stay in this browser)
function toParams() {
  const p = new URLSearchParams()
  if (state.phases.size) p.set('ph', [...state.phases].join(','))
  if (state.folder) p.set('fo', state.folder)
  if (state.marks) p.set('mk', state.marks)
  if (state.q) p.set('q', state.q)
  if (state.filters.length) p.set('f', state.filters.map((f) => `${f.key}:${f.op}:${f.v}`).join(','))
  if (state.sort.key !== DEFAULT_SORT.key || state.sort.dir !== DEFAULT_SORT.dir) p.set('sort', `${state.sort.dir < 0 ? '-' : ''}${state.sort.key}`)
  return p
}
function fromParams(p) {
  const keys = new Set(PHASES.map((x) => x.key))
  state.phases = new Set((p.get('ph') || '').split(',').filter((x) => keys.has(x)))
  state.folder = p.get('fo') || ''
  state.marks = ['picks', 'norejects'].includes(p.get('mk')) ? p.get('mk') : ''
  state.q = p.get('q') || ''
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

// ---- rendering
function render() {
  tokens = state.q.toLowerCase().split(/\s+/).filter(Boolean)
  const rows = sortRows(ROWS.filter((l) => matches(l)))
  renderPhases()
  renderFolders()
  renderToggles()
  renderChips()
  renderRooms()
  renderTable(rows)
  const pool = ROWS.filter((l) => !state.phases.size || state.phases.has(l.p))
  const hidden = pool.filter((l) => l.score === null).length
  $('#count').textContent = `${rows.length.toLocaleString('en-GB')} of ${pool.length.toLocaleString('en-GB')} layouts` +
    (hidden ? ` · ${hidden.toLocaleString('en-GB')} hidden by your exclusions` : '') + ' · click a row to open its map in a new tab'
  saveParams()
}
function renderPhases() {
  const n = Object.fromEntries(PHASES.map((x) => [x.key, 0]))
  for (const l of ROWS) if (matches(l, { anyPhase: true })) n[l.p]++
  const all = h('button', { class: state.phases.size ? '' : 'on', onclick: () => { state.phases.clear(); render() } }, 'All ', h('span', { class: 'n' }, Object.values(n).reduce((a, b) => a + b, 0)))
  $('#biomes').replaceChildren(all, ...PHASES.map((x) => h('button', {
    class: state.phases.has(x.key) ? 'on' : '', title: `${x.name}. Click for this one alone; Shift- or Cmd-click to add or remove it.`,
    onclick: (e) => {
      if (e.shiftKey || e.metaKey || e.ctrlKey) state.phases.has(x.key) ? state.phases.delete(x.key) : state.phases.add(x.key)
      else state.phases = state.phases.size === 1 && state.phases.has(x.key) ? new Set() : new Set([x.key])
      render()
    },
  }, x.name, ' ', h('span', { class: 'n' }, n[x.key]))))
}
function renderFolders() {
  const n = new Map()
  for (const l of ROWS) if (matches(l, { anyFolder: true })) n.set(l.st, (n.get(l.st) || 0) + 1)
  const all = [...new Set(ROWS.map((l) => l.st))].sort()
  $('#folders').replaceChildren(h('span', { class: 'lab', title: 'The game\'s own folders, split by two flag digits not matched to the game\'s flags yet' }, 'Folder'),
    h('button', { class: state.folder ? '' : 'on', onclick: () => { state.folder = ''; render() } }, 'any'),
    ...all.map((f) => h('button', { class: state.folder === f ? 'on' : '', title: `${(n.get(f) || 0).toLocaleString('en-GB')} layouts`, onclick: () => { state.folder = state.folder === f ? '' : f; render() } }, f)))
}
function renderToggles() {
  for (const b of document.querySelectorAll('#marks button')) b.classList.toggle('on', b.dataset.v === state.marks)
  if ($('#q').value !== state.q) $('#q').value = state.q
}
function renderChips() {
  const chips = state.filters.map((f, k) => h('button', { class: 'chip', title: 'Remove this filter', onclick: () => { state.filters.splice(k, 1); render() } },
    COL[f.key].pic ? pic(COL[f.key].pic, 13) : null, `${COL[f.key].label} ${OPS[f.op][0]} `, h('b', {}, fmt(f.v)), ' ×'))
  const ex = [...Object.entries(R.types).filter(([, v]) => v === 'x').map(([t]) => `type ${t}`), ...Object.entries(R.rooms).filter(([, v]) => v === 'x').map(([n]) => shortTT(n))]
  if (ex.length) chips.push(h('span', { class: 'chip static', title: 'Layouts with one of these on the climb are hidden. Change it in the Rooms panel.' }, 'Excluded: ', h('b', {}, ex.join(', '))))
  const any = state.filters.length || state.q || state.folder || state.marks
  if (any) chips.push(h('button', { class: 'ghost', onclick: () => { state.filters = []; state.q = ''; state.folder = ''; state.marks = ''; render() } }, 'Clear filters'))
  $('#chips').replaceChildren(...chips)
}

function ratingButtons(current, onpick, what) {
  return h('span', { class: 'rates', role: 'group', 'aria-label': `Rating of ${what}` },
    RATINGS.map(([v, label]) => h('button', { class: `rate r-${v || 'none'}${current === v ? ' on' : ''}`, title: `${what}: ${label}`, onclick: () => onpick(v) },
      { '': '–', fast: 'fast', slow: 'slow', x: '✕' }[v])))
}
function setRoom(name, v) { if (v) R.rooms[name] = v; else delete R.rooms[name]; saveRatings(R); rate(); render() }
function setType(t, v) { if (v) R.types[t] = v; else delete R.types[t]; saveRatings(R); rate(); render() }
let roomsKey = ''
function renderRooms() {
  const phases = state.phases.size ? [...state.phases] : PHASES.map((x) => x.key)
  const key = JSON.stringify([phases, R.rooms, R.types])
  if (key === roomsKey) return // the room cards only change with the phases and the ratings
  roomsKey = key
  const pool = ROWS.filter((l) => phases.includes(l.p))
  const share = (t) => pool.filter((l) => l.tc[t]).length
  const live = ROOMS.map((r, id) => ({ r, id, n: phases.reduce((a, p) => a + (r.ap[p] || 0), 0) })).filter((x) => !x.r.nr && x.n > 0 && !ALWAYS.has(x.r.t))
  const types = [...new Set(live.map((x) => x.r.t))].sort((a, b) => (typeTotal.get(b) || 0) - (typeTotal.get(a) || 0))
  $('#types').replaceChildren(h('span', { class: 'lab', title: 'Rate or exclude every room of a type at once. The share is how many climbs of the phases picked above have one.' }, 'Room types'),
    ...types.map((t) => {
      const n = share(t), rooms = live.filter((x) => x.r.t === t).length
      return h('span', { class: 'typeopt', title: `${t}: ${rooms} rooms, on ${n.toLocaleString('en-GB')} of ${pool.length.toLocaleString('en-GB')} climbs. ✕ hides those layouts.` },
        h('span', { class: 'nm' }, `${t} `, h('span', { class: 'n' }, `${Math.round((100 * n) / Math.max(1, pool.length))}%`)), ratingButtons(R.types[t] || '', (v) => setType(t, v), `every ${t} room`))
    }))
  const cards = live.sort((a, b) => a.r.t.localeCompare(b.r.t) || a.r.n.localeCompare(b.r.n)).map(({ r, id, n }) => {
    const own = R.rooms[r.n] || '', eff = roomRating(R, r.n, r.t)
    const card = h('div', { class: `roomcard${eff === 'x' ? ' excluded' : ''}${eff === 'fast' ? ' fast' : ''}${eff === 'slow' ? ' slow' : ''}`, title: `${named(r.n)} · ${r.t}${r.e && r.e.length ? ` · enemy spawn points ${range(r.e[0], r.e[1])}` : ''}${r.h && r.h.length ? ` · hazard rooms ${range(r.h[0], r.h[1])}` : ''}` },
      h('span', { class: 'pic' }), h('span', { class: 'nm' }, shortTT(r.n)), h('span', { class: 'sub' }, `${r.t} · on ${n.toLocaleString('en-GB')} climbs`),
      ratingButtons(own, (v) => setRoom(r.n, v), shortTT(r.n)),
      !own && R.types[r.t] ? h('span', { class: 'sub inherit' }, `type: ${{ fast: 'fast', slow: 'slow', x: 'excluded' }[R.types[r.t]]}`) : null)
    card.querySelector('.pic').innerHTML = cardSvg(r.sh ? bandsOf(r.sh, false) : [], kindOf(r.t, r.n, r.lk), [], 104, 64)
    return card
  })
  $('#rooms').replaceChildren(h('div', { class: 'hint' }, 'Fast and slow change a layout\'s rating; ✕ hides every layout that climbs through the room. A room\'s own rating wins over its type\'s. These are the rooms on the climbs of the phases picked above.'),
    h('div', { class: 'roomgrid' }, cards))
}
function renderTable(rows) {
  const cols = COLS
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
  fromParams(location.hash.length > 1 ? new URLSearchParams(location.hash.slice(1)) : new URLSearchParams(localStorage.getItem('srv-tower-list') || ''))
  rate()
  $('#fcol').replaceChildren(...COLS.filter((c) => !c.text && !c.noFilter).map((c) => h('option', { value: c.key }, c.label)))
  $('#fcol').value = 'climbRooms'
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
  $('#roomsbox').open = localStorage.getItem('srv-tower-rooms-open') === '1'
  $('#roomsbox').addEventListener('toggle', () => localStorage.setItem('srv-tower-rooms-open', $('#roomsbox').open ? '1' : '0'))
  $('#help').addEventListener('click', towerAbout)
  $('#credits').addEventListener('click', (e) => { e.preventDefault(); towerAbout() })
  window.addEventListener('storage', (e) => { if (e.key === TOWER_KEY) { R = loadRatings(); rate(); render() } })
  window.addEventListener('hashchange', () => { fromParams(new URLSearchParams(location.hash.slice(1))); render() })
  render()
}
init()
