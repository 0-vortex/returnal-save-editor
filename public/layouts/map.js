// Returnal story layouts: one layout's map, in its own tab (map.html#b=<biome>&s=<seed>). Data: data/<biome>.js.
'use strict'

// rooms: a colour per room kind (common.js KINDS), lighter where higher; rooms off the route dimmed
// lockdowns, from the reverse-engineering table (read in code) and the runners' play
const LOCK_SAYS = { every: 'locks down on every first visit', arena: 'locks down when its arena starts', seen: 'locks down (seen in play; the code reading has it draw)', drawn: 'may lock down: the encounter drawn decides' }
const LOCK_SHORT = { every: 'locks down', arena: 'arena lockdown', seen: 'locks down', drawn: 'may lock down' }

const saved = JSON.parse(localStorage.getItem('srv-prefs') || '{}')
const state = {
  slug: null, data: null, layout: null,
  layers: new Set(saved.layers || INDEX.groups.map((g) => g.key).filter((k) => k !== 'other')),
  rot: saved.rot || 0, labels: saved.labels !== false, legend: saved.legend ?? window.innerWidth > 1300, side: saved.side ?? true,
  cards: saved.cards ?? true,
  view: { s: 1, tx: 0, ty: 0 },
}
const savePrefs = () => localStorage.setItem('srv-prefs', JSON.stringify({ layers: [...state.layers], rot: state.rot, labels: state.labels, legend: state.legend, side: state.side, cards: state.cards }))

const roomName = (l, i) => state.data.names[l.n[i]]
const roomType = (l, i) => state.data.types[l.n[i]]
const content = (l, i) => state.data.content[`${l.n[i]}|${l.st}`]
/** The route's rooms in the order a run first enters them. */
function routeOrder(l) {
  const seen = new Set()
  return l.r.filter((i) => (seen.has(i) ? false : (seen.add(i), true)))
}

// ---- geometry
const map = $('#map')
let geo = null // the layout's projected geometry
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
/** A rounded outline around a room's points: the hull of small circles around each point (rooms with no shape). */
function rounded(points, r) {
  const ring = []
  for (const [x, y] of points) for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; ring.push([x + r * Math.cos(a), y + r * Math.sin(a)]) }
  return hull(ring)
}
const signedArea = (p) => { let a = 0; for (let k = 0; k < p.length; k++) { const [x1, y1] = p[k], [x2, y2] = p[(k + 1) % p.length]; a += x1 * y2 - x2 * y1 } return a / 2 }
function buildGeo(l) {
  const D = state.data
  const origin = l.g.map((g) => project(g))
  const doors = l.l.map(([a, b, x, y]) => ({ a, b, p: project([x, y]) }))
  const pts = origin.map(() => [])
  for (const d of doors) { pts[d.a].push(d.p); pts[d.b].push(d.p) }
  for (const [room, , , x, y] of l.loc) pts[room].push(project([x, y]))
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
  const rooms = l.n.map((id, i) => {
    const [x, y, z, c, sn] = l.g[i]
    // room space to world: world = local × M, a turn about Z (RE-113); shapes are in decimetres
    const toMap = (lx, ly) => project([lx * c - ly * sn + x, lx * sn + ly * c + y])
    const sh = D.shapes[id]
    let bands, kind, label
    if (sh) {
      kind = 1
      label = toMap(sh[1][0] * 10, sh[1][1] * 10)
      bands = bandsOf(sh).map((b) => ({ share: b.share, loops: b.loops.map((flat) => { const out = []; for (let k = 0; k < flat.length; k += 2) out.push(toMap(flat[k] * 10, flat[k + 1] * 10)); return out }) }))
    } else {
      // no shape: pad the room's doors and pickups, as before the shapes were read
      const p = pts[i].length ? pts[i] : [origin[i]]
      let span = 0
      for (const a of p) for (const b of p) span = Math.max(span, Math.hypot(a[0] - b[0], a[1] - b[1]))
      kind = 0
      bands = [{ share: null, loops: [rounded(p, Math.min(2200, Math.max(700, (p.length <= 2 ? 0.32 : 0.12) * span)))] }]
      label = [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]
    }
    const rl = role(i)
    return { i, c: label, bands, loops: bands.flatMap((b) => b.loops), kind, z, role: rl, walk: D.walk[id] === 1,
      rk: kindOf(roomType(l, i), roomName(l, i), (content(l, i) || {}).lk, rl) }
  })
  // Pieces that no door connects (teleporters, eagle nests, the judge room) sit far apart in the world; a run jumps
  // between them. Draw each next to the one before, in route order, so the map stays readable.
  const comp = l.n.map(() => -1)
  const adj = l.n.map(() => [])
  for (const d of doors) { adj[d.a].push(d.b); adj[d.b].push(d.a) }
  let nc = 0
  for (const s0 of [l.a, ...routeOrder(l), ...l.n.map((_, i) => i)]) {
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
    for (const lp of r.loops) for (const [x, y] of lp) { bx[0] = Math.min(bx[0], x); bx[1] = Math.min(bx[1], y); bx[2] = Math.max(bx[2], x); bx[3] = Math.max(bx[3], y) }
  }
  const shift = Array.from({ length: nc }, () => [0, 0])
  let right = box[0][2]
  const midY = (box[0][1] + box[0][3]) / 2
  for (let k = 1; k < nc; k++) {
    const bx = box[k]
    if (!Number.isFinite(bx[0])) continue
    shift[k] = [right + 6000 - bx[0], midY - (bx[1] + bx[3]) / 2]
    right += 6000 + (bx[2] - bx[0])
  }
  const move = (p, k) => [p[0] + shift[k][0], p[1] + shift[k][1]]
  for (const r of rooms) {
    const k = comp[r.i]
    r.c = move(r.c, k)
    r.bands = r.bands.map((b) => ({ share: b.share, loops: b.loops.map((lp) => lp.map((p) => move(p, k))) }))
    r.loops = r.bands.flatMap((b) => b.loops)
    const xs = r.loops.flatMap((lp) => lp.map((p) => p[0])), ys = r.loops.flatMap((lp) => lp.map((p) => p[1]))
    r.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    r.area = Math.abs(r.loops.reduce((a, lp) => a + signedArea(lp), 0))
  }
  for (const d of doors) d.p = move(d.p, comp[d.a])
  const offset = l.n.map((_, i) => shift[comp[i]])
  const grow = (bs, pad) => (bs.length ? [Math.min(...bs.map((b) => b[0])) - pad, Math.min(...bs.map((b) => b[1])) - pad, Math.max(...bs.map((b) => b[2])) + pad, Math.max(...bs.map((b) => b[3])) + pad] : null)
  const bounds = grow(rooms.filter((r) => r.walk).map((r) => r.box), 1500)
  const routeBounds = grow([...new Set(l.r)].map((i) => rooms[i].box), 2500)
  return { l, rooms, doors, offset, routeBounds, bounds }
}

// ---- drawing
function fit(which) {
  if (!geo) return
  const W = map.clientWidth, H = map.clientHeight
  const [x0, y0, x1, y1] = (which === 'route' && geo.routeBounds) || geo.bounds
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
const pathOf = (loops) => loops.map((lp) => `M${lp.map((p) => `${Math.round(p[0])},${Math.round(p[1])}`).join('L')}Z`).join('')
function drawMap(l) {
  geo = buildGeo(l)
  map.replaceChildren()
  map.setAttribute('viewBox', `0 0 ${map.clientWidth} ${map.clientHeight}`)
  const defs = s('defs')
  worldG = s('g')
  screenG = s('g')
  map.append(defs, worldG, screenG)
  const roomG = s('g')
  const routeG = s('g', { fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })
  worldG.append(roomG, routeG)
  // big rooms first, so smaller ones stay on top; lower rooms first
  const routeSet = new Set(l.r)
  for (const r of geo.rooms.filter((q) => q.walk).sort((x, y) => y.area - x.area || x.z - y.z)) {
    const onRoute = routeSet.has(r.i) || r.i === l.a || r.i === l.b
    const real = r.kind === 1
    const g = s('g', { class: 'room', 'data-i': r.i, opacity: (onRoute ? 1 : 0.55) * (!real && r.area > 3.6e7 ? 0.6 : 1) })
    // a colour per room kind, lighter where the floor is higher
    for (const b of r.bands) g.append(s('path', { d: pathOf(b.loops), fill: shade(r.rk, b.share), 'fill-rule': 'evenodd', 'fill-opacity': real ? 0.95 : 0.7 }))
    g.append(s('path', { class: 'rim', d: pathOf(r.loops), fill: 'none', stroke: mix(KIND_COLOUR[r.rk], onRoute ? 0.75 : 0.55), 'stroke-width': onRoute ? 1.6 : 1, 'stroke-opacity': onRoute ? 0.95 : 0.7, 'stroke-dasharray': real ? null : '5 4', 'vector-effect': 'non-scaling-stroke' }))
    g.addEventListener('pointerenter', (e) => showRoomTip(r, e))
    g.addEventListener('pointermove', moveTip)
    g.addEventListener('pointerleave', hideTip)
    g.addEventListener('click', () => { if (!lastDragMoved) focusRoom(r.i) })
    roomG.append(g)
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
      if (!r.walk) continue
      const span = Math.max(r.box[2] - r.box[0], r.box[3] - r.box[1]) * state.view.s
      if (span < 90) continue
      const [x, y] = toScreen(r.c)
      screenG.append(t('text', { class: 'lbl', x, y: y - 16, 'text-anchor': 'middle' }, short(roomName(l, r.i))))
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
  // half the old close-up (180 m across the view, not 90), and never so close that the room leaves the screen
  const [x0, y0, x1, y1] = r.box
  const whole = Math.min(W / Math.max((x1 - x0) * 1.3, 1), H / Math.max((y1 - y0) * 1.3, 1))
  const sc = Math.min(Math.min(W, H) / 18000, whole)
  state.view = { s: sc, tx: W / 2 - ((x0 + x1) / 2) * sc, ty: H / 2 - ((y0 + y1) / 2) * sc }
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
let lastDragMoved = false
map.addEventListener('pointerdown', (e) => { e.preventDefault(); drag = { x: e.clientX, y: e.clientY, tx: state.view.tx, ty: state.view.ty, moved: false }; map.classList.add('dragging'); map.setPointerCapture(e.pointerId) })
map.addEventListener('pointermove', (e) => { if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3) drag.moved = true; state.view.tx = drag.tx + e.clientX - drag.x; state.view.ty = drag.ty + e.clientY - drag.y; applyView() })
map.addEventListener('pointerup', () => { lastDragMoved = !!(drag && drag.moved); drag = null; map.classList.remove('dragging'); window.getSelection()?.removeAllRanges() })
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
    if (c.lk) bits.push(LOCK_SAYS[c.lk] + (c.lk === 'drawn' && c.lt ? ` (${c.lt})` : ''))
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
  const step = routeOrder(l).indexOf(r.i)
  const sh = state.data.shapes[l.n[r.i]]
  const card = sh ? h('div', { class: 'tipcard' }) : null
  if (card) card.innerHTML = cardSvg(bandsOf(sh), r.rk, [], 150, 104)
  showTip(e, [
    card,
    h('h4', {}, nick(name) || name), nick(name) ? h('div', { class: 'dim' }, name) : null,
    h('div', { class: 'dim' }, `${roomType(l, r.i) || 'room'} · room ${r.i}${step >= 0 ? ` · route step ${step + 1}` : ''} · height ${fmt(Math.round(r.z / 100))} m`),
    r.kind === 1 ? null : h('div', { class: 'dim' }, 'No map mesh: drawn around its doors and pickups.'),
    ...roomLines(l, r.i),
  ])
}

// ---- legend, strip, details, title
function renderLegend(l) {
  const n = new Map()
  for (const [, gi] of l.loc) n.set(gi, (n.get(gi) || 0) + 1)
  const item = (g, gi) => {
    const box = h('input', { type: 'checkbox', checked: state.layers.has(g.key) })
    box.addEventListener('change', () => { box.checked ? state.layers.add(g.key) : state.layers.delete(g.key); savePrefs(); drawScreen() })
    return h('label', { title: g.label }, box, pic(g.key), g.label, h('span', { class: 'n' }, n.get(gi) || 0))
  }
  const groups = INDEX.groups.map((g, gi) => ({ g, gi }))
  $('#legend').replaceChildren(
    h('div', { class: 'head' }, 'Doors'), ...groups.filter(({ g }) => DOOR(g.key)).map(({ g, gi }) => item(g, gi)),
    h('div', { class: 'head' }, 'Placed by the layout'), ...groups.filter(({ g }) => !DOOR(g.key)).map(({ g, gi }) => item(g, gi)),
    h('div', { class: 'sep' }),
    h('div', { class: 'key' }, pic('start'), 'start'), h('div', { class: 'key' }, pic('boss'), 'boss'),
    h('div', { class: 'key' }, h('i', { class: 'dotline' }), 'route, in the order a run enters the rooms'),
    h('div', { class: 'head' }, 'Rooms'),
    ...KINDS.map(([k, label]) => h('div', { class: 'kindkey' }, h('i', { style: `background:${shade(k, null)};border:1px solid ${mix(KIND_COLOUR[k], 0.6)}` }), label)),
    h('div', { class: 'key' }, h('span', { class: 'heightkey' }, ...[0, 0.33, 0.66, 1].map((t) => h('i', { style: `background:${shade('room', t)}` }))), 'lighter where the floor is higher'),
    h('div', { class: 'key' }, 'rooms off the route are dimmed'),
    h('div', { class: 'key' }, h('i', { style: `background:${shade('room', null)}b0;border:1px dashed ${mix(KIND_COLOUR.room, 0.6)}` }), 'no map mesh: drawn around its doors and pickups'))
}
function renderStrip(l) {
  const order = routeOrder(l)
  if (!order.length) return $('#strip').replaceChildren(h('div', { class: 'count' }, 'No route: this layout has no boss room and no key rooms.'))
  const viaDoor = (a, b) => l.l.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  $('#strip').replaceChildren(...order.map((i, k) => {
    const c = content(l, i)
    const placed = l.loc.filter(([room, gi]) => room === i && INDEX.groups[gi].key !== 'elites' && INDEX.groups[gi].key !== 'other' && !DOOR(INDEX.groups[gi].key)).length
    const name = roomName(l, i)
    const prev = k ? order[k - 1] : null
    const sub = [c && c.lk ? LOCK_SHORT[c.lk] : '', placed ? `${placed} pickup${placed > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')
    const el = h('div', { class: `step${prev !== null && !viaDoor(prev, i) ? ' tele' : ''}${state.cards ? ' card' : ''}`, 'data-i': i, title: named(name),
      onclick: () => focusRoom(i), onmouseenter: () => hot(i), onmouseleave: () => hot(null) },
    h('span', { class: 'k' }, `${k + 1}`), state.cards ? h('span', { class: 'pic' }) : null, h('span', { class: 'nm' }, short(name)), h('span', { class: 'sub' }, sub || roomType(l, i)))
    if (state.cards) {
      // the room the same way up in every layout, with the door the route comes in by and the one it leaves by
      const doors = []
      if (k) { const d = doorBetween(l, order[k - 1], i); if (d) doors.push(['in', toRoom(l, i, d)]) }
      if (k + 1 < order.length) { const d = doorBetween(l, i, order[k + 1]); if (d) doors.push(['out', toRoom(l, i, d)]) }
      const sh = state.data.shapes[l.n[i]]
      el.querySelector('.pic').innerHTML = cardSvg(sh ? bandsOf(sh) : [], geo.rooms[i].rk, doors, 132, 92)
    }
    return el
  }))
}
/** Where the door between two rooms is (world x, y), or null. */
function doorBetween(l, a, b) {
  const d = l.l.find(([x, y]) => (x === a && y === b) || (x === b && y === a))
  return d ? [d[2], d[3]] : null
}
/** A world point in a room's own space (the inverse of its turn). */
function toRoom(l, i, [wx, wy]) {
  const [x, y, , c, sn] = l.g[i]
  const dx = wx - x, dy = wy - y
  return [dx * c + dy * sn, -dx * sn + dy * c]
}
function renderStats(l) {
  const k = l.k
  const row = (a, b) => h('div', { class: 'row' }, h('span', {}, a), h('span', {}, b))
  const head = [row('Score', fmt(k.score)), row('Route rooms', fmt(k.routeHops)), row('Route metres', fmt(k.routeMetres)),
    row('Teleports', fmt(k.teleports)), row('Expected lockdowns', (k.lockdownsExpected ?? 0).toFixed(2)), row('Rooms to boss', fmt(k.bossHops)), row('Metres to boss', fmt(k.bossMetres)),
    row('Rooms', fmt(k.rooms)), row('Main-path rooms', fmt(k.mainpath)),
    ...l.ex.map(([room, hops, m]) => row(`To ${short(roomName(l, room))}`, `${fmt(hops)} rooms, ${fmt(m)} m`))]
  const pairs = INDEX.counts.filter((c) => !c.key.endsWith('_max')).map((c) => {
    const max = c.key.endsWith('_min') ? c.key.replace('_min', '_max') : null
    const v = (src) => (max ? range(src[c.key], src[max]) : fmt(src[c.key]))
    return row(c.label.replace(', min', ''), `${v(k.route)} / ${v(k.layout)}`)
  })
  const tw = l.tw
  const tower = tw ? [h('div', { class: 'head' }, 'Central tower'),
    row('Kind', tw.k ? `${tw.k} (unchecked)` : '–'),
    ...tw.f.map((f) => { const c = state.data.content[`${state.data.names.indexOf(f)}|${l.st}`]; return row('Floor', `${short(f)}${c && c.lk ? ` · ${LOCK_SHORT[c.lk]}` : ''}`) }),
    tw.z ? row('Its doors', `${fmt(Math.round(tw.z[0] / 100))}–${fmt(Math.round(tw.z[1] / 100))} m up`) : null,
    tw.z ? row('Rise', `${fmt(Math.round((tw.z[1] - tw.z[0]) / 100))} m`) : null,
    h('div', { class: 'other' }, 'Fast or slow is read from the lower floor: CI_CentralTower_Floor_05 has 6 grapple hooks and a floater, Floor_06 has 1 and 1. Not checked in game. The climb\'s rooms count with the route\'s; route metres don\'t count the climb.')] : []
  $('#stats').replaceChildren(...[...head, ...tower, h('div', { class: 'head' }, 'On the route / in the whole layout'), ...pairs,
    l.via ? h('div', { class: 'other' }, `Route via: ${l.via}`) : null,
    k.routeOther ? h('div', { class: 'other' }, `On the route also: ${k.routeOther}`) : null].filter(Boolean))
}
function renderTitle(l) {
  const biome = state.data.name
  const srk = `["${biome}"] = { ${l.s} },`
  const b1 = h('button', {}, 'Copy seed'), b2 = h('button', { title: srk }, 'Copy SpeedrunKit line'), b3 = h('button', {}, 'Copy link')
  b1.onclick = () => copy(String(l.s), b1)
  b2.onclick = () => copy(srk, b2)
  b3.onclick = () => copy(location.href, b3)
  $('#title').replaceChildren(h('span', { class: 'seed' }, l.s),
    h('span', { class: `badge${l.x ? ' def' : ''}` }, { tutorial: 'tutorial', true1: 'true biome 1', first: 'first visit', other: 'SpeedrunKit default for its story state' }[l.c] || 'first visit'),
    h('span', { class: 'meta' }, `${biome} · ${l.t}${l.v ? ` (${l.v})` : ''} · file ${l.f} #${l.i} · state ${l.st}${l.sf ? ` (${l.sf})` : ''}`),
    h('span', { class: 'spacer' }), b1, b2, b3)
  document.title = `${l.s} · ${biome} · Returnal story layouts`
}

// ---- opening a layout
function fail(text) {
  $('#title').replaceChildren(h('span', { class: 'meta' }, text), ' ', h('a', { href: 'index.html' }, 'Back to the list'))
  map.replaceChildren()
  geo = null
  for (const id of ['#strip', '#stats', '#legend']) $(id).replaceChildren()
  document.title = 'Returnal story layouts'
}
async function openFromHash() {
  const p = new URLSearchParams(location.hash.slice(1))
  const seed = Number(p.get('s'))
  let slug = p.get('b')
  if (!Number.isFinite(seed) || seed <= 0) return fail('No seed in this address.')
  try {
    if (!slug || !INDEX.biomes.some((b) => b.slug === slug)) {
      const list = await loadList()
      const hit = list.layouts.find((x) => x.s === seed)
      if (!hit) return fail(`Seed ${seed} isn't in the story list of any biome.`)
      slug = list.biomes[hit.b].slug
    }
    $('#title').replaceChildren(h('span', { class: 'meta' }, 'Loading…'))
    state.slug = slug
    state.data = await loadBiome(slug)
  } catch (err) {
    return fail(String(err.message || err))
  }
  if (!state.data.shapes || !state.data.layouts.every((x) => x.c)) return fail('This layout\'s data is from another version of the page. Reload the page from the server (Safari: Option-Command-R), or wait ten minutes.')
  const l = state.data.layouts.find((x) => x.s === seed)
  if (!l) return fail(`Seed ${seed} isn't in the story list of ${state.data.name}.`)
  state.layout = l
  renderTitle(l); drawMap(l); renderLegend(l); renderStrip(l); renderStats(l)
}

function init() {
  injectSymbols()
  $('#fit').addEventListener('click', () => fit())
  $('#route').addEventListener('click', () => fit('route'))
  $('#rotate').addEventListener('click', () => { state.rot = (state.rot + 1) % 4; savePrefs(); if (state.layout) drawMap(state.layout) })
  const lb = $('#labels')
  lb.classList.toggle('on', state.labels)
  lb.addEventListener('click', () => { state.labels = !state.labels; lb.classList.toggle('on', state.labels); savePrefs(); drawScreen() })
  const lg = $('#layers')
  const showLegend = () => { $('#legend').hidden = !state.legend; lg.classList.toggle('on', state.legend) }
  showLegend()
  lg.addEventListener('click', () => { state.legend = !state.legend; savePrefs(); showLegend() })
  const cb = $('#cards')
  const showCards = () => { cb.classList.toggle('on', state.cards); cb.textContent = state.cards ? 'Cards' : 'Names'; document.body.classList.toggle('cards', state.cards) }
  showCards()
  cb.addEventListener('click', () => { state.cards = !state.cards; savePrefs(); showCards(); if (state.layout) renderStrip(state.layout) })
  const dt = $('#details')
  const showSide = () => { document.body.classList.toggle('noside', !state.side); dt.classList.toggle('on', state.side) }
  showSide()
  dt.addEventListener('click', () => { state.side = !state.side; savePrefs(); showSide() })
  $('#help').addEventListener('click', about)
  window.addEventListener('hashchange', openFromHash)
  openFromHash()
}
init()
