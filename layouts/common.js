// Returnal story layouts: what the list (index.html) and the map (map.html) share. Plain JS, no build step.
// Data: data/*.js (research/rooms/scripts/build-viewer.py) and nicknames.js.
'use strict'

const SRV = window.SRV
const INDEX = SRV.index

// A page that fails to start says so, instead of staying blank. The usual cause is a browser cache holding files of
// two versions (GitHub Pages lets browsers keep each file for ten minutes); the ?v= on every file prevents most.
function broken(why) {
  if (document.getElementById('broken') || !document.body) return
  const el = document.createElement('div')
  el.id = 'broken'
  el.textContent = `This page didn't load properly (${why}). Your browser may be mixing files of two versions from its cache: reload the page from the server (Safari: Option-Command-R; Chrome, Firefox: Shift-Command-R), or wait ten minutes.`
  document.body.prepend(el)
}
window.addEventListener('error', (e) => broken(e.message || 'a script failed'))
window.addEventListener('unhandledrejection', (e) => broken((e.reason && e.reason.message) || String(e.reason)))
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
function s(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, v)
  return el
}
function t(tag, attrs, text) { const el = s(tag, attrs); el.textContent = text; return el }
const nick = (name) => NICK[name] || ''
const named = (name) => (nick(name) ? `${nick(name)} · ${name}` : name)
const short = (name) => nick(name) || name.replace(/^(AF|SW|CD|CI|IC|UR)_/, '')
const fmt = (n) => (n === null || n === undefined ? '–' : Number(n).toLocaleString('en-GB'))
const range = (a, b) => (a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`)

function injectSymbols() {
  const defs = Object.entries(SYMBOLS).map(([k, [body]]) => `<symbol id="g-${k}" viewBox="-6 -6 12 12" overflow="visible">${body}</symbol>`).join('')
  const holder = document.createElement('div')
  holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>`
  document.body.prepend(holder.firstChild)
}
const use = (key, x, y, size) => s('use', { href: `#g-${key}`, x: x - size / 2, y: y - size / 2, width: size, height: size })
/** A pictogram as a small inline svg, for the legend and the list's column heads. */
function pic(key, size = 16) {
  const sv = s('svg', { class: 'pic', viewBox: '-7 -7 14 14', width: size, height: size, 'aria-hidden': 'true' })
  sv.append(s('use', { href: `#g-${key}`, x: -6, y: -6, width: 12, height: 12 }))
  return sv
}

// ---- recognising rooms: a colour per room kind, lighter where higher, and a card per room drawn the same way up
const KINDS = [
  ['start', 'start', '#e8c547'], ['story', 'story and tutorial', '#7f9a5a'], ['corridor', 'corridor', '#3f6f86'],
  ['room', 'main room', '#2f8478'], ['lockdown', 'locks down', '#b4583c'], ['reward', 'reward', '#8a63c9'],
  ['shop', 'shop', '#c9952f'], ['preboss', 'pre-boss', '#d0762e'], ['boss', 'boss', '#d8424f'], ['exit', 'biome exit', '#4a86d4'],
]
const KIND_COLOUR = Object.fromEntries(KINDS.map(([k, , c]) => [k, c]))
const STORY_TYPES = new Set(['Introduction', 'Prologue', 'PrologueTest', 'Story', 'StoryChurch', 'Tutorial', 'MoodInteract'])
const CORRIDOR_TYPES = new Set(['Tiny', 'Corridor', 'ForestConnector', 'StoryCorridor'])
/** A room's kind from its type, name, lockdown and role in the layout (start, boss, exit), for its colour. */
function kindOf(type, name, lk, role = '') {
  if (role === 'start' || type === 'Start') return 'start'
  if (role === 'boss' || type === 'Boss' || type === 'JudgeBoss') return 'boss'
  if (role === 'exit' || type === 'BiomeExit' || /_Exit/.test(name)) return 'exit'
  if (type === 'PreBoss') return 'preboss'
  if (type === 'Shop' || /Shop/i.test(name)) return 'shop'
  if (/reward|resurrect|altar/i.test(type || '') || /_Reward|_Altar/i.test(name)) return 'reward'
  if (lk === 'every' || lk === 'arena' || lk === 'seen') return 'lockdown'
  if (CORRIDOR_TYPES.has(type) || /Connector|Corridor/i.test(name)) return 'corridor'
  if (STORY_TYPES.has(type)) return 'story'
  return 'room'
}
/** A colour mixed with white by t (0 to 1). */
function mix(hex, t) {
  const v = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
  return `#${v.map((x) => Math.round(x + (255 - x) * t).toString(16).padStart(2, '0')).join('')}`
}
/** A floor's fill: its kind's colour, lighter where higher (share 0 to 1), or a middle tone for a floor at one height. */
const shade = (kind, share) => mix(KIND_COLOUR[kind], share === null || share === undefined ? 0.12 : 0.05 + 0.5 * share)
/** A shape of the data ([1, label?, loop...] or [3, label?, [share %, loop...]...]) as [{ share, loops }]. */
function bandsOf(sh, label = true) {
  const rest = sh.slice(label ? 2 : 1)
  return sh[0] === 3 ? rest.map((b) => ({ share: b[0] / 100, loops: b.slice(1) })) : [{ share: null, loops: rest }]
}
/** A room card: the floor in room space (decimetres), the same way up in every layout (up is the room's +X, as the
 * map), in its kind's colour by height; doors are [['in' | 'out', [x, y] in room-space centimetres]]. */
function cardSvg(bands, kind, doors = [], w = 132, h = 96) {
  const P = (x, y) => [y, -x]
  const pts = []
  for (const b of bands) for (const lp of b.loops) for (let k = 0; k < lp.length; k += 2) pts.push(P(lp[k] * 10, lp[k + 1] * 10))
  for (const [, q] of doors) pts.push(P(q[0], q[1]))
  if (!pts.length) return `<svg width="${w}" height="${h}"><text x="${w / 2}" y="${h / 2}" fill="#6c8784" font-size="10" text-anchor="middle">no map mesh</text></svg>`
  let x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]))
  const pad = 0.07 * Math.max(x1 - x0, y1 - y0, 1)
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
  const sc = Math.min(w / (x1 - x0), h / (y1 - y0))
  const ox = (w - (x1 - x0) * sc) / 2, oy = (h - (y1 - y0) * sc) / 2
  const F = (x, y) => { const [a, b] = P(x, y); return [ox + (a - x0) * sc, oy + (b - y0) * sc] }
  const out = [`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">`]
  const rim = mix(KIND_COLOUR[kind], 0.6)
  for (const b of bands) {
    const d = b.loops.map((lp) => { const s = []; for (let k = 0; k < lp.length; k += 2) { const [x, y] = F(lp[k] * 10, lp[k + 1] * 10); s.push(`${x.toFixed(1)},${y.toFixed(1)}`) } return `M${s.join('L')}Z` }).join('')
    out.push(`<path d="${d}" fill="${shade(kind, b.share)}" fill-rule="evenodd" stroke="${rim}" stroke-width="1"/>`)
  }
  for (const [what, q] of doors) {
    const [x, y] = F(q[0], q[1])
    const c = what === 'in' ? '#7dffa8' : '#ffb547'
    out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="${c}" stroke="#071012" stroke-width="1.5"/>`)
  }
  out.push('</svg>')
  return out.join('')
}

// localStorage that never throws: with site data blocked (a private mode, 'block all cookies')
// the pages keep working for the visit and just don't remember
const storage = {
  get(key) { try { return localStorage.getItem(key) } catch { return null } },
  set(key, value) { try { localStorage.setItem(key, value) } catch { /* not remembered */ } },
}
const storedJson = (key) => { try { return JSON.parse(storage.get(key) || '{}') } catch { return {} } }

// a data script being loaded is loaded once: a second request for it gets the same promise
const loading = new Map()
function loadScript(src, ready) {
  if (ready()) return Promise.resolve(ready())
  if (!loading.has(src)) {
    loading.set(src, new Promise((resolve, reject) => {
      const el = document.createElement('script')
      el.src = src
      el.onload = () => (ready() ? resolve(ready()) : reject(new Error(`no data in ${src}`)))
      el.onerror = () => reject(new Error(`could not load ${src}`))
      document.head.append(el)
    }).finally(() => loading.delete(src)))
  }
  return loading.get(src)
}
const versioned = (path) => (INDEX.v ? `${path}?v=${INDEX.v}` : path)
const loadBiome = (slug) => loadScript(versioned(`data/${slug}.js`), () => SRV.biomes[slug])
const loadList = () => loadScript(versioned('data/list.js'), () => SRV.list)
const mapUrl = (slug, seed) => `map.html#b=${slug}&s=${seed}`

function copy(text, btn) {
  const done = () => { const was = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = was), 1200) }
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => prompt('Copy:', text))
  else prompt('Copy:', text)
}

function about() {
  const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text)
  const items = [
    ['Credits', ['Runners mapped these layouts by hand long before anything was computed. ',
      link('https://discord.com/users/640996958823120898', 'lawyerbodoh'), ' spent a week building a ',
      link('https://miro.com/app/board/uXjVH-hkfgI=/?share_link_id=129087451010', 'Miro board'),
      ' of the Overgrown Ruins route from in-game map crops: every room that can come next, step by step, each with a name. It is the inspiration for this page, and the route steps above the list are that board generated from the game files. ',
      'Biome code names follow ', link('https://www.beneaththewaves.net/Projects/Returnal.html', 'Ben Lincoln\'s table'), '.']],
    ['What', `Every layout of the story states a run plays: Overgrown Ruins\' tutorial (its first visit, 150) and true biome 1 (story state 100100000000, FirstPlay and ChaserIntro: the cycle after the tutorial, 150), and the first visit to each other biome (1,100). For every other story state of biomes 1 to 6, the one layout SpeedrunKit gives it by default: the shortest route, or with none the most max-health pickups. Built ${INDEX.built} from the PC game files (build of 25 Apr 2023).`],
    ['List', 'Filters, search, sort and route steps live in the page address: copy it to share a filtered list or keep it as a bookmark. The list also remembers your last filters. Every map opens in its own tab.'],
    ['Rooms', 'To recognise a room across layouts, each has a colour by kind (start, story and tutorial, corridor, main room, locks down, reward, shop, pre-boss, boss, biome exit), lighter where its floor is higher; rooms off the route are dimmed. The strip under a map shows the route as room cards, each room drawn the same way up in every layout, with the door the route comes in by (green) and the one it goes out by (amber); the Cards button switches it to names, on the map and in the list\'s route steps.'],
    ['Map', 'Rooms are drawn from each room\'s map mesh in the game files, seen from above: the ground the game builds its map from. The few rooms with no map mesh (the Derelict Citadel boss arena, Abyssal Scar\'s outer caverns) are drawn around their doors and pickups, with a dashed rim. The shapes are read from the files and not yet compared with the in-game map by players. The amber line is the route, numbered in the order a run enters each room. A dashed amber line has no door: a teleporter, an eagle nest, or the Derelict Citadel judge room. Pieces joined only that way sit far apart in the world; they are drawn side by side, in route order. Up is the world\'s +X; ⟳ rotates.'],
    ['Route', 'From the start room through every stop the boss door needs, as a runner gave them, in the cheapest allowed order. Overgrown Ruins, true biome 1: AF_Altar_00 before the xeno device at AF_Reward_opened, the melee sword at AF_ExitDesert_00, the item at AF_Reward_Sacrifice where the layout has one, then AF_Altar_BossKey_01. Derelict Citadel: the tower climb, then the teleport down to the bridge. Echoing Ruins: both key altars, then the boss. Fractured Wastes (no boss room): the three key rooms, then the door at IC_BiomeExit_00. Abyssal Scar: the Delphic Visor, then the boss key among its cubes, then the altar UR_Altar_BossKey_00 (a guess, not confirmed: about 2 km more on every route) and the boss. The tutorial and Crimson Wastes go straight to the boss. Routes use the teleporters where they save the walk, each counted as 60 m when choosing (5 to 10 s); a teleport is drawn as a dashed jump, and the metres are the ones walked. Derelict Citadel\'s central tower is marked fast or slow by its lower floor (CI_CentralTower_Floor_05 has 6 grapple hooks and a floater, Floor_06 has 1 and 1), a reading not yet checked in game; the route metres don\'t count its climb of about 220 m. Metres are straight lines between room centres: a rough guide.'],
    ['Score', 'The list ranks layouts by Score: metres walked, plus 60 m per teleport (5 to 10 s) and 250 m per expected lockdown (about 30 s at 8 m/s). Both weights are assumptions, not timed. Expected lockdowns adds each room of the route once at its chance of locking: 1 for a room that locks down, k/n for a room where k of n templates carry a lockdown, a rough figure since the game drops some templates before drawing.'],
    ['Counts', 'Lockdowns come from the reverse-engineering session\'s table, read in the game\'s code and not tried in game: a room locks only while a lockdown carrier is in it (an enemy modifier, a materializer, an arena wave tracker). Lockdowns are the rooms that lock on every first visit or when their arena starts; Maybe, the rooms where the encounter drawn decides. Overgrown Ruins\' relay rooms count as lockdowns because runners saw them lock every time. A cleared room stays cleared for the rest of the visit, so a room counts once. Placed by the layout: exactly where the game puts them. In the room maps: per room, without positions. Room variants are rolled each run, so enemy spawn points and rooms with hazards are a range. Enemy drops and chest contents are not counted.'],
    ['Names', 'Silphium, Resin and the other pickup names are read from class names and not checked in game. "Clarity" (ColCur_Clarity) may be ether. Grapple spots are HookShotBonus locators. Room nicknames come from nicknames.js.'],
    ['Seed', 'On PC, SpeedrunKit fixes a biome\'s layout to a seed: copy the SpeedrunKit line into your set. The game\'s own HMQ.LevelGenCacheForcedSeed does the same for one load.'],
    ['Who', 'A fan-made tool, not affiliated with Housemarque or Sony Interactive Entertainment. Everything is drawn from data read out of the PC game files; no game art is used. Source and method: github.com/0-vortex/returnal-save-editor, research/rooms.'],
  ]
  $('#about-body').replaceChildren(h('dl', {}, items.flatMap(([dt, dd]) => [h('dt', {}, dt), h('dd', {}, dd)])))
  $('#about').showModal()
}
