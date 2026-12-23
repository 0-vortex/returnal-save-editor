# Layout viewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a static page, `research/rooms/viewer/`, that lists the story layouts runners play, builds the route tree, and draws any of them as a map.

**Architecture:** `speedrun.ts` decodes the layouts (now with geometry). `story-defaults.py` picks each story state's SpeedrunKit default. `speedrun_model.py` holds the room-content model shared with `build-layouts.py`. `build-viewer.py` writes one data script per biome. The page is plain JS + SVG.

**Tech Stack:** TypeScript run with tsx (layout decoding), Python 3 with openpyxl via `uv run --with openpyxl` (data), plain HTML/CSS/JS + SVG (page).

**Spec:** `docs/superpowers/specs/2026-12-23-layout-viewer-design.md`

## Global Constraints

- Layouts: all of each biome's first-visit folder (`AlienForest/000000000000`, `CrimsonDesert_TE/000`, `Citadel/0`, `Swamp/0`, `IceComplex/0`, `UnderwaterRuins/00`), plus one default per other story folder of these six generators, Challenge excluded.
- Default rule (SpeedrunKit `pick_default`): the shortest `route_m`; with no route, the most `max_hp`, then the most `health`; ties go to the lowest seed.
- No game textures or art in the page: drawings from coordinates only.
- Names from class names stay labelled as readings. The Fractured Wastes key tour stays labelled as an assumption.
- No build step for the page; data as `<script>` files, so it opens from `file://` too.
- Work on branch `layout-viewer` in `.claude/worktrees/layout-viewer`; no push.
- Inputs stay in the main checkout's git-ignored `.claude/tmp/2026-12-21-*` folders.

## Review Focus

- A seed in the URL hash that isn't in the data: the page says so and shows the list, without breaking.
- A layout without a route (no boss and no keys): map still draws; route strip says "no route".
- Rooms with fewer than three points (two doors, no pickups): they still get a visible shape (capsule or circle).
- A route-tree branch that leaves no layout: can't happen (branches come from data); the tree resets cleanly.
- Huge coordinates (±170,000 cm): fit-to-view on load and on layout change.

---

### Task 1: Geometry and extra seeds in `speedrun.ts`

**Files:** Modify `research/rooms/scripts/speedrun.ts`. Test: `research/rooms/scripts/test_viewer_data.py`.

**Interfaces:**
- Produces, per JSON line, besides the existing fields:
  - `geo.rooms: [x, y, z, yaw][]`, in cm and degrees, from the room matrix;
  - `geo.links: [from, to, x, y, z][]`, from `UsedDoors` world transforms;
  - `locators` entries as `[room, type, actor, x, y, z]`.
- CLI: `tsx speedrun.ts ROOT TYPES OUT [EXTRA.tsv]`, where EXTRA lines are `generator<TAB>folder<TAB>seed`. Each such layout is decoded and flagged `extra: true`.

- [ ] Test `first_visit_seed_1011824799`: route 21 hops, `route[0]` is the start, every route step is linked in `geo.links`, `len(geo.rooms) == len(rooms)`.
- [ ] Implement with `parseLayout(payload, true)`; yaw = `atan2(m[1], m[0])`.
- [ ] Run the test; the catalog comparison of the earlier check still shows 0 mismatches.

### Task 2: Story-state defaults

**Files:** Create `research/rooms/scripts/story-defaults.py` (`catalog → defaults.tsv`).

- [ ] Test: the defaults are AF `000000000000` → 1011824799, CW `000` → 2513707001, DC `0` → 1890367152, Swamp `0` → 11503626, FW `0` → 1108192972, AS `00` → 116114111 (SpeedrunKit README). The folder count equals SpeedrunKit's table.
- [ ] Implement `pick_default(rows) -> int` with the Global Constraints rule.

### Task 3: Shared room-content model

**Files:** Create `research/rooms/scripts/speedrun_model.py`. Modify `build-layouts.py` to import it.

**Interfaces:** `Model(meta_file, contents_file, selectors_file)` with `room(name, generator) -> (base, other, options)`, `tally(rec, rooms) -> (Counter, other_text)`, `GROUPS`, `COUNTS`.

- [ ] Rebuild `layouts.xlsx`: a cell-by-cell diff against the committed one shows 0 differences.

### Task 4: `build-viewer.py`

**Files:** Create `research/rooms/scripts/build-viewer.py`; writes `research/rooms/viewer/data/<slug>.js` and `data/index.js`.

**Interfaces:** `window.SRV.biomes[slug] = { name, rooms: [names], types: [types], groups: [keys], content: {room: counts}, layouts: [...] }`. Each layout holds the row numbers of the sheet, `geo`, `route`, `loc: [room, group, x, y, z, grapple]`, and `extra` for defaults.

- [ ] Test: Node evaluates every data file. The layout count is 1,250 first-visit plus the defaults of the other folders, and each first-visit layout's route rooms equal `layouts.xlsx`.

### Task 5: The page

**Files:** Create `research/rooms/viewer/index.html`, `viewer.js`, `viewer.css`, `nicknames.js`.

- [ ] Biome tabs; a list (sort and filter on the sheet's main columns, seed search); a route tree (steps, counts, pick to narrow); a map (pan, zoom, fit, layers with counts, numbered route, hover card); a route strip; copy buttons (seed; `["Biome"] = { seed }`); `#biome=…&seed=…`.
- [ ] Check in the built-in browser: hash load, tree narrowing to one layout, layer toggles, the Review Focus cases.

### Task 6: Document and commit

- [ ] README section "Layout viewer" (rebuild commands, what's schematic). Commit on `layout-viewer`.
