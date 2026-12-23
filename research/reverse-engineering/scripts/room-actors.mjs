// Where the actors of each room's levels stand, in the room's own space. Reads files only.
//
//   node room-actors.mjs READER.mjs CONTENT_DIR ROOMS_META.json RULES.py OUT.tsv [ROOM...]
//
// READER is the asset reader (uasset.mjs, `readPackage`); CONTENT_DIR is the unpacked Returnal/Content;
// ROOMS_META.json is the rooms session's list (each room's name and map path); RULES.py is its build.py,
// whose CONTENT_RULES (class pattern, kind, label) decide which actors are written. With ROOM names only
// those rooms are read.
//
// A level belongs to a room when its file name is the room map's name, or starts with it and "_"
// (AF_Tiny_03_Hazards_A): the same rule as the rooms session's contents.ts. An actor is an export whose
// outer is the level's PersistentLevel. Its place is its root component's RelativeLocation, composed with
// the parents it is attached to. A room's sublevels are streamed with the room's own transform, so every
// level of a room shares one space, the space of the room info asset (RE-113).
//
// Columns: room, level, kind, label, class, name, x, y, z, yaw, note. x, y, z in cm; yaw in degrees.
// note is "no root" when the cooked actor has no root component left (door slots: their transforms are
// in the room info asset instead) and the row then has no numbers.

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (name.endsWith(".umap")) yield p;
  }
}

function readRules(file) {
  const text = readFileSync(file, "utf8");
  const start = text.indexOf("CONTENT_RULES = [");
  if (start < 0) throw new Error("no CONTENT_RULES in " + file);
  const block = text.slice(start, text.indexOf("\n]", start));
  const rules = [];
  for (const m of block.matchAll(/\(r'((?:[^'\\]|\\.)*)',\s*'([^']*)',\s*'([^']*)'\)/g)) rules.push({ re: new RegExp(m[1]), kind: m[2], label: m[3] });
  if (!rules.length) throw new Error("CONTENT_RULES could not be read");
  return rules;
}

const rad = Math.PI / 180;
const IDENTITY = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };

// A component's own transform as rows (the engine's FScaleRotationTranslationMatrix): point * m + t.
function local(props) {
  const get = (name) => props.find((p) => p.name === name)?.value;
  const loc = get("RelativeLocation") ?? { x: 0, y: 0, z: 0 };
  const rot = get("RelativeRotation") ?? { pitch: 0, yaw: 0, roll: 0 };
  const scale = get("RelativeScale3D") ?? { x: 1, y: 1, z: 1 };
  const sp = Math.sin(rot.pitch * rad), cp = Math.cos(rot.pitch * rad);
  const sy = Math.sin(rot.yaw * rad), cy = Math.cos(rot.yaw * rad);
  const sr = Math.sin(rot.roll * rad), cr = Math.cos(rot.roll * rad);
  const m = [
    cp * cy * scale.x, cp * sy * scale.x, sp * scale.x,
    (sr * sp * cy - cr * sy) * scale.y, (sr * sp * sy + cr * cy) * scale.y, -sr * cp * scale.y,
    -(cr * sp * cy + sr * sy) * scale.z, (cy * sr - cr * sp * sy) * scale.z, cr * cp * scale.z,
  ];
  return { m, t: [loc.x, loc.y, loc.z] };
}

// child then parent: point * c.m + c.t, then * p.m + p.t
function compose(c, p) {
  const m = new Array(9);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) m[r * 3 + k] = c.m[r * 3] * p.m[k] + c.m[r * 3 + 1] * p.m[3 + k] + c.m[r * 3 + 2] * p.m[6 + k];
  const t = [0, 1, 2].map((k) => c.t[0] * p.m[k] + c.t[1] * p.m[3 + k] + c.t[2] * p.m[6 + k] + p.t[k]);
  return { m, t };
}

async function main() {
  const [reader, content, metaFile, rulesFile, out, ...only] = process.argv.slice(2);
  if (!reader || !content || !metaFile || !rulesFile || !out) {
    console.error("usage: node room-actors.mjs READER.mjs CONTENT_DIR ROOMS_META.json RULES.py OUT.tsv [ROOM...]");
    process.exit(2);
  }
  const { readPackage } = await import(pathToFileURL(resolve(reader)).href);
  const rules = readRules(rulesFile);
  const meta = JSON.parse(readFileSync(metaFile, "utf8"));
  const byMap = new Map();
  for (const r of meta) if (r.map) byMap.set(r.map.slice(r.map.lastIndexOf("/") + 1).toLowerCase(), r.name);
  const rows = [["room", "level", "kind", "label", "class", "name", "x", "y", "z", "yaw", "note"].join("\t")];
  const failed = [];
  let levels = 0, parsed = 0, actors = 0;
  const started = Date.now();
  for (const dir of ["Maps", "HoudiniGenerated"]) {
    let files;
    try { files = [...walk(join(content, dir))]; } catch { continue; }
    for (const file of files) {
      const level = file.slice(file.lastIndexOf("/") + 1, -".umap".length);
      let room = byMap.get(level.toLowerCase());
      if (!room) {
        let best = "";
        for (const [m, r] of byMap) if (level.toLowerCase().startsWith(`${m}_`) && m.length > best.length) { best = m; room = r; }
      }
      if (!room || (only.length && !only.includes(room))) continue;
      levels++;
      // the class names a level uses are in its name table: skip the level when no rule can match
      const names = new Set(readFileSync(file).toString("latin1").match(/[A-Za-z][A-Za-z0-9_]{3,}/g) ?? []);
      if (![...names].some((n) => rules.some((r) => r.re.test(n)))) continue;
      try {
        const { pkg, exports } = readPackage(file, false);
        parsed++;
        const header = new Map(pkg.exports.map((h) => [h.path, h]));
        const byPath = new Map(exports.map((e) => [e.path, e]));
        const children = new Map();
        for (const h of pkg.exports) {
          if (!h.outerPath) continue;
          if (!children.has(h.outerPath)) children.set(h.outerPath, []);
          children.get(h.outerPath).push(h.path);
        }
        const world = (path, depth = 0) => {
          const comp = byPath.get(path);
          if (!comp) return null;
          const own = local(comp.properties);
          const parent = comp.properties.find((p) => p.name === "AttachParent")?.value;
          if (typeof parent !== "string" || depth > 8) return own;
          const up = world(parent, depth + 1);
          return up ? compose(own, up) : own;
        };
        for (const e of exports) {
          const h = header.get(e.path);
          if (!h?.outerPath || !/:PersistentLevel$/.test(h.outerPath)) continue;
          const rule = rules.find((r) => r.re.test(e.className));
          if (!rule) continue;
          const match = e.className.match(rule.re);
          const label = rule.label.replace("{0}", match?.[1] ?? "");
          let root = e.properties.find((p) => p.name === "RootComponent")?.value;
          if (typeof root !== "string") {
            // no root reference left: a scene component of the actor that hangs on nothing
            const own = (children.get(e.path) ?? []).map((p) => byPath.get(p)).filter((c) => c && c.properties.some((p) => p.name === "RelativeLocation") && typeof c.properties.find((p) => p.name === "AttachParent")?.value !== "string");
            root = (own.find((c) => /Root/i.test(c.name)) ?? (own.length === 1 ? own[0] : null))?.path;
          }
          const tr = typeof root === "string" ? world(root) : null;
          actors++;
          if (!tr) {
            rows.push([room, level, rule.kind, label, e.className, e.name, "", "", "", "", "no root"].join("\t"));
            continue;
          }
          const yaw = Math.atan2(tr.m[1], tr.m[0]) / rad;
          const f = (x) => (Math.round(x * 10) / 10).toString();
          rows.push([room, level, rule.kind, label, e.className, e.name, f(tr.t[0]), f(tr.t[1]), f(tr.t[2]), f(yaw), ""].join("\t"));
        }
      } catch (err) {
        failed.push(`${level}: ${err.message}`);
      }
      if (parsed % 100 === 0) console.error(`${parsed} levels read, ${actors} actors, ${Math.round((Date.now() - started) / 1000)} s`);
    }
  }
  writeFileSync(out, rows.join("\n") + "\n");
  console.log(`${levels} levels of ${byMap.size} rooms; ${parsed} read, ${actors} actors written; failed ${failed.length}`);
  for (const f of failed.slice(0, 10)) console.log("  failed", f);
}

main();
