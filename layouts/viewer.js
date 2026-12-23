// Returnal story layouts: the viewer. Plain JS, no build step. Data: data/*.js (build-viewer.py), nicknames.js.
'use strict'

const SRV = window.SRV
const INDEX = SRV.index
const NICK = window.SRV_NICKNAMES || {}
const NS = 'http://www.w3.org/2000/svg'
const $ = (sel, el = document) => el.querySelector(sel)

// Pictograms, our own drawings (12x12, centred on 0,0): doors as squares and optional doors as triangles, as the
// in-game map shows them; a mark per pickup kind. Colour is the second entry, for far-out dots and the legend.
const SYMBOLS = {
  healing: ['<path d="M-1.7-5h3.4v3.3h3.3v3.4h-3.3V5h-3.4V1.7h-3.3v-3.4h3.3z" fill="#4be38d" stroke="#06110f" stroke-width=".8"/>', '#4be38d'],
  maxhealth: ['<path d="M0-5.6C2.6-2.2 4.2.1 4.2 2a4.2 4.2 0 0 1-8.4 0C-4.2.1-2.6-2.2 0-5.6z" fill="#ff7d92" stroke="#06110f" stroke-width=".8"/>', '#ff7d92'],
  obolites: ['<path d="M0-5.2 4.2 0 0 5.2-4.2 0z" fill="#f4cc4f" stroke="#06110f" stroke-width=".8"/><path d="M-4.2 0h8.4" stroke="#06110f" stroke-width=".5" opacity=".6"/>', '#f4cc4f'],
  clarity: ['<path d="M0-4.8 3.8 0 0 4.8-3.8 0z" fill="#082029" stroke="#6fd6ff" stroke-width="1.6"/>', '#6fd6ff'],
  calibrators: ['<path d="M-4 1.2 0-2.8 4 1.2M-4 5 0 1 4 5" fill="none" stroke="#f5a05a" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>', '#f5a05a'],
  parasites: ['<path d="M-5-2.6-2.4-1.2M5-2.6 2.4-1.2M-5 2.6-2.4 1.2M5 2.6 2.4 1.2M-1-2.6-1.6-5M1-2.6 1.6-5" stroke="#a6e86a" stroke-width="1.1" stroke-linecap="round"/><circle r="2.8" fill="#a6e86a" stroke="#06110f" stroke-width=".8"/>', '#a6e86a'],
  artifacts: ['<path d="M0-5.6 1.5-1.5 5.6 0 1.5 1.5 0 5.6-1.5 1.5-5.6 0-1.5-1.5z" fill="#e392ff" stroke="#06110f" stroke-width=".7"/>', '#e392ff'],
  consumables: ['<rect x="-4.8" y="-2.3" width="9.6" height="4.6" rx="2.3" fill="#c3ced6" stroke="#06110f" stroke-width=".8"/><path d="M0-2.3v4.6" stroke="#06110f" stroke-width=".7"/>', '#c3ced6'],
  weapons: ['<circle r="3.4" fill="#1b0d0d" stroke="#ff7070" stroke-width="1.5"/><path d="M0-5.8v3M0 2.8v3M-5.8 0h3M2.8 0h3" stroke="#ff7070" stroke-width="1.5" stroke-linecap="round"/>', '#ff7070'],
  keys: ['<circle cx="-2.4" r="2.3" fill="#2a2405" stroke="#ffe26a" stroke-width="1.6"/><path d="M-.1 0H5.4M3.4 0v2.2M5 0v1.8" stroke="#ffe26a" stroke-width="1.6" stroke-linecap="round"/>', '#ffe26a'],
  chests: ['<rect x="-4.8" y="-3.6" width="9.6" height="7.2" rx="1" fill="#cf9a5e" stroke="#06110f" stroke-width=".8"/><path d="M-4.8-.8h9.6M0-.8v2" stroke="#06110f" stroke-width=".9"/>', '#cf9a5e'],
  malignant: ['<circle r="4.4" fill="#2a1638" stroke="#c07bff" stroke-width="1.4"/><circle cy="-1.6" r="1" fill="#c07bff"/><circle cx="-1.5" cy="1.2" r="1" fill="#c07bff"/><circle cx="1.5" cy="1.2" r="1" fill="#c07bff"/>', '#c07bff'],
  elites: ['<path d="M0-5.6 5.2 4.4H-5.2z" fill="#ff4f4f" stroke="#06110f" stroke-width=".8" stroke-linejoin="round"/><path d="M0-1.8v2.8" stroke="#06110f" stroke-width="1.3" stroke-linecap="round"/><circle cy="2.6" r=".75" fill="#06110f"/>', '#ff4f4f'],
  door_main: ['<rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="#c6f7f0" stroke="#06110f" stroke-width=".9"/>', '#c6f7f0'],
  door_optional: ['<path d="M0-4.2 4 3.4H-4z" fill="#c6f7f0" stroke="#06110f" stroke-width=".9" stroke-linejoin="round"/>', '#c6f7f0'],
  door_locked: ['<rect x="-3.6" y="-3.6" width="7.2" height="7.2" fill="#f0c674" stroke="#06110f" stroke-width=".9"/><circle cy="-.6" r="1.1" fill="#06110f"/><path d="M0-.2v2.2" stroke="#06110f" stroke-width="1.1"/>', '#f0c674'],
  door_arena: ['<rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="#1b0d0d" stroke="#ff6b6b" stroke-width="1.5"/>', '#ff6b6b'],
  door_exit: ['<rect x="-4.2" y="-4.2" width="8.4" height="8.4" fill="#7fb8ff" stroke="#06110f" stroke-width=".9"/><path d="M-1.4-2.4 1.4 0-1.4 2.4" fill="none" stroke="#06110f" stroke-width="1.2"/>', '#7fb8ff'],
  door_boss: ['<rect x="-4" y="-4" width="8" height="8" fill="#1b0d0d" stroke="#ff4f4f" stroke-width="1.8"/><circle r="1.4" fill="#ff4f4f"/>', '#ff4f4f'],
  other: ['<circle r="2.2" fill="#93a4ad" stroke="#06110f" stroke-width=".6"/>', '#93a4ad'],
  start: ['<path d="M0-6.5 5 5 0 2.4-5 5z" fill="#ffd23f" stroke="#06110f" stroke-width=".9" stroke-linejoin="round"/>', '#ffd23f'],
  boss: ['<circle r="5.2" fill="#ff5c5c" stroke="#06110f" stroke-width=".9"/><circle cx="-1.9" cy="-.6" r="1.3" fill="#06110f"/><circle cx="1.9" cy="-.6" r="1.3" fill="#06110f"/><path d="M-1.6 2.6h3.2" stroke="#06110f" stroke-width="1"/>', '#ff5c5c'],
}
const STYLE = Object.fromEntries(Object.entries(SYMBOLS).map(([k, [, col]]) => [k, [col]]))
const DOOR = (key) => key.startsWith('door_')
// rooms: one teal like the in-game map; the route's rooms brighter; special rooms by their rim
const ROOM = { fill: '#2a6f68', route: '#358a80', side: '#1f5752', rim: '#86d6cb', routeRim: '#d2fff8' }
const RIM = { start: '#ffd23f', boss: '#ff6b6b', exit: '#7fb8ff', shop: '#f2d067', reward: '#d39bff' }
const KEY_TYPES = ['Teleport', 'TeleportEnd', 'PreBoss', 'JudgeBoss', 'EagleNest']

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue
    if (k === 'class') el.className = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else el.setAttribute(k, v === true ? '' : v)
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : String(kid))
  return el
}
function t(tag, attrs, text) { const el = s(tag, attrs); el.textContent = text; return el }
function s(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, v)
  return el
}
const nick = (name) => NICK[name] || ''
const named = (name) => (nick(name) ? `${nick(name)} · ${name}` : name)
const fmt = (n) => (n === null || n === undefined ? '–' : Number(n).toLocaleString('en-GB'))
const range = (a, b) => (a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`)

const saved = JSON.parse(localStorage.getItem('srv-prefs') || '{}')
const state = {
  slug: null, data: null, scope: 'first', where: 'route', filter: '', sort: { key: 'routeMetres', dir: 1 },
  layout: null, tree: [], stepFilter: null, treeFilter: false,
  layers: new Set(saved.layers || INDEX.groups.map((g) => g.key).filter((k) => k !== 'other')),
  rot: saved.rot || 0, labels: saved.labels !== false, legend: saved.legend ?? window.innerWidth > 1500, view: { s: 1, tx: 0, ty: 0 },
}
const savePrefs = () => localStorage.setItem('srv-prefs', JSON.stringify({ layers: [...state.layers], rot: state.rot, labels: state.labels, legend: state.legend }))

function injectSymbols() {
  const defs = Object.entries(SYMBOLS).map(([k, [body]]) => `<symbol id="g-${k}" viewBox="-6 -6 12 12" overflow="visible">${body}</symbol>`).join('')
  const holder = document.createElement('div')
  holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>`
  document.body.prepend(holder.firstChild)
}
const use = (key, x, y, size) => s('use', { href: `#g-${key}`, x: x - size / 2, y: y - size / 2, width: size, height: size })

// ---- data
function loadBiome(slug) {
  return new Promise((resolve, reject) => {
    if (SRV.biomes[slug]) return resolve(SRV.biomes[slug])
    const el = document.createElement('script')
    el.src = `data/${slug}.js`
    el.onload = () => (SRV.biomes[slug] ? resolve(SRV.biomes[slug]) : reject(new Error(`no data in ${slug}.js`)))
    el.onerror = () => reject(new Error(`could not load data/${slug}.js`))
    document.head.append(el)
  })
}
const roomName = (l, i) => state.data.names[l.n[i]]
const roomType = (l, i) => state.data.types[l.n[i]]
const content = (l, i) => state.data.content[`${l.n[i]}|${l.st}`]
/** The route's rooms in the order a run first enters them. */
function routeOrder(l) {
  const seen = new Set()
  return l.r.filter((i) => (seen.has(i) ? false : (seen.add(i), true)))
}
const routeNames = (l) => (l._names ||= routeOrder(l).map((i) => roomName(l, i)))
const counts = (l) => (state.where === 'route' ? l.k.route : l.k.layout)

// ---- list
const COLS = [
  { key: 's', label: 'Seed', get: (l) => l.s, text: false, cls: 'seed', show: (l) => String(l.s) },
  { key: 'state', label: 'Story state', get: (l) => (l.x ? l.sf || '(none)' : 'first visit'), text: true },
  { key: 't', label: 'Templates', get: (l) => l.t, text: true },
  { key: 'routeHops', label: 'Rooms', title: 'Route rooms', get: (l) => l.k.routeHops ?? Infinity, show: (l) => fmt(l.k.routeHops) },
  { key: 'routeMetres', label: 'Metres', title: 'Route metres (straight lines between room centres)', get: (l) => l.k.routeMetres ?? Infinity, show: (l) => fmt(l.k.routeMetres) },
  { key: 'fights', label: 'Fights', title: 'Room fights' },
  { key: 'enemies', label: 'Enemy pts', title: 'Enemy spawn points, min–max over room variants', get: (l) => counts(l).enemies_min, show: (l) => range(counts(l).enemies_min, counts(l).enemies_max) },
  { key: 'hazards', label: 'Hazard rooms', title: 'Rooms with hazards, min–max over room variants', get: (l) => counts(l).hazard_rooms_min, show: (l) => range(counts(l).hazard_rooms_min, counts(l).hazard_rooms_max) },
  { key: 'healing', label: 'Silphium', title: 'healing (ColHP)' },
  { key: 'maxhealth', label: 'Resin', title: 'max health (ColHP_MaxHPUp)' },
  { key: 'obolites', label: 'Obolites' },
  { key: 'chests', label: 'Chests' },
  { key: 'parasites', label: 'Parasites' },
  { key: 'keys', label: 'Keys' },
  { key: 'weapons', label: 'Weapons' },
  { key: 'calibrators', label: 'Calibr.', title: 'calibrators (ColPro)' },
  { key: 'malignant', label: 'Malignant' },
  { key: 'elites', label: 'Elites', title: 'elite enemy spots' },
  { key: 'grapple', label: 'Grapple', title: 'pickups on HookShotBonus spots (likely need the grapple)' },
]
for (const c of COLS) {
  c.get ||= (l) => counts(l)[c.key]
  c.show ||= c.text ? c.get : (l) => fmt(c.get(l))
}

function baseLayouts() {
  const all = state.data.layouts
  return state.scope === 'first' ? all.filter((l) => !l.x) : state.scope === 'defaults' ? all.filter((l) => l.x) : all
}
function matchesTree(l) {
  const seq = routeNames(l)
  return state.tree.every((n, i) => seq[i] === n)
}
function visibleLayouts() {
  const tokens = state.filter.toLowerCase().split(/\s+/).filter(Boolean)
  let rows = baseLayouts()
  if (state.treeFilter) rows = rows.filter((l) => !l.x && matchesTree(l))
  if (state.stepFilter) rows = rows.filter((l) => routeNames(l)[state.stepFilter.k] === state.stepFilter.name)
  if (tokens.length) {
    rows = rows.filter((l) => {
      const hay = [String(l.s), l.t, l.sf, l.st, l.v, ...routeNames(l), ...routeNames(l).map(nick)].join(' ').toLowerCase()
      return tokens.every((t) => hay.includes(t))
    })
  }
  const col = COLS.find((c) => c.key === state.sort.key) || COLS[4]
  const dir = state.sort.dir
  return rows.slice().sort((a, b) => {
    const x = col.get(a), y = col.get(b)
    const d = col.text ? String(x).localeCompare(String(y)) : x - y
    return d * dir || (a.k.routeMetres ?? 1e9) - (b.k.routeMetres ?? 1e9) || a.s - b.s
  })
}
function renderList() {
  const rows = visibleLayouts()
  const thead = $('#table thead')
  thead.replaceChildren(h('tr', {}, COLS.map((c) => h('th', {
    class: [c.text ? 'text' : '', state.sort.key === c.key ? 'sorted' : ''].join(' '), title: c.title || c.label,
    onclick: () => { state.sort = { key: c.key, dir: state.sort.key === c.key ? -state.sort.dir : (c.text ? 1 : 1) }; renderList() },
  }, c.label + (state.sort.key === c.key ? (state.sort.dir > 0 ? ' ▲' : ' ▼') : '')))))
  const tbody = $('#table tbody')
  const frag = document.createDocumentFragment()
  for (const l of rows) {
    frag.append(h('tr', { class: l === state.layout ? 'sel' : '', onclick: () => select(l) },
      COLS.map((c) => {
        const v = c.get(l)
        return h('td', { class: [c.text ? 'text' : '', c.cls || '', !c.text && v === 0 ? 'zero' : ''].join(' ') }, c.show(l))
      })))
  }
  tbody.replaceChildren(frag)
  const chips = []
  if (state.treeFilter) chips.push(h('span', { class: 'chip', onclick: () => { state.treeFilter = false; renderList() } }, 'route tree: ', h('b', {}, `${state.tree.length} steps`), ' ×'))
  if (state.stepFilter) chips.push(h('span', { class: 'chip', onclick: () => { state.stepFilter = null; renderList() } }, `step ${state.stepFilter.k + 1}: `, h('b', {}, named(state.stepFilter.name)), ' ×'))
  $('#chips').replaceChildren(...chips)
  $('#count').textContent = `${rows.length} of ${baseLayouts().length} layouts · counts ${state.where === 'route' ? 'on the route' : 'in the whole layout'}`
}

// ---- route tree
/** Takes the steps every matching layout shares, so the tree stops at the next fork. */
function advanceTree(base) {
  for (;;) {
    const match = base.filter(matchesTree)
    if (match.length < 2) return
    const next = new Set(match.map((l) => routeNames(l)[state.tree.length]))
    if (next.size !== 1 || next.has(undefined)) return
    state.tree = [...state.tree, [...next][0]]
    state.auto = state.tree.length
  }
}
function renderTree() {
  const base = state.data.layouts.filter((l) => !l.x)
  advanceTree(base)
  const match = base.filter(matchesTree)
  const k = state.tree.length
  $('#path').replaceChildren(
    h('span', { class: 'chip', title: 'Start again', onclick: () => { state.tree = state.tree.slice(0, state.shared); state.auto = 0; renderTree(); renderList() } }, 'all ', h('b', {}, base.length)),
    ...state.tree.map((n, i) => h('span', { class: `chip${i < (state.auto || 0) && i < state.shared ? ' shared' : ''}`, title: i < state.shared ? 'Every layout has this room here' : 'Go back to this step',
      onclick: () => { state.tree = state.tree.slice(0, Math.max(i + 1, state.shared)); state.auto = 0; renderTree(); renderList() } },
      `${i + 1}. `, h('b', {}, nick(n) || n))))
  const next = new Map()
  for (const l of match) {
    const n = routeNames(l)[k]
    if (n !== undefined) next.set(n, (next.get(n) || 0) + 1)
  }
  const opts = [...next].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const out = []
  out.push(h('div', { class: 'count' }, `${match.length} layout${match.length === 1 ? '' : 's'} match`,
    match.length ? ' · ' : '', match.length ? h('a', { href: '#', onclick: (e) => { e.preventDefault(); state.treeFilter = true; state.scope = 'first'; $('#scope').value = 'first'; tab('list'); renderList() } }, 'show them in the list') : ''))
  if (match.length === 1) out.push(h('button', { class: 'opt on', onclick: () => select(match[0]) }, h('span', {}, `Seed ${match[0].s}`), h('span', { class: 'room' }, 'the only layout this way')))
  if (opts.length) out.push(h('div', { class: 'count' }, `Step ${k + 1}: the room after ${k ? nick(state.tree[k - 1]) || state.tree[k - 1] : 'the start'}`))
  const grid = h('div', { id: 'optgrid' })
  for (const [n, c] of opts) {
    grid.append(h('button', { class: 'opt', onclick: () => {
      state.tree = [...state.tree, n]
      const left = base.filter(matchesTree)
      renderTree(); renderList()
      if (left.length === 1) select(left[0])
    } }, h('span', {}, nick(n) || n), h('span', { class: 'room' }, nick(n) ? n : state.data.types[state.data.names.indexOf(n)] || ''), h('span', { class: 'n' }, `${c} layout${c === 1 ? '' : 's'}`)))
  }
  $('#options').replaceChildren(...out, grid)
  renderBoard(base)
}
function renderBoard(base) {
  const steps = []
  for (const l of base) routeNames(l).forEach((n, i) => { (steps[i] ||= new Map()).set(n, (steps[i].get(n) || 0) + 1) })
  const tr = h('tr', {}, steps.map((m, i) => h('td', {}, h('b', {}, `${i + 1}`),
    [...m].sort((a, b) => b[1] - a[1]).map(([n, c]) => h('span', { class: 'alt', title: n, onclick: () => { state.stepFilter = { k: i, name: n }; state.scope = 'first'; $('#scope').value = 'first'; tab('list'); renderList() } },
      nick(n) || n, ' ', h('small', {}, c))))))
  $('#board').replaceChildren(h('table', {}, h('tbody', {}, tr)))
}

// ---- map
const map = $('#map')
let geo = null // the selected layout's projected geometry
function project([x, y]) {
  let p = [y, -x] // top-down, X up and Y right (UE is left-handed, Z up)
  for (let r = 0; r < state.rot; r++) p = [-p[1], p[0]]
  return p
}
function hull(points) {
  const p = points.map((q) => q.slice()).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower = [], upper = []
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q) }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q) }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}
function buildGeo(l) {
  const origin = l.g.map((c) => project(c))
  const pts = origin.map(() => [])
  const doors = l.l.map(([a, b, x, y]) => ({ a, b, p: project([x, y]) }))
  for (const d of doors) { pts[d.a].push(d.p); pts[d.b].push(d.p) }
  for (const [room, , , x, y] of l.loc) pts[room].push(project([x, y]))
  for (let i = 0; i < pts.length; i++) if (!pts[i].length) pts[i].push(origin[i])
  const centre = pts.map((p) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length])
  const onRoute = new Set(l.r)
  const exits = new Set(l.ex.map((e) => e[0]))
  const role = (i) => {
    const t = roomType(l, i)
    if (i === l.a) return 'start'
    if (i === l.b || t === 'JudgeBoss') return 'boss'
    if (exits.has(i)) return 'exit'
    if (t === 'Shop' || /Shop/i.test(roomName(l, i))) return 'shop'
    if (/reward/i.test(t) || /_Reward/i.test(roomName(l, i))) return 'reward'
    if (onRoute.has(i)) return 'route'
    return l.mp.includes(i) ? 'main' : 'side'
  }
  const rooms = l.n.map((_, i) => ({ i, c: centre[i], h: hull(pts[i]), z: l.g[i][2], role: role(i), walk: state.data.walk[l.n[i]] === 1 }))
  // Pieces that no door connects (teleporters, eagle nests, the judge room) sit far apart in the world; a run jumps
  // between them. Draw each next to the one before, in route order, so the map stays readable.
  const comp = l.n.map(() => -1)
  const adj = l.n.map(() => [])
  for (const d of doors) { adj[d.a].push(d.b); adj[d.b].push(d.a) }
  let nc = 0
  const seeds = [l.a, ...routeOrder(l), ...l.n.map((_, i) => i)]
  for (const s0 of seeds) {
    if (s0 < 0 || comp[s0] !== -1) continue
    const q = [s0]
    comp[s0] = nc
    for (let k = 0; k < q.length; k++) for (const b of adj[q[k]]) if (comp[b] === -1) { comp[b] = nc; q.push(b) }
    nc++
  }
  const box = Array.from({ length: nc }, () => [Infinity, Infinity, -Infinity, -Infinity])
  for (const r of rooms) {
    if (!r.walk) continue
    const bx = box[comp[r.i]]
    for (const [x, y] of r.h) { bx[0] = Math.min(bx[0], x); bx[1] = Math.min(bx[1], y); bx[2] = Math.max(bx[2], x); bx[3] = Math.max(bx[3], y) }
  }
  const shift = Array.from({ length: nc }, () => [0, 0])
  let right = box[0][2]
  const midY = (box[0][1] + box[0][3]) / 2
  for (let c = 1; c < nc; c++) {
    const bx = box[c]
    if (!Number.isFinite(bx[0])) continue
    shift[c] = [right + 6000 - bx[0], midY - (bx[1] + bx[3]) / 2]
    right += 6000 + (bx[2] - bx[0])
  }
  const move = (p, c) => [p[0] + shift[c][0], p[1] + shift[c][1]]
  for (const r of rooms) { const c = comp[r.i]; r.c = move(r.c, c); r.h = r.h.map((p) => move(p, c)) }
  for (const d of doors) d.p = move(d.p, comp[d.a])
  const offset = l.n.map((_, i) => shift[comp[i]])
  const all = rooms.filter((r) => r.walk).flatMap((r) => r.h)
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1])
  const rp = l.r.flatMap((i) => rooms[i].h)
  const rx = rp.map((p) => p[0]), ry = rp.map((p) => p[1])
  const routeBounds = rp.length ? [Math.min(...rx) - 2500, Math.min(...ry) - 2500, Math.max(...rx) + 2500, Math.max(...ry) + 2500] : null
  return { l, rooms, doors, offset, pieces: nc, routeBounds, bounds: [Math.min(...xs) - 1500, Math.min(...ys) - 1500, Math.max(...xs) + 1500, Math.max(...ys) + 1500] }
}
function fit(box) {
  if (!geo) return
  const W = map.clientWidth, H = map.clientHeight
  const [x0, y0, x1, y1] = (box === 'route' && geo.routeBounds) || geo.bounds
  const sc = Math.min(W / (x1 - x0), H / (y1 - y0))
  state.view = { s: sc, tx: (W - (x1 - x0) * sc) / 2 - x0 * sc, ty: (H - (y1 - y0) * sc) / 2 - y0 * sc }
  applyView()
}
const toScreen = ([x, y]) => [x * state.view.s + state.view.tx, y * state.view.s + state.view.ty]
let worldG, screenG, frame = 0
function applyView() {
  if (!worldG) return
  worldG.setAttribute('transform', `translate(${state.view.tx} ${state.view.ty}) scale(${state.view.s})`)
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(drawScreen)
}
/** A rounded outline around a room's points: the hull of small circles around each point. */
function rounded(points, r) {
  const ring = []
  for (const [x, y] of points) for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; ring.push([x + r * Math.cos(a), y + r * Math.sin(a)]) }
  return hull(ring)
}
function drawMap(l) {
  geo = buildGeo(l)
  map.replaceChildren()
  map.setAttribute('viewBox', `0 0 ${map.clientWidth} ${map.clientHeight}`)
  const defs = s('defs')
  const pat = s('pattern', { id: 'dots', width: 320, height: 320, patternUnits: 'userSpaceOnUse' })
  pat.append(s('circle', { cx: 80, cy: 80, r: 34, fill: '#000', 'fill-opacity': 0.22 }), s('circle', { cx: 240, cy: 240, r: 34, fill: '#000', 'fill-opacity': 0.22 }))
  defs.append(pat)
  worldG = s('g')
  screenG = s('g')
  map.append(defs, worldG, screenG)
  const roomG = s('g')
  const linkG = s('g', { stroke: '#86d6cb', 'stroke-opacity': 0.28, 'stroke-width': 1, fill: 'none' })
  const routeG = s('g', { fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })
  worldG.append(roomG, linkG, routeG)
  const area = (pts) => { let s2 = 0; for (let k = 0; k < pts.length; k++) { const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length]; s2 += x1 * y2 - x2 * y1 } return Math.abs(s2) / 2 }
  // big rooms first, so smaller ones stay visible on top; very big ones (towers, arenas) faded
  for (const r of geo.rooms.filter((q) => q.walk).map((q) => ({ ...q, a: area(q.h) })).sort((x, y) => y.a - x.a || x.z - y.z)) {
    const onRoute = r.role !== 'main' && r.role !== 'side'
    // the outline's padding grows with the room's span, so a room known only by two doors still reads as a room
    const pts0 = r.h.length ? r.h : [r.c]
    let span = 0
    for (const p of pts0) for (const q of pts0) span = Math.max(span, Math.hypot(p[0] - q[0], p[1] - q[1]))
    const outline = rounded(pts0, Math.min(2200, Math.max(700, (pts0.length <= 2 ? 0.32 : 0.12) * span)))
    const pts = outline.map((p) => p.join(',')).join(' ')
    const big = r.a > 3.6e7
    const fill = onRoute ? ROOM.route : r.role === 'main' ? ROOM.fill : ROOM.side
    const rim = RIM[r.role] || (onRoute ? ROOM.routeRim : ROOM.rim)
    const g = s('g', { class: 'room', 'data-i': r.i, opacity: big ? 0.45 : 1 })
    g.append(s('polygon', { points: pts, fill, 'fill-opacity': r.role === 'side' ? 0.8 : 0.95 }))
    g.append(s('polygon', { points: pts, fill: 'url(#dots)' }))
    g.append(s('polygon', { class: 'rim', points: pts, fill: 'none', stroke: rim, 'stroke-width': onRoute ? 1.6 : 1, 'stroke-opacity': onRoute ? 0.95 : 0.6, 'vector-effect': 'non-scaling-stroke' }))
    g.addEventListener('pointerenter', (e) => showRoomTip(r, e))
    g.addEventListener('pointermove', moveTip)
    g.addEventListener('pointerleave', hideTip)
    g.addEventListener('click', () => { if (!lastDragMoved) focusRoom(r.i) })
    roomG.append(g)
  }
  // faint links: room centre, door, room centre
  for (const d of geo.doors) {
    const a = geo.rooms[d.a], b = geo.rooms[d.b]
    if (!a.walk || !b.walk) continue
    linkG.append(s('polyline', { points: [a.c, d.p, b.c].map((p) => p.join(',')).join(' '), 'vector-effect': 'non-scaling-stroke' }))
  }
  // route: a dotted yellow line from the start room, door to door; a step with no door is drawn with dashes
  const solid = [], dashed = []
  let at = l.r.length ? geo.rooms[l.r[0]].c : null
  let run = at ? [at] : []
  for (let k = 1; k < l.r.length; k++) {
    const a = l.r[k - 1], b = l.r[k]
    if (a === b) continue
    const d = geo.doors.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a))
    if (d) { run.push(d.p); at = d.p }
    else {
      if (run.length > 1) solid.push(run)
      dashed.push([at, geo.rooms[b].c])
      at = geo.rooms[b].c
      run = [at]
    }
  }
  if (l.r.length) run.push(geo.rooms[l.r[l.r.length - 1]].c)
  if (run.length > 1) solid.push(run)
  const line = (seg, attrs) => routeG.append(s('polyline', { points: seg.map((p) => p.join(',')).join(' '), 'vector-effect': 'non-scaling-stroke', ...attrs }))
  for (const seg of solid) line(seg, { stroke: '#071012', 'stroke-width': 6, 'stroke-opacity': 0.55 })
  for (const seg of solid) line(seg, { stroke: '#ffd23f', 'stroke-width': 3, 'stroke-dasharray': '0.1 7' })
  for (const seg of dashed) line(seg, { stroke: '#ffd23f', 'stroke-width': 2, 'stroke-dasharray': '10 8', 'stroke-opacity': 0.8 })
  fit('route')
}
function drawScreen() {
  if (!geo || !screenG) return
  const l = geo.l
  screenG.replaceChildren()
  const ppm = state.view.s * 100 // screen pixels per metre
  const near = ppm >= 1.1, mid = ppm >= 0.3
  const size = near ? 15 : mid ? 11 : 0
  // room names on rooms big enough to hold one
  if (state.labels && mid) {
    for (const r of geo.rooms) {
      if (!r.walk || r.h.length < 2) continue
      const sx = r.h.map((p) => p[0]), sy = r.h.map((p) => p[1])
      const span = Math.max(Math.max(...sx) - Math.min(...sx), Math.max(...sy) - Math.min(...sy)) * state.view.s
      if (span < 90) continue
      const [x, y] = toScreen(r.c)
      const name = roomName(l, r.i)
      screenG.append(t('text', { class: 'lbl', x, y: y - 16, 'text-anchor': 'middle' }, nick(name) || name.replace(/^(AF|SW|CD|CI|IC|UR)_/, '')))
    }
  }
  // what the layout places: doors first, then pickups on top
  const locs = l.loc.map((loc) => ({ loc, key: INDEX.groups[loc[1]].key })).filter((o) => state.layers.has(o.key))
  locs.sort((a, b) => (DOOR(b.key) ? 1 : 0) - (DOOR(a.key) ? 1 : 0))
  for (const { loc, key } of locs) {
    const [room, gi, ci, x, y, z, grapple] = loc
    const pp = project([x, y])
    const [px, py] = toScreen([pp[0] + geo.offset[room][0], pp[1] + geo.offset[room][1]])
    let el
    if (size) {
      el = s('g', { class: 'icon' })
      if (grapple) el.append(s('circle', { cx: px, cy: py, r: size * 0.72, fill: 'none', stroke: STYLE[key][0], 'stroke-width': 1.3, 'stroke-dasharray': '2.5 2' }))
      el.append(use(key, px, py, DOOR(key) ? size * 0.9 : size))
    } else {
      el = s('circle', { class: 'icon', cx: px, cy: py, r: DOOR(key) ? 1.6 : 2.4, fill: STYLE[key][0] })
    }
    el.addEventListener('pointerenter', (e) => showTip(e, [
      h('h4', {}, INDEX.groups[gi].label), h('div', {}, state.data.classes[ci]),
      h('div', { class: 'dim' }, `${named(roomName(l, room))}${grapple ? ' · on a HookShotBonus spot' : ''} · height ${fmt(Math.round(z / 100))} m`),
    ]))
    el.addEventListener('pointermove', moveTip)
    el.addEventListener('pointerleave', hideTip)
    screenG.append(el)
  }
  // start and boss
  const mark = (i, key) => { if (i < 0) return; const [x, y] = toScreen(geo.rooms[i].c); screenG.append(use(key, x, y, near ? 22 : mid ? 18 : 14)) }
  mark(l.a, 'start')
  mark(l.b, 'boss')
  // route step numbers, where the route first enters a room
  if (mid) {
    routeOrder(l).forEach((i, k) => {
      if (k === 0 || i === l.b) return
      const [x, y] = toScreen(geo.rooms[i].c)
      const g = s('g', { class: 'stepno-g' })
      const w = k + 1 >= 10 ? 15 : 11
      g.append(s('rect', { x: x - w / 2, y: y - 6.5, width: w, height: 13, rx: 2, fill: '#ffd23f', stroke: '#071012', 'stroke-width': 1 }))
      g.append(t('text', { class: 'stepno', x, y: y + 3.5, 'text-anchor': 'middle' }, k + 1))
      screenG.append(g)
    })
  }
}
function focusRoom(i) {
  const r = geo.rooms[i]
  const W = map.clientWidth, H = map.clientHeight
  const sc = Math.max(state.view.s, Math.min(W, H) / 9000)
  state.view = { s: sc, tx: W / 2 - r.c[0] * sc, ty: H / 2 - r.c[1] * sc }
  applyView()
  hot(i)
}
function hot(i) {
  for (const el of map.querySelectorAll('.room.hot')) el.classList.remove('hot')
  if (i !== null && i !== undefined) for (const el of map.querySelectorAll(`.room[data-i="${i}"]`)) el.classList.add('hot')
  for (const el of document.querySelectorAll('.step')) el.classList.toggle('hot', Number(el.dataset.i) === i)
}

// pan and zoom
let drag = null
map.addEventListener('pointerdown', (e) => { e.preventDefault(); drag = { x: e.clientX, y: e.clientY, tx: state.view.tx, ty: state.view.ty, moved: false }; map.classList.add('dragging'); map.setPointerCapture(e.pointerId) })
map.addEventListener('pointermove', (e) => { if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3) drag.moved = true; state.view.tx = drag.tx + e.clientX - drag.x; state.view.ty = drag.ty + e.clientY - drag.y; applyView() })
map.addEventListener('pointerup', () => { lastDragMoved = !!(drag && drag.moved); drag = null; map.classList.remove('dragging'); window.getSelection()?.removeAllRanges() })
let lastDragMoved = false
map.addEventListener('dblclick', (e) => e.preventDefault())
map.addEventListener('wheel', (e) => {
  e.preventDefault()
  const rect = map.getBoundingClientRect()
  const mx = e.clientX - rect.left, my = e.clientY - rect.top
  const f = Math.exp(-e.deltaY * 0.0015)
  state.view.tx = mx - (mx - state.view.tx) * f
  state.view.ty = my - (my - state.view.ty) * f
  state.view.s *= f
  applyView()
}, { passive: false })
new ResizeObserver(() => { if (geo) { map.setAttribute('viewBox', `0 0 ${map.clientWidth} ${map.clientHeight}`); fit('route') } }).observe(map)

// tooltip
const tip = $('#tip')
function showTip(e, kids) { tip.replaceChildren(...kids.filter(Boolean)); tip.hidden = false; moveTip(e) }
function moveTip(e) {
  const rect = $('#mapwrap').getBoundingClientRect()
  let x = e.clientX - rect.left + 14, y = e.clientY - rect.top + 14
  if (x + tip.offsetWidth > rect.width) x -= tip.offsetWidth + 28
  if (y + tip.offsetHeight > rect.height) y -= tip.offsetHeight + 28
  tip.style.left = `${x}px`; tip.style.top = `${y}px`
}
function hideTip() { tip.hidden = true }
function roomLines(l, i) {
  const c = content(l, i)
  const placed = new Map()
  for (const [room, gi] of l.loc) if (room === i) placed.set(gi, (placed.get(gi) || 0) + 1)
  const out = []
  if (c) {
    const bits = []
    if (c.f) bits.push(`${c.f} room fight${c.f > 1 ? 's' : ''}`)
    if (c.e[1]) bits.push(`${range(c.e[0], c.e[1])} enemy spawn points`)
    bits.push(c.h[0] ? 'hazards' : c.h[1] ? 'hazards in some variants' : 'no hazards')
    out.push(h('div', {}, bits.join(' · ')))
    const fixed = Object.entries(c.p).map(([k, n]) => `${n} ${(INDEX.groups.find((g) => g.key === k) || { label: k }).label}`)
    if (fixed.length) out.push(h('div', { class: 'dim' }, `In the room map: ${fixed.join(', ')}`))
    if (c.o) out.push(h('div', { class: 'dim' }, `Also: ${c.o}`))
  }
  if (placed.size) out.push(h('div', {}, `Placed by the layout: ${[...placed].map(([gi, n]) => `${n} ${INDEX.groups[gi].label}`).join(', ')}`))
  return out
}
function showRoomTip(r, e) {
  const l = geo.l
  const name = roomName(l, r.i)
  const steps = routeOrder(l).indexOf(r.i)
  showTip(e, [
    h('h4', {}, nick(name) || name), nick(name) ? h('div', { class: 'dim' }, name) : null,
    h('div', { class: 'dim' }, `${roomType(l, r.i) || 'room'} · room ${r.i}${steps >= 0 ? ` · route step ${steps + 1}` : ''} · height ${fmt(Math.round(r.z / 100))} m`),
    ...roomLines(l, r.i),
  ])
}

// ---- legend, strip, details
function renderLegend(l) {
  const n = new Map()
  for (const [, gi] of l.loc) n.set(gi, (n.get(gi) || 0) + 1)
  const pic = (key) => { const sv = s('svg', { class: 'pic', viewBox: '-7 -7 14 14', width: 16, height: 16 }); sv.append(s('use', { href: `#g-${key}`, x: -6, y: -6, width: 12, height: 12 })); return sv }
  const item = (g, gi) => {
    const box = h('input', { type: 'checkbox', checked: state.layers.has(g.key) })
    box.addEventListener('change', () => { box.checked ? state.layers.add(g.key) : state.layers.delete(g.key); savePrefs(); drawScreen() })
    return h('label', { title: g.label }, box, pic(g.key), g.label, h('span', { class: 'n' }, n.get(gi) || 0))
  }
  const groups = INDEX.groups.map((g, gi) => ({ g, gi }))
  const doors = groups.filter(({ g }) => DOOR(g.key)), picks = groups.filter(({ g }) => !DOOR(g.key))
  $('#legend').replaceChildren(
    h('div', { class: 'head' }, 'Doors'), ...doors.map(({ g, gi }) => item(g, gi)),
    h('div', { class: 'head' }, 'Placed by the layout'), ...picks.map(({ g, gi }) => item(g, gi)),
    h('div', { class: 'sep' }),
    h('div', { class: 'key' }, pic('start'), 'start'), h('div', { class: 'key' }, pic('boss'), 'boss'),
    h('div', { class: 'key' }, h('i', { class: 'dotline' }), 'route, in the order a run enters the rooms'),
    h('div', { class: 'key' }, h('i', { style: `background:${ROOM.route};border:1px solid ${ROOM.routeRim}` }), 'rooms on the route'),
    h('div', { class: 'key' }, h('i', { style: `background:${ROOM.fill};border:1px solid ${ROOM.rim}` }), 'other rooms'))
}
function renderStrip(l) {
  const order = routeOrder(l)
  if (!order.length) return $('#strip').replaceChildren(h('div', { class: 'count' }, 'No route: this layout has no boss room and no key rooms.'))
  const viaDoor = (a, b) => l.l.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  $('#strip').replaceChildren(...order.map((i, k) => {
    const c = content(l, i)
    const placed = l.loc.filter(([room, gi]) => room === i && INDEX.groups[gi].key !== 'elites' && INDEX.groups[gi].key !== 'other').length
    const name = roomName(l, i)
    const prev = k ? order[k - 1] : null
    const sub = [c && c.f ? `${c.f} fight${c.f > 1 ? 's' : ''}` : '', placed ? `${placed} pickup${placed > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')
    return h('div', { class: `step${prev !== null && !viaDoor(prev, i) ? ' tele' : ''}`, 'data-i': i, title: name,
      onclick: () => focusRoom(i), onmouseenter: () => hot(i), onmouseleave: () => hot(null) },
    h('span', { class: 'k' }, `${k + 1}`), h('span', { class: 'nm' }, nick(name) || name.replace(/^(AF|SW|CD|CI|IC|UR)_/, '')), h('span', { class: 'sub' }, sub || roomType(l, i)))
  }))
}
function renderStats(l) {
  const k = l.k
  const row = (a, b) => h('div', { class: 'row' }, h('span', {}, a), h('span', {}, b))
  const head = [row('Rooms', fmt(k.rooms)), row('Main-path rooms', fmt(k.mainpath)), row('Rooms to boss', fmt(k.bossHops)), row('Metres to boss', fmt(k.bossMetres)),
    row('Route rooms', fmt(k.routeHops)), row('Route metres', fmt(k.routeMetres)),
    ...l.ex.map(([room, hops, m]) => row(`To ${roomName(l, room)}`, `${fmt(hops)} rooms, ${fmt(m)} m`))]
  const labels = INDEX.counts
  const pairs = labels.filter((c) => !c.key.endsWith('_max')).map((c) => {
    const lab = c.label.replace(', min', '')
    const max = c.key.endsWith('_min') ? c.key.replace('_min', '_max') : null
    const v = (src) => (max ? range(src[c.key], src[max]) : fmt(src[c.key]))
    return row(lab, `${v(k.route)} / ${v(k.layout)}`)
  })
  $('#stats').replaceChildren(...head, h('div', { class: 'head' }, 'On the route / in the whole layout'), ...pairs,
    l.via ? h('div', { class: 'other' }, `Route via: ${l.via}`) : null,
    k.routeOther ? h('div', { class: 'other' }, `On the route also: ${k.routeOther}`) : null)
}
function copy(text, btn) {
  const done = () => { const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = t), 1200) }
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => prompt('Copy:', text))
  else prompt('Copy:', text)
}
function renderTitle(l) {
  const biome = state.data.name
  const srk = `["${biome}"] = { ${l.s} },`
  const b1 = h('button', {}, 'Copy seed'), b2 = h('button', { title: srk }, 'Copy SpeedrunKit line'), b3 = h('button', {}, 'Copy link')
  b1.onclick = () => copy(String(l.s), b1)
  b2.onclick = () => copy(srk, b2)
  b3.onclick = () => copy(location.href, b3)
  $('#title').replaceChildren(h('span', { class: 'seed' }, l.s),
    h('span', { class: `badge${l.x ? ' def' : ''}` }, l.x ? 'SpeedrunKit default for its story state' : 'first visit'),
    h('span', { class: 'meta' }, `${biome} · ${l.t}${l.v ? ` (${l.v})` : ''} · file ${l.f} #${l.i} · state ${l.st}${l.sf ? ` (${l.sf})` : ''}`),
    h('span', { class: 'spacer' }), b1, b2, b3)
}

// ---- selection and navigation
function select(l, { push = true } = {}) {
  state.layout = l
  if (push) history.replaceState(null, '', `#b=${state.slug}&s=${l.s}`)
  renderTitle(l); drawMap(l); renderLegend(l); renderStrip(l); renderStats(l)
  for (const tr of document.querySelectorAll('#table tbody tr')) tr.classList.remove('sel')
  renderList()
}
function notice(text) {
  const el = $('#notice')
  el.textContent = text; el.hidden = !text
  if (text) setTimeout(() => { el.hidden = true }, 6000)
}
async function setBiome(slug, seed) {
  state.slug = slug
  for (const b of document.querySelectorAll('#biomes button')) b.classList.toggle('on', b.dataset.slug === slug)
  $('#table tbody').replaceChildren(h('tr', {}, h('td', { class: 'text' }, 'Loading…')))
  state.data = await loadBiome(slug)
  state.tree = []; state.treeFilter = false; state.stepFilter = null; state.auto = 0
  advanceTree(state.data.layouts.filter((l) => !l.x))
  state.shared = state.tree.length
  renderTree()
  let target = null
  if (seed !== undefined) {
    target = state.data.layouts.find((l) => l.s === seed) || null
    if (!target) notice(`Seed ${seed} isn't in the story list of ${state.data.name}.`)
    else if (target.x && state.scope === 'first') { state.scope = 'all'; $('#scope').value = 'all' }
  }
  renderList()
  select(target || visibleLayouts()[0] || state.data.layouts[0])
}
function findSeed(seed) {
  for (const b of INDEX.biomes) {
    const d = SRV.biomes[b.slug]
    if (d && d.layouts.some((l) => l.s === seed)) return b.slug
  }
  return null
}
async function goSeed(seed) {
  let slug = findSeed(seed)
  if (!slug) {
    for (const b of INDEX.biomes) { await loadBiome(b.slug); if (SRV.biomes[b.slug].layouts.some((l) => l.s === seed)) { slug = b.slug; break } }
  }
  if (!slug) return notice(`Seed ${seed} isn't in the story list of any biome.`)
  setBiome(slug, seed)
}
function tab(name) {
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === name)
  $('#list').hidden = name !== 'list'
  $('#tree').hidden = name !== 'tree'
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1))
  return { slug: p.get('b'), seed: p.get('s') ? Number(p.get('s')) : undefined }
}

function about() {
  const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text)
  const items = [
    ['Credits', ['Runners mapped these layouts by hand long before anything was computed. ',
      link('https://discord.com/users/640996958823120898', 'lawyerbodoh'), ' spent a week building a ',
      link('https://miro.com/app/board/uXjVH-hkfgI=/?share_link_id=129087451010', 'Miro board'),
      ' of the Overgrown Ruins route from in-game map crops: every room that can come next, step by step, each with a name. It is the inspiration for this page, and its route tree is that board generated from the game files. ',
      'Biome code names follow ', link('https://www.beneaththewaves.net/Projects/Returnal.html', 'Ben Lincoln\'s table'), '.']],
    ['What', `Every layout a run can get on its first visit to each biome (1,250), and for every other story state of biomes 1 to 6 the one layout SpeedrunKit gives it by default: the shortest route, or with none the most max-health pickups. Built ${INDEX.built} from the PC game files (build of 25 Apr 2023).`],
    ['Map', 'Rooms are drawn as the outline of their doors and pickup spots, not as the in-game map draws them: the real room shapes are not read yet. Lines link rooms through their doors; the amber line is the route, numbered in the order a run enters each room. A dashed amber line has no door: a teleporter, an eagle nest, or the Derelict Citadel judge room. Pieces joined only that way sit far apart in the world; they are drawn side by side, in route order. Up is the world\'s +X; ⟳ rotates.'],
    ['Route', 'From the start room to the boss, through the first-visit detours of Derelict Citadel (the tower climb, then the teleport to the bridge) and Abyssal Scar (the Delphic Visor first). Fractured Wastes layouts have no boss room: there the route is the shortest tour of the three key rooms, ending at the biome exit, which is an assumption. Metres are straight lines between room centres: a rough guide.'],
    ['Counts', 'Placed by the layout: exactly where the game puts them. In the room maps: per room, without positions. Room variants are rolled each run, so enemy spawn points and rooms with hazards are a range. Enemy drops and chest contents are not counted.'],
    ['Names', 'Silphium, Resin and the other pickup names are read from class names and not checked in game. "Clarity" (ColCur_Clarity) may be ether. Grapple spots are HookShotBonus locators. Room nicknames come from nicknames.js.'],
    ['Seed', 'On PC, SpeedrunKit fixes a biome\'s layout to a seed: copy the SpeedrunKit line into your set. The game\'s own HMQ.LevelGenCacheForcedSeed does the same for one load.'],
    ['Who', 'A fan-made tool, not affiliated with Housemarque or Sony Interactive Entertainment. Everything is drawn from data read out of the PC game files; no game art is used. Source and method: github.com/0-vortex/returnal-save-editor, research/rooms.'],
  ]
  $('#about-body').replaceChildren(h('dl', {}, items.flatMap(([t, d]) => [h('dt', {}, t), h('dd', {}, d)])))
  $('#about').showModal()
}

// ---- start
function init() {
  injectSymbols()
  $('#biomes').replaceChildren(...INDEX.biomes.map((b) => h('button', { 'data-slug': b.slug, title: `${b.firstVisits} first-visit layouts, ${b.defaults} story-state defaults`, onclick: () => setBiome(b.slug) }, b.name)))
  for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => tab(b.dataset.tab))
  $('#scope').addEventListener('change', (e) => { state.scope = e.target.value; renderList() })
  $('#where').addEventListener('change', (e) => { state.where = e.target.value; renderList() })
  $('#filter').addEventListener('input', (e) => { state.filter = e.target.value; renderList() })
  $('#find').addEventListener('submit', (e) => { e.preventDefault(); const v = Number($('#seed').value.trim()); if (Number.isFinite(v) && v > 0) goSeed(v) })
  $('#fit').addEventListener('click', () => fit())
  $('#route').addEventListener('click', () => fit('route'))
  $('#rotate').addEventListener('click', () => { state.rot = (state.rot + 1) % 4; savePrefs(); if (state.layout) { drawMap(state.layout) } })
  const lb = $('#labels')
  lb.classList.toggle('on', state.labels)
  lb.addEventListener('click', () => { state.labels = !state.labels; lb.classList.toggle('on', state.labels); savePrefs(); drawScreen() })
  $('#help').addEventListener('click', about)
  $('#credits').addEventListener('click', (e) => { e.preventDefault(); about() })
  const lg = $('#layers')
  const showLegend = () => { $('#legend').hidden = !state.legend; lg.classList.toggle('on', state.legend) }
  showLegend()
  lg.addEventListener('click', () => { state.legend = !state.legend; savePrefs(); showLegend() })
  window.addEventListener('hashchange', () => {
    const { slug, seed } = readHash()
    if (seed && state.layout && seed === state.layout.s) return
    if (slug && INDEX.biomes.some((b) => b.slug === slug)) setBiome(slug, seed)
    else if (seed) goSeed(seed)
  })
  const { slug, seed } = readHash()
  if (slug && INDEX.biomes.some((b) => b.slug === slug)) setBiome(slug, seed)
  else if (seed) goSeed(seed)
  else setBiome(INDEX.biomes[0].slug)
}
init()
