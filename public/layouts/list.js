// Returnal story layouts: the list. One table of every story layout with filters that live in the page address;
// each layout's map opens in its own tab (map.html). Data: data/list.js.
'use strict'

const LIST = SRV.list
if (!LIST || !LIST.sets) throw new Error('the list data is from another version of the page')
const B = LIST.biomes
// categories in run order: Overgrown Ruins' tutorial and true biome 1, each other biome's first visit, other story states
const SETS = LIST.sets
const OTHER = SETS.findIndex((x) => x.c === 'other')
const groupOf = (l) => (l.c === OTHER ? 1000 + l.b : l.c)
const groupName = (l) => (l.c === OTHER ? `${SETS[OTHER].label}: ${B[l.b].name}` : SETS[l.c].label)
const KI = Object.fromEntries(LIST.k.map((k, i) => [k, i]))
const CI = Object.fromEntries(LIST.counts.map((k, i) => [k, i]))
const COUNT_LABEL = Object.fromEntries(INDEX.counts.map((c) => [c.key, c.label]))
const ROWS = LIST.layouts
ROWS.forEach((l, i) => {
  l.i = i
  l.slug = B[l.b].slug
  l.set = SETS[l.c].key
  l.names = l.rt.map((id) => B[l.b].names[id])
  l.hay = [String(l.s), B[l.b].name, l.t, l.sf, l.st, l.v, l.tw ? `${l.tw} tower` : '', ...l.names, ...l.names.map(nick)].join(' ').toLowerCase()
})

const DEFAULT_SORT = { key: 'score', dir: 1 }
const LIMIT = 300 // rows drawn at first; 'Show more' adds as many again
const state = { sets: new Set(), where: 'route', q: '', tower: '', filters: [], steps: new Map(), sort: { ...DEFAULT_SORT }, limit: LIMIT }
let shownFor = '' // the filters the row limit was counted for: new filters start from the first rows again
let tokens = []

const counts = (l) => (state.where === 'route' ? l.cr : l.cl)
const cnt = (key) => (l) => counts(l)[CI[key]]
const num = (key) => (l) => l.k[KI[key]]
const COLS = [
  { key: 's', label: 'Seed', get: (l) => l.s, show: (l) => String(l.s), cls: 'seed', noFilter: true },
  { key: 'state', label: 'Story state', text: true, title: 'the story flags set in the layout\'s story state; first visit when none is', get: (l) => l.sf || (l.x ? '(none)' : 'first visit') },
  { key: 't', label: 'Templates', text: true, title: 'the room templates of the layout\'s variant', get: (l) => l.t },
  { key: 'tw', label: 'Tower', text: true, only: (rows) => rows.some((l) => l.tw), get: (l) => l.tw || '',
    title: 'Derelict Citadel\'s central tower, a reading not checked in game: fast with the lower floor CI_CentralTower_Floor_05 (6 grapple hooks and a floater), slow with Floor_06 (1 and 1). Route metres don\'t count its climb.' },
  { key: 'routeHops', label: 'Rooms', title: 'rooms on the route', get: num('routeHops') },
  { key: 'routeMetres', label: 'Metres', title: 'route metres walked: straight lines between room centres', get: num('routeMetres') },
  { key: 'teleports', label: 'Teleports', title: 'teleports the route takes', get: num('teleports') },
  { key: 'expected', label: 'Exp. lockdowns', title: 'expected lockdowns: each room of the route once, at its chance of locking (1, or k/n for a room where k of n templates carry one)', get: num('lockdownsExpected'), show: (l) => (l.k[KI.lockdownsExpected] ?? 0).toFixed(2) },
  { key: 'score', label: 'Score', title: 'ranks the route: metres walked + 60 m per teleport + 250 m per expected lockdown (assumed weights, not timed)', get: num('score') },
  { key: 'fights', label: 'Lockdowns', title: 'rooms that lock down: on every first visit or when their arena starts (read in the game\'s code), and Overgrown Ruins\' relay rooms (seen in play). A cleared room stays cleared, so each counts once.' },
  { key: 'fights_maybe', label: 'Maybe', title: 'rooms that may lock down: the encounter drawn on the visit decides (read in the game\'s code)' },
  { key: 'enemies', label: 'Enemy pts', title: 'enemy spawn points, min–max over room variants (filters use the min)', get: cnt('enemies_min'), show: (l) => range(cnt('enemies_min')(l), cnt('enemies_max')(l)) },
  { key: 'hazards', label: 'Hazard rooms', title: 'rooms with hazards, min–max over room variants (filters use the min)', get: cnt('hazard_rooms_min'), show: (l) => range(cnt('hazard_rooms_min')(l), cnt('hazard_rooms_max')(l)) },
  { key: 'elites', label: 'Elites', pic: 'elites' },
  { key: 'malignant', label: 'Malignant', pic: 'malignant' },
  { key: 'healing', label: 'Silphium', pic: 'healing' },
  { key: 'maxhealth', label: 'Resin', pic: 'maxhealth' },
  { key: 'obolites', label: 'Obolites', pic: 'obolites' },
  { key: 'clarity', label: 'Clarity', pic: 'clarity' },
  { key: 'calibrators', label: 'Calibr.', pic: 'calibrators' },
  { key: 'parasites', label: 'Parasites', pic: 'parasites' },
  { key: 'artifacts', label: 'Artifacts', pic: 'artifacts' },
  { key: 'consumables', label: 'Consum.', pic: 'consumables' },
  { key: 'weapons', label: 'Weapons', pic: 'weapons' },
  { key: 'keys', label: 'Keys', pic: 'keys' },
  { key: 'chests', label: 'Chests', pic: 'chests' },
  { key: 'grapple', label: 'Grapple', title: 'pickups on HookShotBonus spots (likely need the grapple)' },
  { key: 'reward_rooms', label: 'Rewards' },
  { key: 'shops', label: 'Shops' },
  { key: 'rooms', label: 'All rooms', title: 'rooms in the whole layout', get: num('rooms') },
]
for (const c of COLS) {
  c.get ||= cnt(c.key)
  c.show ||= c.text ? c.get : (l) => fmt(c.get(l))
  c.title ||= COUNT_LABEL[c.key] || c.label
}
const COL = Object.fromEntries(COLS.map((c) => [c.key, c]))
const MOST_FIRST = new Set(['healing', 'maxhealth', 'obolites', 'clarity', 'calibrators', 'parasites', 'artifacts', 'consumables', 'weapons', 'keys', 'chests', 'grapple', 'reward_rooms', 'shops'])
const OPS = { ge: ['≥', (v, x) => v >= x], le: ['≤', (v, x) => v <= x], eq: ['=', (v, x) => v === x] }

const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const picHtml = (key) => `<svg class="pic" viewBox="-7 -7 14 14" width="14" height="14" aria-hidden="true"><use href="#g-${key}" x="-6" y="-6" width="12" height="12"/></svg>`

// ---- filtering and sorting
/** skipStep: ignore that route step's pick (-2 ignores every pick); anySet: ignore the category choice. */
function matches(l, { skipStep = -1, anySet = false } = {}) {
  if (!anySet && state.sets.size && !state.sets.has(l.set)) return false
  for (const f of state.filters) {
    const v = COL[f.key].get(l)
    if (v === null || v === undefined || !OPS[f.op][1](v, f.v)) return false
  }
  if (state.tower && l.tw !== state.tower) return false
  if (skipStep !== -2) for (const [i, n] of state.steps) if (i !== skipStep && l.names[i] !== n) return false
  if (tokens.length && !tokens.every((tk) => l.hay.includes(tk))) return false
  return true
}
function sortRows(rows) {
  const col = COL[state.sort.key] || COL[DEFAULT_SORT.key]
  const dir = state.sort.dir
  return rows.sort((a, b) => {
    if (groupOf(a) !== groupOf(b)) return groupOf(a) - groupOf(b)
    const x = col.get(a), y = col.get(b)
    const xn = x === null || x === undefined, yn = y === null || y === undefined
    if (xn !== yn) return xn ? 1 : -1
    if (!xn) { const d = col.text ? String(x).localeCompare(String(y)) : x - y; if (d) return d * dir }
    return (a.k[KI.routeMetres] ?? 1e12) - (b.k[KI.routeMetres] ?? 1e12) || a.s - b.s
  })
}

// ---- the address: every filter is in it, so a filtered list is a link
function toParams() {
  const p = new URLSearchParams()
  if (state.sets.size) p.set('b', [...state.sets].join(','))
  if (state.where !== 'route') p.set('where', state.where)
  if (state.q) p.set('q', state.q)
  if (state.tower) p.set('tower', state.tower)
  if (state.filters.length) p.set('f', state.filters.map((f) => `${f.key}:${f.op}:${f.v}`).join(','))
  if (state.steps.size) p.set('steps', [...state.steps].sort((a, b) => a[0] - b[0]).map(([i, n]) => `${i + 1}:${n}`).join(','))
  if (state.sort.key !== DEFAULT_SORT.key || state.sort.dir !== DEFAULT_SORT.dir) p.set('sort', `${state.sort.dir < 0 ? '-' : ''}${state.sort.key}`)
  return p
}
function fromParams(p) {
  const keys = new Set(SETS.map((x) => x.key))
  state.sets = new Set((p.get('b') || '').split(',').filter((x) => keys.has(x)))
  if (p.get('scope') === 'defaults' && !state.sets.size) state.sets.add(SETS[OTHER].key) // links from before the categories
  state.where = p.get('where') === 'layout' ? 'layout' : 'route'
  state.q = p.get('q') || ''
  state.tower = ['fast', 'slow'].includes(p.get('tower')) ? p.get('tower') : ''
  state.filters = (p.get('f') || '').split(',').map((x) => x.split(':')).filter(([k, op, v]) => COL[k] && OPS[op] && v !== '' && Number.isFinite(Number(v)))
    .map(([key, op, v]) => ({ key, op, v: Number(v) }))
  state.steps = new Map((p.get('steps') || '').split(',').map((x) => [Number(x.slice(0, x.indexOf(':'))) - 1, x.slice(x.indexOf(':') + 1)]).filter(([i, n]) => i >= 0 && n))
  const sk = (p.get('sort') || '').replace(/^-/, '')
  state.sort = COL[sk] ? { key: sk, dir: (p.get('sort') || '').startsWith('-') ? -1 : 1 } : { ...DEFAULT_SORT }
}
function saveParams() {
  const p = toParams().toString()
  history.replaceState(null, '', p ? `#${p}` : location.pathname + location.search)
  storage.set('srv-list', p)
}

// ---- rendering
function render() {
  tokens = state.q.toLowerCase().split(/\s+/).filter(Boolean)
  const filters = toParams().toString()
  if (filters !== shownFor) { shownFor = filters; state.limit = LIMIT }
  const rows = sortRows(ROWS.filter((l) => matches(l)))
  renderSets()
  renderToggles()
  renderChips()
  renderSteps()
  renderTable(rows)
  const pool = ROWS.filter((l) => !state.sets.size || state.sets.has(l.set)).length
  $('#count').textContent = `${rows.length.toLocaleString('en-GB')} of ${pool.toLocaleString('en-GB')} layouts · counts ${state.where === 'route' ? 'on the route' : 'in the whole layout'} · click a row to open its map in a new tab`
  saveParams()
}
function renderSets() {
  const n = SETS.map(() => 0)
  for (const l of ROWS) if (matches(l, { anySet: true })) n[l.c]++
  const all = h('button', { class: state.sets.size ? '' : 'on', title: 'Every category, one after the other', onclick: () => { state.sets.clear(); state.steps.clear(); render() } },
    'All ', h('span', { class: 'n' }, n.reduce((a, b) => a + b, 0)))
  $('#biomes').replaceChildren(all, ...SETS.map((x, k) => h('button', {
    class: state.sets.has(x.key) ? 'on' : '', title: `${x.title}. Click for this one alone; Shift- or Cmd-click to add or remove it.`,
    onclick: (e) => {
      if (e.shiftKey || e.metaKey || e.ctrlKey) state.sets.has(x.key) ? state.sets.delete(x.key) : state.sets.add(x.key)
      else state.sets = state.sets.size === 1 && state.sets.has(x.key) ? new Set() : new Set([x.key])
      state.steps.clear()
      render()
    },
  }, x.label, ' ', h('span', { class: 'n' }, n[k]))))
}
function renderToggles() {
  const citadel = state.tower || ROWS.some((l) => l.tw && (!state.sets.size || state.sets.has(l.set)))
  $('#towerseg').hidden = !citadel
  for (const b of document.querySelectorAll('#tower button')) b.classList.toggle('on', b.dataset.v === state.tower)
  for (const b of document.querySelectorAll('#where button')) b.classList.toggle('on', b.dataset.v === state.where)
  // not while the box is being typed in: the stored search is trimmed, and writing it back would
  // eat the space after a pause
  if (document.activeElement !== $('#q') && $('#q').value !== state.q) $('#q').value = state.q
}
function renderChips() {
  const chips = state.filters.map((f, k) => h('button', { class: 'chip', title: 'Remove this filter', onclick: () => { state.filters.splice(k, 1); render() } },
    COL[f.key].pic ? pic(COL[f.key].pic, 13) : null, `${COL[f.key].label} ${OPS[f.op][0]} `, h('b', {}, fmt(f.v)), ' ×'))
  for (const [i, n] of [...state.steps].sort((a, b) => a[0] - b[0])) {
    chips.push(h('button', { class: 'chip step', title: `Remove: ${n}`, onclick: () => { state.steps.delete(i); render() } }, `Step ${i + 1}: `, h('b', {}, short(n)), ' ×'))
  }
  if (state.tower) chips.push(h('button', { class: 'chip', title: 'Remove this filter', onclick: () => { state.tower = ''; render() } }, 'Central tower: ', h('b', {}, state.tower), ' ×'))
  const any = state.filters.length || state.steps.size || state.q || state.tower
  if (any) chips.push(h('button', { class: 'ghost', onclick: () => { state.filters = []; state.steps.clear(); state.q = ''; state.tower = ''; render() } }, 'Clear filters'))
  $('#chips').replaceChildren(...chips)
}
/** lawyerbodoh's board as a filter: for each step of the route, the rooms a run can meet there, with how many layouts. */
function renderSteps() {
  const box = $('#steps')
  const one = state.sets.size === 1 ? SETS.findIndex((x) => state.sets.has(x.key)) : -1
  if (one < 0 || one === OTHER) {
    box.replaceChildren(h('div', { class: 'hint' }, 'Pick one biome (for Overgrown Ruins, the tutorial or true biome 1) to narrow the list by the rooms its route meets, step by step.'))
    return
  }
  const bio = B[SETS[one].b]
  const pool = ROWS.filter((l) => l.c === one && matches(l, { skipStep: -2 }))
  const steps = Math.max(0, ...pool.map((l) => l.names.length))
  const cards = cardsOn()
  const cols = [], rows = [], shared = []
  for (let i = 0; i < steps; i++) {
    const opts = new Map()
    for (const l of pool) if (l.names[i] !== undefined && matches(l, { skipStep: i })) opts.set(l.names[i], (opts.get(l.names[i]) || 0) + 1)
    const picked = state.steps.get(i)
    if (picked !== undefined && !opts.has(picked)) opts.set(picked, 0)
    if (!opts.size) break
    const same = opts.size === 1 && picked === undefined
    const sorted = [...opts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    const pick = (n) => () => { picked === n ? state.steps.delete(i) : state.steps.set(i, n); render() }
    const title = (n) => `${named(n)}${bio.types[bio.names.indexOf(n)] ? ` · ${bio.types[bio.names.indexOf(n)]}` : ''}`
    if (!cards) {
      cols.push(h('div', { class: `stepcol${same ? ' shared' : ''}` }, h('div', { class: 'stephead' }, `${i + 1}`),
        sorted.map(([n, c]) => h('button', { class: `opt${picked === n ? ' on' : ''}`, title: title(n), onclick: pick(n) },
          h('span', { class: 'nm' }, short(n)), h('span', { class: 'n' }, c)))))
    } else if (same) {
      shared.push(h('span', { class: 'sharedstep', title: title(sorted[0][0]) }, h('b', {}, `${i + 1}`), ' ', short(sorted[0][0])))
    } else {
      if (shared.length) rows.push(h('div', { class: 'sharedrow' }, shared.splice(0)))
      rows.push(h('div', { class: 'steprow' }, h('div', { class: 'stephead' }, `${i + 1}`), h('div', { class: 'stepcards' }, sorted.map(([n, c]) => {
        const id = bio.names.indexOf(n)
        const btn = h('button', { class: `opt cardopt${picked === n ? ' on' : ''}`, title: title(n), onclick: pick(n) },
          h('span', { class: 'pic' }), h('span', { class: 'nm' }, short(n)), h('span', { class: 'n' }, `${c} layout${c === 1 ? '' : 's'}`))
        const th = bio.thumbs[id]
        const ck = `${SETS[one].b}/${id}`
        if (!cardCache.has(ck)) cardCache.set(ck, cardSvg(th ? bandsOf(th, false) : [], kindOf(bio.types[id], n, bio.lk[id]), [], 104, 72))
        btn.querySelector('.pic').innerHTML = cardCache.get(ck)
        return btn
      }))))
    }
  }
  if (shared.length) rows.push(h('div', { class: 'sharedrow' }, shared.splice(0)))
  const toggle = h('button', { class: `ghost${cards ? ' on' : ''}`, title: 'The route steps as room cards or as names', onclick: () => { setCards(!cards); render() } }, cards ? 'Cards' : 'Names')
  box.replaceChildren(h('div', { class: 'hint' }, toggle, ' ', `Route steps of ${SETS[one].label}: pick the room a run meets at a step to keep the layouts that go that way. Grey steps are the same in every layout left.`),
    cards ? h('div', { class: 'steprows' }, rows) : h('div', { class: 'stepgrid' }, cols))
}
// the same Cards / Names switch as the map's route strip, kept with the map's settings
const prefs = () => storedJson('srv-prefs')
const cardsOn = () => prefs().cards ?? true
const setCards = (on) => storage.set('srv-prefs', JSON.stringify({ ...prefs(), cards: on }))
// a card's picture is drawn once per room
const cardCache = new Map()
function renderTable(rows) {
  const cols = COLS.filter((c) => !c.only || c.only(rows))
  $('#table thead').innerHTML = `<tr>${cols.map((c) => `<th class="${[c.text ? 'text' : '', state.sort.key === c.key ? 'sorted' : '', c.pic ? 'pic' : ''].join(' ')}" data-k="${c.key}" title="${esc(c.title)}">${c.pic ? picHtml(c.pic) : ''}<span>${esc(c.label)}</span>${state.sort.key === c.key ? (state.sort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>`
  const groups = new Set(rows.map(groupOf)).size > 1 || !state.sets.size
  const per = new Map()
  for (const l of rows) per.set(groupOf(l), (per.get(groupOf(l)) || 0) + 1)
  const out = []
  let last = -1
  // the first rows only: a table of every layout is about 45,000 cells to build on each change
  for (const l of rows.slice(0, state.limit)) {
    const g = groupOf(l)
    if (groups && g !== last) {
      out.push(`<tr class="group"><td colspan="${cols.length}">${esc(groupName(l))} <span>${per.get(g)} layout${per.get(g) === 1 ? '' : 's'}</span></td></tr>`)
      last = g
    }
    out.push(`<tr data-i="${l.i}">${cols.map((c) => {
      const v = c.get(l)
      const cls = [c.text ? 'text' : '', c.cls || '', !c.text && v === 0 ? 'zero' : ''].join(' ')
      const body = c.key === 's' ? `<a href="${mapUrl(l.slug, l.s)}" target="_blank" rel="noopener">${l.s}</a>` : esc(c.show(l))
      return `<td class="${cls}">${body}</td>`
    }).join('')}</tr>`)
  }
  if (!rows.length) out.push(`<tr><td class="text empty" colspan="${cols.length}">No layout matches these filters.</td></tr>`)
  if (rows.length > state.limit) out.push(`<tr><td class="text more" colspan="${cols.length}"><button id="more">Show ${Math.min(LIMIT, rows.length - state.limit)} more of ${(rows.length - state.limit).toLocaleString('en-GB')}</button></td></tr>`)
  $('#table tbody').innerHTML = out.join('')
  const more = $('#more')
  if (more) more.addEventListener('click', (e) => { e.stopPropagation(); state.limit += LIMIT; render() })
}

// ---- start
function addFilter() {
  const key = $('#fcol').value, op = $('#fop').value, v = Number($('#fval').value)
  if (!COL[key] || $('#fval').value.trim() === '' || !Number.isFinite(v)) return $('#fval').focus()
  state.filters = state.filters.filter((f) => !(f.key === key && f.op === op)).concat({ key, op, v })
  $('#fval').value = ''
  render()
}
function openRow(e) {
  if (e.target.closest('a')) return
  const tr = e.target.closest('tr[data-i]')
  if (!tr || String(window.getSelection())) return
  const l = ROWS[Number(tr.dataset.i)]
  window.open(mapUrl(l.slug, l.s), '_blank', 'noopener')
}
function init() {
  const p = new URLSearchParams(location.hash.slice(1))
  // links from before the list and the map were split (#b=…&s=…) open the map
  if (p.get('s')) return location.replace(`map.html${location.hash}`)
  injectSymbols()
  fromParams(location.hash.length > 1 ? p : new URLSearchParams(storage.get('srv-list') || ''))
  $('#fcol').replaceChildren(...COLS.filter((c) => !c.text && !c.noFilter).map((c) => h('option', { value: c.key }, c.label)))
  $('#fcol').value = 'maxhealth'
  for (const b of document.querySelectorAll('#where button')) b.addEventListener('click', () => { state.where = b.dataset.v; render() })
  for (const b of document.querySelectorAll('#tower button')) b.addEventListener('click', () => { state.tower = b.dataset.v; render() })
  let timer = 0
  $('#q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value.trim(); render() }, 150) })
  $('#fadd').addEventListener('click', addFilter)
  $('#fval').addEventListener('keydown', (e) => { if (e.key === 'Enter') addFilter() })
  $('#copylink').addEventListener('click', (e) => copy(location.href, e.currentTarget))
  $('#table thead').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-k]')
    if (!th) return
    const k = th.dataset.k
    // a new column sorts the way a runner wants first: fewest rooms, metres and lockdowns; most pickups
    state.sort = { key: k, dir: state.sort.key === k ? -state.sort.dir : MOST_FIRST.has(k) ? -1 : 1 }
    render()
  })
  $('#table tbody').addEventListener('click', openRow)
  $('#table tbody').addEventListener('auxclick', (e) => { if (e.button === 1) openRow(e) })
  $('#help').addEventListener('click', about)
  $('#credits').addEventListener('click', (e) => { e.preventDefault(); about() })
  window.addEventListener('hashchange', () => {
    const q = new URLSearchParams(location.hash.slice(1))
    if (q.get('s')) return location.replace(`map.html${location.hash}`)
    fromParams(q)
    render()
  })
  render()
}
init()
