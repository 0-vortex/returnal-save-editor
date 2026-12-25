// Returnal Tower of Sisyphus layouts: one layout, seen from the side. The Tower's rooms are stacked almost on one
// spot and rise up to about 2 km, so a top view would pile them up: here the climb is a column of room cards from the start
// room (bottom) to the boss (top), each room's floor seen from above with what the layout places in it, side rooms
// beside the climb. Data: data/tower/<file>.js (research/rooms/scripts/build-viewer.py --tower).
'use strict'

const CARD_W = 200, CARD_H = 128, GAP = 26, LANE = 240, PAD = 18
const state = { data: null, layout: null, chunk: '', room: -1 }
let R = loadRatings()
const svg = $('#climb')
const tip = $('#tip')

const roomName = (l, i) => state.data.names[l.n[i]]
const roomType = (l, i) => state.data.types[l.n[i]]
const walkable = (l, i) => state.data.walk[l.n[i]] === 1
const contentOf = (l, i) => state.data.content[`${l.n[i]}|${l.st}`]
const metresUp = (l, i) => Math.round((l.g[i][2] - l.g[l.a][2]) / 100)
const markKey = () => layoutKey(state.chunk, state.layout.i)

/** World centimetres to room space (the room turns about Z only: world = local × [c s; −s c]). */
function toRoom(l, i, x, y) {
  const [rx, ry, , c, s] = l.g[i]
  const dx = x - rx, dy = y - ry
  return [dx * c + dy * s, -dx * s + dy * c]
}
/** One room as a card at (x0, y0): its floor from above (up is the room's +X), lighter where higher, and its pickups. */
function drawCard(l, i, x0, y0, role) {
  const g = s('g', { class: `troom${state.room === i ? ' hot' : ''}`, 'data-i': i, transform: `translate(${x0},${y0})` })
  const name = roomName(l, i), type = roomType(l, i)
  const c = contentOf(l, i)
  const kind = kindOf(type, name, c && c.lk, role)
  const rating = roomRating(R, name, type)
  const sh = state.data.shapes[l.n[i]]
  const bands = sh ? bandsOf(sh) : []
  const P = (x, y) => [y, -x]
  const locs = l.loc.filter((o) => o[0] === i)
  const pts = []
  for (const b of bands) for (const lp of b.loops) for (let k = 0; k < lp.length; k += 2) pts.push(P(lp[k] * 10, lp[k + 1] * 10))
  const lp = locs.map((o) => toRoom(l, i, o[3], o[4]))
  if (!pts.length) for (const q of lp) pts.push(P(q[0], q[1]))
  g.append(s('rect', { class: 'tbox', x: 0, y: 0, width: CARD_W, height: CARD_H, rx: 6, fill: '#0c1a1d', stroke: rating === 'x' ? '#ff6b6b' : rating === 'slow' ? '#f0a35c' : rating === 'fast' ? '#4be38d' : '#1d3a3f', 'stroke-width': rating ? 2 : 1 }))
  const inner = { x: 10, y: 34, w: CARD_W - 18, h: CARD_H - 42 }
  if (pts.length) {
    let x0b = Math.min(...pts.map((p) => p[0])), x1b = Math.max(...pts.map((p) => p[0])), y0b = Math.min(...pts.map((p) => p[1])), y1b = Math.max(...pts.map((p) => p[1]))
    const pad = 0.06 * Math.max(x1b - x0b, y1b - y0b, 1)
    x0b -= pad; y0b -= pad; x1b += pad; y1b += pad
    const sc = Math.min(inner.w / (x1b - x0b), inner.h / (y1b - y0b))
    const ox = inner.x + (inner.w - (x1b - x0b) * sc) / 2, oy = inner.y + (inner.h - (y1b - y0b) * sc) / 2
    const F = (x, y) => { const [a, b] = P(x, y); return [ox + (a - x0b) * sc, oy + (b - y0b) * sc] }
    const rim = mix(KIND_COLOUR[kind], 0.6)
    for (const b of bands) {
      const d = b.loops.map((loop) => { const q = []; for (let k = 0; k < loop.length; k += 2) { const [x, y] = F(loop[k] * 10, loop[k + 1] * 10); q.push(`${x.toFixed(1)},${y.toFixed(1)}`) } return `M${q.join('L')}Z` }).join('')
      g.append(s('path', { d, fill: shade(kind, b.share), 'fill-rule': 'evenodd', stroke: rim, 'stroke-width': 1 }))
    }
    if (!bands.length) g.append(s('rect', { x: inner.x, y: inner.y, width: inner.w, height: inner.h, fill: 'none', stroke: rim, 'stroke-dasharray': '4 3' }))
    locs.forEach((o, k) => {
      const key = INDEX.groups[o[1]].key
      if (key === 'other' || DOOR(key)) return
      const [x, y] = F(lp[k][0], lp[k][1])
      g.append(use(key, x, y, 13))
    })
  } else {
    g.append(t('text', { x: CARD_W / 2, y: CARD_H / 2 + 6, 'text-anchor': 'middle', fill: '#6c8784', 'font-size': 10 }, 'no map mesh'))
  }
  g.append(s('rect', { x: 0, y: 0, width: 5, height: CARD_H, rx: 2, fill: KIND_COLOUR[kind] }))
  g.append(t('text', { class: 'tname', x: 12, y: 15 }, `${shortTT(name)}`))
  g.append(t('text', { class: 'ttype', x: 12, y: 28 }, `${type} · ${fmt(metresUp(l, i))} m up`))
  if (rating) g.append(t('text', { class: `trate r-${rating}`, x: CARD_W - 8, y: CARD_H - 6, 'text-anchor': 'end' }, { fast: 'fast', slow: 'slow', x: 'excluded' }[rating]))
  g.addEventListener('mouseenter', (e) => showTip(e, l, i))
  g.addEventListener('mousemove', moveTip)
  g.addEventListener('mouseleave', () => { tip.hidden = true })
  g.addEventListener('click', () => { state.room = i; draw(); renderRoom() })
  return g
}

/** The climb from the start (bottom) to the boss (top), side rooms in a lane beside the climb room nearest in height. */
function draw() {
  const l = state.layout
  const climb = [...new Set(l.r)]
  const side = l.n.map((_, i) => i).filter((i) => walkable(l, i) && !climb.includes(i))
  const height = climb.length * (CARD_H + GAP) + PAD * 2
  const yOf = (step) => PAD + (climb.length - 1 - step) * (CARD_H + GAP)
  const at = new Map(climb.map((i, k) => [i, { x: PAD + 44, y: yOf(k), step: k }]))
  // a side room goes beside the room it links to (a climb room, or a side room already placed),
  // else beside the climb room nearest in height: in the first lane right of its partner that is
  // free at that height, so no two cards share a spot
  const taken = new Map() // card top -> lanes' x in use there
  const take = (x, y) => { if (!taken.has(y)) taken.set(y, new Set()); taken.get(y).add(x) }
  for (const i of climb) take(at.get(i).x, at.get(i).y)
  for (const i of side.sort((a, b) => l.g[a][2] - l.g[b][2])) {
    const link = l.l.find(([a, b]) => (a === i && at.has(b) && b !== l.a) || (b === i && at.has(a) && a !== l.a))
    const partner = link ? (link[0] === i ? link[1] : link[0]) : climb.reduce((best, k) => (Math.abs(l.g[k][2] - l.g[i][2]) < Math.abs(l.g[best][2] - l.g[i][2]) ? k : best), climb[0])
    const p = at.get(partner)
    let x = p.x + LANE
    while (taken.get(p.y)?.has(x)) x += LANE
    take(x, p.y)
    at.set(i, { x, y: p.y, side: partner })
  }
  const width = Math.max(...[...at.values()].map((q) => q.x)) + CARD_W + PAD
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  svg.setAttribute('width', width)
  svg.setAttribute('height', height)
  svg.replaceChildren()
  // the climb's line and step numbers, then the side rooms' links
  for (let k = 1; k < climb.length; k++) {
    const a = at.get(climb[k - 1]), b = at.get(climb[k])
    svg.append(s('line', { x1: a.x + 20, y1: a.y, x2: b.x + 20, y2: b.y + CARD_H, stroke: '#ffb547', 'stroke-width': 3, 'stroke-linecap': 'round' }))
  }
  climb.forEach((i, k) => {
    const p = at.get(i)
    svg.append(s('circle', { cx: PAD + 18, cy: p.y + CARD_H / 2, r: 11, fill: '#ffb547' }))
    svg.append(t('text', { class: 'stepno', x: PAD + 18, y: p.y + CARD_H / 2 + 4, 'text-anchor': 'middle' }, String(k + 1)))
  })
  for (const i of side) {
    const p = at.get(i), q = at.get(p.side)
    svg.append(s('line', { x1: q.x + CARD_W, y1: q.y + CARD_H / 2, x2: p.x, y2: p.y + CARD_H / 2, stroke: '#7f9c99', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }))
  }
  for (const [i, p] of at) svg.append(drawCard(l, i, p.x, p.y, i === l.a ? 'start' : i === l.b ? 'boss' : ''))
}

function roomLines(l, i) {
  const c = contentOf(l, i)
  const out = []
  if (c) {
    if (c.lk) out.push(`Locks down: ${c.lk}${c.lt ? ` (${c.lt})` : ''}`)
    if (c.e && c.e.length) out.push(`Enemy spawn points: ${range(c.e[0], c.e[1])}`)
    if (c.h && c.h.length && c.h[1]) out.push(`Hazards: ${range(c.h[0], c.h[1])}`)
    const fixed = Object.entries(c.p || {}).map(([k, n]) => `${n} ${(INDEX.groups.find((g) => g.key === k) || { label: k }).label}`)
    if (fixed.length) out.push(`In the room map: ${fixed.join(', ')}`)
  }
  const placed = new Map()
  for (const o of l.loc) if (o[0] === i) placed.set(o[1], (placed.get(o[1]) || 0) + 1)
  if (placed.size) out.push(`Placed by the layout: ${[...placed].map(([gi, n]) => `${n} ${INDEX.groups[gi].label}`).join(', ')}`)
  return out
}
function showTip(e, l, i) {
  tip.replaceChildren(h('h4', {}, named(roomName(l, i))), h('div', { class: 'dim' }, `${roomType(l, i)} · room ${i} · ${fmt(metresUp(l, i))} m up`), ...roomLines(l, i).map((x) => h('div', {}, x)))
  tip.hidden = false
  moveTip(e)
}
function moveTip(e) {
  const box = $('#climbwrap').getBoundingClientRect()
  tip.style.left = `${Math.min(e.clientX - box.left + 14, box.width - 320)}px`
  tip.style.top = `${e.clientY - box.top + $('#climbwrap').scrollTop + 14}px`
}

// ---- the side panel: your marks, the room you clicked, the numbers
function setRating(name, v, what = 'rooms') { if (v) R[what][name] = v; else delete R[what][name]; saveRatings(R); draw(); renderAll() }
function ratingButtons(current, onpick, label) {
  return h('span', { class: 'rates', role: 'group', 'aria-label': label },
    RATINGS.map(([v, text]) => h('button', { class: `rate r-${v || 'none'}${current === v ? ' on' : ''}`, title: `${label}: ${text}`, onclick: () => onpick(v) }, { '': '–', fast: 'fast', slow: 'slow', x: '✕' }[v])))
}
function climbNames(l) { return [...new Set(l.r)] }
function renderMine() {
  const l = state.layout
  const k = markKey()
  const mark = R.marks[k] || ''
  const names = climbNames(l).map((i) => roomName(l, i)), types = climbNames(l).map((i) => roomType(l, i))
  const score = scoreOf(R, names, types)
  const mk = (v, label) => h('button', { class: `rate${mark === v ? ' on' : ''}`, onclick: () => { if (mark === v) delete R.marks[k]; else R.marks[k] = v; saveRatings(R); renderAll() } }, label)
  const note = h('input', { type: 'text', placeholder: 'A note for this layout', value: R.notes[k] || '', 'aria-label': 'Note' })
  note.addEventListener('change', () => { if (note.value.trim()) R.notes[k] = note.value.trim(); else delete R.notes[k]; saveRatings(R) })
  $('#mine').replaceChildren(h('div', { class: 'head' }, 'Your marks'),
    h('div', { class: 'row' }, h('span', {}, 'This layout'), h('span', { class: 'rates' }, mk('pick', '★ pick'), mk('reject', '✕ reject'))),
    h('div', { class: 'row' }, h('span', {}, 'Rating of its climb'), h('span', {}, score === null ? 'has an excluded room' : `${score > 0 ? '+' : ''}${score}`)),
    note)
}
function renderRoom() {
  const l = state.layout, i = state.room
  if (i < 0) { $('#room').replaceChildren(h('div', { class: 'other' }, 'Click a room to rate it.')); return }
  const name = roomName(l, i), type = roomType(l, i)
  $('#room').replaceChildren(h('div', { class: 'head' }, named(name)),
    h('div', { class: 'row' }, h('span', {}, 'This room'), ratingButtons(R.rooms[name] || '', (v) => setRating(name, v), shortTT(name))),
    h('div', { class: 'row' }, h('span', {}, `Every ${type} room`), ratingButtons(R.types[type] || '', (v) => setRating(type, v, 'types'), `every ${type} room`)),
    ...roomLines(l, i).map((x) => h('div', { class: 'other' }, x)))
}
function countsText(src) {
  return INDEX.counts.filter((c) => !c.key.endsWith('_max') && !c.key.endsWith('_min') && src[c.key]).map((c) => `${src[c.key]} ${c.label}`).join(', ')
}
function renderStats() {
  const l = state.layout, k = l.k
  const row = (a, b) => h('div', { class: 'row' }, h('span', {}, a), h('span', {}, b))
  const types = {}
  for (const i of climbNames(l)) types[roomType(l, i)] = (types[roomType(l, i)] || 0) + 1
  $('#stats').replaceChildren(h('div', { class: 'head' }, 'The climb'),
    row('Rooms', fmt(climbNames(l).length)), row('Metres up', fmt(l.climb)),
    row('All rooms', fmt(k.rooms)),
    h('div', { class: 'head' }, 'Room types on the climb'),
    ...Object.entries(types).sort((a, b) => b[1] - a[1]).map(([tp, n]) => row(tp, fmt(n))),
    h('div', { class: 'head' }, 'On the climb / in the whole layout'),
    ...INDEX.counts.filter((c) => !c.key.endsWith('_max')).map((c) => {
      const max = c.key.endsWith('_min') ? c.key.replace('_min', '_max') : null
      const v = (src) => (max ? range(src[c.key], src[max]) : fmt(src[c.key]))
      return row(c.label.replace(', min', ''), `${v(k.route)} / ${v(k.layout)}`)
    }),
    l.via ? h('div', { class: 'other' }, `Climb: ${l.via}`) : null)
}
function discordText() {
  const l = state.layout
  const climb = climbNames(l)
  const side = l.n.map((_, i) => i).filter((i) => walkable(l, i) && !climb.includes(i))
  const names = l.n.map((_, i) => roomName(l, i))
  const score = scoreOf(R, climb.map((i) => names[i]), climb.map((i) => roomType(l, i)))
  return layoutText({ phase: state.chunk.split('-')[0], chunk: state.chunk, seed: l.s, index: l.i, file: l.f, folder: l.st, variant: l.v, templates: l.t,
    names, route: climb, side, climb: l.climb,
    counts: countsText(l.k.route) ? `on the climb: ${countsText(l.k.route)}` : '', score, mark: R.marks[markKey()] || '', note: R.notes[markKey()] || '', url: absolute(towerMapUrl(state.chunk, l.i)) })
}
function renderTitle() {
  const l = state.layout
  const b1 = h('button', {}, 'Copy seed'), b2 = h('button', { title: 'What you see, then the data needed to find and force this layout later' }, 'Copy for Discord'), b3 = h('button', {}, 'Copy link')
  b1.onclick = () => copy(String(l.s), b1)
  b2.onclick = () => copy(discordText(), b2)
  b3.onclick = () => copy(location.href, b3)
  $('#title').replaceChildren(h('span', { class: 'seed' }, l.s), h('span', { class: 'badge' }, PHASE_LABEL[state.chunk.split('-')[0]]),
    h('span', { class: 'meta' }, `${l.t} · folder ${l.st} · file ${l.f} #${l.i}`), h('span', { class: 'spacer' }), b1, b2, b3)
  document.title = `${l.s} · Tower ${PHASE_LABEL[state.chunk.split('-')[0]]} · Returnal`
}
function renderAll() { renderMine(); renderRoom(); renderStats() }

function fail(text) {
  $('#title').replaceChildren(h('span', { class: 'meta' }, text), ' ', h('a', { href: 'tower.html' }, 'Back to the list'))
  svg.replaceChildren()
  for (const id of ['#mine', '#room', '#stats']) $(id).replaceChildren()
  // nothing shown: a rating made in another tab must not redraw the old layout
  state.layout = null
}
let opening = 0
async function open() {
  const p = new URLSearchParams(location.hash.slice(1))
  const chunk = p.get('c') || '', index = Number(p.get('i'))
  if (!/^p[123]-\w+-\w+-\d+$/.test(chunk) || !Number.isInteger(index)) return fail('No Tower layout in this address.')
  const mine = ++opening
  const key = `tower/${chunk}`
  // this tab keeps only the layout it shows (below): another one from the same file loads it again
  if (SRV.biomes[key] && !SRV.biomes[key].layouts.some((x) => x.i === index)) {
    delete SRV.biomes[key]
    document.querySelectorAll('script[src*="data/tower/"]').forEach((el) => { if (el.src.includes(`/${chunk}.js`)) el.remove() })
  }
  let data
  try {
    $('#title').replaceChildren(h('span', { class: 'meta' }, 'Loading…'))
    data = await loadScript(versioned(`data/tower/${chunk}.js`), () => SRV.biomes[key])
  } catch (err) { return mine === opening && fail(String(err.message || err)) }
  // the address changed while this file loaded: the newer open() draws its own layout, and this
  // file's 3,000 layouts don't stay (the one on show, if it is from this file, does)
  if (mine !== opening) {
    if (SRV.biomes[key] === data) {
      if (key === `tower/${state.chunk}`) SRV.biomes[key] = state.data
      else delete SRV.biomes[key]
    }
    return
  }
  const l = data.layouts.find((x) => x.i === index)
  if (!l) return fail(`Layout #${index} isn't in file ${chunk}.`)
  // a file holds up to 3,000 layouts (8.7 MB): keep its tables and this one, let the rest go
  SRV.biomes[key] = state.data = { ...data, layouts: [l] }
  for (const k of Object.keys(SRV.biomes)) if (k.startsWith('tower/') && k !== key) delete SRV.biomes[k]
  document.querySelectorAll('script[src*="data/tower/"]').forEach((el) => { if (!el.src.includes(`/${chunk}.js`)) el.remove() })
  state.chunk = chunk
  state.layout = l
  state.room = -1
  renderTitle(); draw(); renderAll()
}
function init() {
  injectSymbols()
  $('#help').addEventListener('click', towerAbout)
  window.addEventListener('hashchange', open)
  window.addEventListener('storage', (e) => { if (e.key === TOWER_KEY && state.layout) { R = loadRatings(); draw(); renderAll() } })
  open()
}
init()
