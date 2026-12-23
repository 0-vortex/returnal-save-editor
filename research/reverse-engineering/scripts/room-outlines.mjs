// Top-down outlines of every room, from the room info assets (Maps/Metadata/META_*.uasset). Reads files only.
//
//   node room-outlines.mjs READER.mjs CONTENT_DIR OUT.json [ROOM...]
//
// READER is the asset reader (uasset.mjs, `readPackage`); CONTENT_DIR is the unpacked Returnal/Content.
// With ROOM names (AF_Tiny_03) only those rooms are read.
//
// A room info asset (UAngenRoomInfo) holds, in the room's own space (the room level's coordinates, cm):
//   MinimapTriangles, ..Normals, ..Colors, ..Indices   the mesh the in-game map draws for the room
//   Triangles                                          the room volume, as triangles
// The minimap mesh has two vertex colours. Green vertices are the ground the map highlights (RE-113);
// the rest is structure. For each room this writes, seen from above:
//
//   floor       the area under the green triangles that are not near-vertical, all heights together
//   floorBands  the same per height band, when the ground has more than one (bands are split where
//               no ground lies for BAND_GAP cm of height)
//   structure   the area under the upward-facing triangles of the rest
//   volume      the room volume's outline, exact (the volume is a prism)
//
// An area is a list of loops; a loop is a closed list of [x, y]. Outer loops run counter-clockwise in
// (x, y), holes clockwise; fill with the even-odd rule. Draw x to the right and y downwards for an
// unmirrored view from above. Areas are unions: the triangles are drawn on a grid of CELL cm, the grid is
// traced and the stair-steps are smoothed to within TOLERANCE cm, so an outline is good to about CELL.

import { readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const CELL = 25; // cm
const TOLERANCE = 20; // cm
const BAND_GAP = 300; // cm
const MIN_AREA = { floor: 10000, structure: 40000 }; // cm2: 1 m2, 4 m2

function normalZ(a, b, c) {
  const nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y);
  const ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
  const nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const len = Math.hypot(nx, ny, nz);
  return len > 0 ? nz / len : 0;
}

const round = (x) => Math.round(x * 10) / 10;

// The union of the triangles' projections, as loops of [x, y].
function area(triangles, minArea) {
  if (!triangles.length) return [];
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const t of triangles) for (const v of t) {
    minx = Math.min(minx, v.x); maxx = Math.max(maxx, v.x); miny = Math.min(miny, v.y); maxy = Math.max(maxy, v.y);
  }
  minx = Math.floor(minx / CELL) * CELL - CELL;
  miny = Math.floor(miny / CELL) * CELL - CELL;
  const nx = Math.ceil((maxx - minx) / CELL) + 2, ny = Math.ceil((maxy - miny) / CELL) + 2;
  const grid = new Uint8Array(nx * ny);
  const mark = (x, y) => {
    const i = Math.floor((x - minx) / CELL), j = Math.floor((y - miny) / CELL);
    if (i >= 0 && j >= 0 && i < nx && j < ny) grid[j * nx + i] = 1;
  };
  for (const [a, b, c] of triangles) {
    // cells whose centre is inside the triangle
    const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
    const d = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (d !== 0) {
      const i0 = Math.max(0, Math.floor((x0 - minx) / CELL)), i1 = Math.min(nx - 1, Math.floor((x1 - minx) / CELL));
      const j0 = Math.max(0, Math.floor((y0 - miny) / CELL)), j1 = Math.min(ny - 1, Math.floor((y1 - miny) / CELL));
      for (let j = j0; j <= j1; j++) {
        const py = miny + (j + 0.5) * CELL;
        for (let i = i0; i <= i1; i++) {
          const px = minx + (i + 0.5) * CELL;
          const u = ((px - a.x) * (c.y - a.y) - (py - a.y) * (c.x - a.x)) / d;
          const w = ((b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x)) / d;
          if (u >= 0 && w >= 0 && u + w <= 1) grid[j * nx + i] = 1;
        }
      }
    }
    // and the cells its edges pass through, so that slivers stay connected
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (CELL / 2)));
      for (let s = 0; s <= steps; s++) mark(p.x + ((q.x - p.x) * s) / steps, p.y + ((q.y - p.y) * s) / steps);
    }
  }
  // boundary edges on the lattice, the filled side on the left
  const W = nx + 1;
  const next = new Map();
  const add = (i0, j0, i1, j1) => {
    const k = j0 * W + i0;
    if (!next.has(k)) next.set(k, []);
    next.get(k).push(j1 * W + i1);
  };
  const filled = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && grid[j * nx + i] === 1;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!grid[j * nx + i]) continue;
    if (!filled(i, j - 1)) add(i, j, i + 1, j);
    if (!filled(i + 1, j)) add(i + 1, j, i + 1, j + 1);
    if (!filled(i, j + 1)) add(i + 1, j + 1, i, j + 1);
    if (!filled(i - 1, j)) add(i, j + 1, i, j);
  }
  const loops = [];
  for (const start of [...next.keys()]) {
    while (next.get(start)?.length) {
      const keys = [start];
      let prev = -1, at = start;
      for (;;) {
        const out = next.get(at);
        if (!out || !out.length) break;
        let pick = out.length - 1;
        if (out.length > 1 && prev >= 0) {
          // where two outlines touch at a corner, turn left: the loops then do not cross
          const dx = (at % W) - (prev % W), dy = Math.floor(at / W) - Math.floor(prev / W);
          let best = -Infinity;
          for (let n = 0; n < out.length; n++) {
            const ex = (out[n] % W) - (at % W), ey = Math.floor(out[n] / W) - Math.floor(at / W);
            const turn = dx * ey - dy * ex;
            if (turn > best) { best = turn; pick = n; }
          }
        }
        const to = out.splice(pick, 1)[0];
        prev = at;
        at = to;
        if (at === start) break;
        keys.push(at);
      }
      if (at !== start || keys.length < 4) continue;
      const pts = keys.map((k) => [minx + (k % W) * CELL, miny + Math.floor(k / W) * CELL]);
      let a2 = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        a2 += p[0] * q[1] - q[0] * p[1];
      }
      if (Math.abs(a2 / 2) < minArea) continue;
      const simple = simplifyLoop(pts);
      if (simple.length >= 3) loops.push({ area: Math.round(Math.abs(a2 / 2)), hole: a2 < 0, points: simple.map((p) => [Math.round(p[0]), Math.round(p[1])]) });
    }
  }
  loops.sort((p, q) => q.area - p.area);
  return loops;
}

// Douglas-Peucker on a closed loop.
function simplifyLoop(pts) {
  let far = 0, best = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
    if (d > best) { best = d; far = i; }
  }
  const a = simplifyLine(pts.slice(0, far + 1));
  const b = simplifyLine([...pts.slice(far), pts[0]]);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

function simplifyLine(pts) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const [ax, ay] = pts[s], [bx, by] = pts[e];
    const len = Math.hypot(bx - ax, by - ay);
    let worst = 0, at = -1;
    for (let i = s + 1; i < e; i++) {
      const d = len > 0 ? Math.abs((bx - ax) * (pts[i][1] - ay) - (by - ay) * (pts[i][0] - ax)) / len : Math.hypot(pts[i][0] - ax, pts[i][1] - ay);
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > TOLERANCE && at > 0) {
      keep[at] = 1;
      stack.push([s, at], [at, e]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

// The room volume is a prism: its upward caps' outer edges are the outline, exactly.
function prismOutline(triangles) {
  const key = (v) => `${Math.round(v.x * 2)},${Math.round(v.y * 2)}`;
  const point = new Map(), edges = new Map();
  for (const tri of triangles) {
    const up = (tri[1].x - tri[0].x) * (tri[2].y - tri[0].y) - (tri[1].y - tri[0].y) * (tri[2].x - tri[0].x);
    const t = up > 0 ? tri : [tri[0], tri[2], tri[1]];
    const k = t.map(key);
    for (let i = 0; i < 3; i++) {
      point.set(k[i], t[i]);
      const e = `${k[i]}|${k[(i + 1) % 3]}`;
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
  }
  const next = new Map();
  for (const e of edges.keys()) {
    const [a, b] = e.split("|");
    if (!edges.has(`${b}|${a}`)) next.set(a, b);
  }
  const loops = [];
  const seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const pts = [];
    let at = start;
    while (at && !seen.has(at)) {
      seen.add(at);
      const p = point.get(at);
      pts.push([round(p.x), round(p.y)]);
      at = next.get(at);
    }
    if (at === start && pts.length >= 3) loops.push({ points: pts });
  }
  return loops;
}

function bands(triangles) {
  const z = triangles.map((t) => (t[0].z + t[1].z + t[2].z) / 3);
  const order = z.map((_, i) => i).sort((a, b) => z[a] - z[b]);
  const out = [];
  let cur = null;
  for (const i of order) {
    const lo = Math.min(triangles[i][0].z, triangles[i][1].z, triangles[i][2].z), hi = Math.max(triangles[i][0].z, triangles[i][1].z, triangles[i][2].z);
    if (!cur || lo - cur.zMax > BAND_GAP) {
      cur = { zMin: lo, zMax: hi, triangles: [] };
      out.push(cur);
    }
    cur.zMax = Math.max(cur.zMax, hi);
    cur.triangles.push(triangles[i]);
  }
  return out;
}

function listOf(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : value.items ?? [];
}

async function main() {
  const [reader, content, out, ...only] = process.argv.slice(2);
  if (!reader || !content || !out) {
    console.error("usage: node room-outlines.mjs READER.mjs CONTENT_DIR OUT.json [ROOM...]");
    process.exit(2);
  }
  const { readPackage } = await import(pathToFileURL(resolve(reader)).href);
  const dir = `${content}/Maps/Metadata`;
  const files = readdirSync(dir).filter((f) => /^META_.*\.uasset$/.test(f)).sort();
  const rooms = [];
  const failed = [];
  for (const file of files) {
    const meta = file.slice(0, -".uasset".length);
    const name = meta.replace(/^META_/, "");
    if (only.length && !only.includes(name)) continue;
    try {
      const { exports } = readPackage(`${dir}/${file}`, false);
      const info = exports.find((e) => e.className === "LevelGenRoomInfo");
      if (!info) continue;
      const P = Object.fromEntries(info.properties.map((p) => [p.name, p.value]));
      const pos = listOf(P.MinimapTriangles), col = listOf(P.MinimapTrianglesColors), idx = listOf(P.MinimapTrianglesIndices);
      const floor = [], structure = [];
      let green = 0;
      for (let i = 0; i + 2 < idx.length; i += 3) {
        const tri = [pos[idx[i]], pos[idx[i + 1]], pos[idx[i + 2]]];
        if (!tri[0] || !tri[1] || !tri[2]) continue;
        const nz = normalZ(...tri);
        const c = col[idx[i]];
        if (c && c.g > 128) {
          green++;
          if (Math.abs(nz) > 0.2) floor.push(tri);
        } else if (nz > 0.5) structure.push(tri);
      }
      const vol = listOf(P.Triangles);
      const caps = [];
      for (let i = 0; i + 2 < vol.length; i += 3) if (normalZ(vol[i], vol[i + 1], vol[i + 2]) > 0.5) caps.push([vol[i], vol[i + 1], vol[i + 2]]);
      let min = null, max = null;
      for (const v of [...pos, ...vol]) {
        if (!min) { min = { ...v }; max = { ...v }; }
        for (const k of ["x", "y", "z"]) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
      }
      const floorBands = bands(floor);
      rooms.push({
        meta,
        room: P.RoomName ?? name,
        map: P.StreamInfo?.props?.find((p) => p.name === "StreamName")?.value ?? null,
        minimapTriangles: Math.floor(idx.length / 3),
        greenTriangles: green,
        bounds: min ? [[round(min.x), round(min.y), round(min.z)], [round(max.x), round(max.y), round(max.z)]] : null,
        floor: area(floor, MIN_AREA.floor),
        floorBands: floorBands.length > 1 ? floorBands.map((b) => ({ zMin: round(b.zMin), zMax: round(b.zMax), loops: area(b.triangles, MIN_AREA.floor) })).filter((b) => b.loops.length) : [],
        structure: area(structure, MIN_AREA.structure),
        volume: prismOutline(caps),
      });
    } catch (e) {
      failed.push(`${meta}: ${e.message}`);
    }
  }
  writeFileSync(out, JSON.stringify({ unit: "cm, room space; x right and y down is the view from above", cell: CELL, tolerance: TOLERANCE, rooms }));
  const with_ = (k) => rooms.filter((r) => r[k].length).length;
  console.log(`${rooms.length} rooms; with a floor ${with_("floor")}, floor bands ${with_("floorBands")}, structure ${with_("structure")}, volume ${with_("volume")}; failed ${failed.length}`);
  for (const f of failed.slice(0, 10)) console.log("  failed", f);
}

main();
