// Returnal Tower of Sisyphus layouts: what the Tower list (tower.html) and the Tower map (tower-map.html) share.
// The runners' ratings live in this browser only (localStorage); they leave it as text, copied for Discord.
'use strict'

const TOWER_KEY = 'srv-tower-ratings'
// a room or a room type: '' (no rating), 'fast', 'slow', or 'x' (excluded: layouts with it on the climb are hidden)
const RATINGS = [['', 'unrated'], ['fast', 'fast'], ['slow', 'slow'], ['x', 'exclude']]
const RATE_WEIGHT = { fast: -1, slow: 1 }
const PHASE_LABEL = { p1: 'phase 1', p2: 'phase 2', p3: 'phase 3 and later' }
const shortTT = (n) => (NICK[n] ? NICK[n] : n.replace(/^TT_/, ''))

function emptyRatings() { return { rooms: {}, types: {}, marks: {}, notes: {} } }
function loadRatings() {
  try { return { ...emptyRatings(), ...JSON.parse(localStorage.getItem(TOWER_KEY) || '{}') } } catch { return emptyRatings() }
}
function saveRatings(r) { localStorage.setItem(TOWER_KEY, JSON.stringify(r)) }
/** A room's rating: its own, else its type's. */
const roomRating = (r, name, type) => r.rooms[name] || r.types[type] || ''
const layoutKey = (chunk, index) => `${chunk}#${index}`
/** A layout's rating score from its climb's rooms: fast −1, slow +1 each (lower is better); null when one is excluded. */
function scoreOf(r, names, types) {
  let score = 0
  for (let k = 0; k < names.length; k++) {
    const v = roomRating(r, names[k], types[k])
    if (v === 'x') return null
    score += RATE_WEIGHT[v] || 0
  }
  return score
}

/** The runners' ratings as text to paste in Discord, and back. */
function ratingsText(r) {
  const by = (obj, v) => Object.keys(obj).filter((k) => obj[k] === v).sort()
  const lines = [`Tower ratings (Returnal layout viewer, ${new Date().toLocaleDateString('en-CA')})`]
  for (const [v, label] of [['x', 'excluded'], ['slow', 'slow'], ['fast', 'fast']]) {
    const rooms = by(r.rooms, v), types = by(r.types, v)
    if (types.length) lines.push(`types ${label}: ${types.join(', ')}`)
    if (rooms.length) lines.push(`rooms ${label}: ${rooms.join(', ')}`)
  }
  for (const [v, label] of [['pick', 'picks'], ['reject', 'rejects']]) {
    const keys = Object.keys(r.marks).filter((k) => r.marks[k] === v).sort()
    if (keys.length) lines.push(`${label}: ${keys.join(', ')}`)
  }
  for (const [k, note] of Object.entries(r.notes)) if (note) lines.push(`note ${k}: ${note}`)
  return lines.length > 1 ? lines.join('\n') : `${lines[0]}\n(no ratings yet)`
}
function parseRatings(text) {
  const r = emptyRatings()
  const label = { excluded: 'x', slow: 'slow', fast: 'fast' }
  for (const line of String(text).split(/\r?\n/)) {
    let m = line.match(/^\s*(types|rooms) (excluded|slow|fast):\s*(.+)$/i)
    if (m) {
      for (const n of m[3].split(',').map((x) => x.trim()).filter(Boolean)) r[m[1].toLowerCase()][n] = label[m[2].toLowerCase()]
      continue
    }
    m = line.match(/^\s*(picks|rejects):\s*(.+)$/i)
    if (m) {
      for (const k of m[2].split(',').map((x) => x.trim()).filter(Boolean)) r.marks[k] = m[1].toLowerCase() === 'picks' ? 'pick' : 'reject'
      continue
    }
    m = line.match(/^\s*note ([^:]+#\d+):\s*(.+)$/i)
    if (m) r.notes[m[1].trim()] = m[2].trim()
  }
  return r
}
/** Adds imported ratings to the browser's: what was imported wins where both rate the same thing. */
function mergeRatings(into, add) {
  for (const k of ['rooms', 'types', 'marks', 'notes']) Object.assign(into[k], add[k])
  return into
}

/** A layout as a Discord message: what a runner sees, then the data we need to find and force it again. */
function layoutText({ phase, chunk, seed, index, file, folder, variant, templates, names, route, side, climb, counts, score, mark, note, url }) {
  const climbNames = route.map((k) => shortTT(names[k]))
  const lines = [
    `Tower ${PHASE_LABEL[phase] || phase} · seed ${seed}${score === null || score === undefined ? '' : ` · rating ${score > 0 ? '+' : ''}${score}`}${mark ? ` · ${mark}` : ''}${note ? ` · ${note}` : ''}`,
    `${route.length} rooms, ${fmt(climb)} m up: ${climbNames.join(' › ')}`,
    `data: ${chunk.split('-')[0]} folder ${folder} variant ${variant} (${templates}) · file ${file} #${index}` +
      ` · climb rooms ${route.join(',')}${side.length ? ` · side rooms ${side.map((k) => `${k}:${shortTT(names[k])}`).join(', ')}` : ''}` +
      `${counts ? ` · ${counts}` : ''}`,
  ]
  if (url) lines.push(url)
  return lines.join('\n')
}
const towerMapUrl = (chunk, index) => `tower-map.html#c=${encodeURIComponent(chunk)}&i=${index}`
const absolute = (rel) => new URL(rel, location.href).href

function towerAbout() {
  const items = [
    ['What', `Every layout of the Tower of Sisyphus in the PC game files: 27,912 layouts from three generators. Phase 1 and phase 2 have their own; phase 3's layouts are used for every phase from 3 on (RE-P026, read in code). Each phase is one layout, ended by its boss room's elevator. The game's own folders split them by two flag digits that aren't matched to the game's flags yet, so the list shows the folder as it is: most layouts sit in folder 10. Built ${(SRV.tower && SRV.tower.built) || INDEX.built} from the PC game files (build of 25 Apr 2023).`],
    ['Climb', 'Phase 1\'s rooms link door to door from TT_Bottom_00 to the boss. In phases 2 and 3 every door is registered on the hub TT_Cavern_00, so the climb is the main-path rooms by height, from the start to the boss. Side rooms are the layout\'s rooms off that climb. Metres up are the boss room\'s height over the start room: it varies only in phase 1, where the rooms chain door to door.'],
    ['Slots', 'A phase\'s climbs share one skeleton of slots. Some always hold the same room; the others draw from a pool. Climb steps shows one phase\'s slots and the rooms each can hold: pick one to keep the layouts that have it there. The game\'s folders and templates aren\'t filters, because the slots show what they change: the Climax room is the midpoint template, and in phase 3 the starter room and the reward rooms are the starter and variety templates.'],
    ['SuperWeapon orb', 'The SuperWeapon room\'s orb decides which climbs a save loads: phase 1 by the first visit\'s orb, phases 2 and 3 by the third visit\'s. Once it\'s shot, that room is gone from the phase\'s climbs; the room can be left without shooting it, so a save can keep it. The list opens on the climbs after the orb is shot, and switches to those before. A forced layout has to come from the climbs the save\'s orbs select (RE-P042, RE-P043, read in the game\'s code). The developer trailer\'s short climbs aren\'t listed.'],
    ['Ratings', 'Rate a room or a whole room type as fast, slow or excluded. A layout\'s rating is its climb\'s slow rooms minus its fast ones (lower is better); a layout with an excluded room on its climb is hidden. A room\'s own rating wins over its type\'s. Mark layouts as picks or rejects. Ratings stay in this browser only: Copy my ratings gives them as text for Discord, and Import reads such text back, so a group can pool what it found.'],
    ['Discord', 'Copy for Discord gives a layout as three lines: what a runner sees, then the data needed to find it in the files and force it later (generator, folder, variant, file and index, the climb\'s room numbers, the side rooms).'],
    ['Not yet', 'Forcing a Tower layout in game, as SpeedrunKit does for story biomes, needs the Tower\'s reverse engineering to finish. Shops, items and weapon drops are rolled in play and aren\'t part of a layout.'],
    ['Who', 'A fan-made tool, not affiliated with Housemarque or Sony Interactive Entertainment. Everything is drawn from data read out of the PC game files; no game art is used. Source: github.com/0-vortex/returnal-save-editor, research/rooms.'],
  ]
  $('#about-body').replaceChildren(h('dl', {}, items.flatMap(([dt, dd]) => [h('dt', {}, dt), h('dd', {}, dd)])))
  $('#about').showModal()
}
