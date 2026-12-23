# Layout viewer: design

Approved by the user on 23 Dec 2026 ("build it but on a branch/locally first").

## Intent

Speedrunners pick and learn the layout of each biome. They spent a week building a Miro board by trial and error: for Overgrown Ruins, about 8 steps along the route, with 6–10 possible rooms at each step, each a crop of the in-game map with a nickname ("1.1 Whirlpool", "1.2 Elbow wave", "1.3 Headless torso", "1.4 Trident"). The data in `research/rooms` holds every layout exactly. The viewer gives them that board complete and exact, plus a map of any layout they play.

## Goals

- Show every story layout the runners play. That's all 1,250 first-visit layouts (`layouts.xlsx`), plus the SpeedrunKit default seed of every other story state of biomes 1–6. SpeedrunKit's rule is the shortest route; failing that, the most max-health pickups, then the most health; ties go to the lowest seed.
- **Layout list:** the numbers of `layouts.xlsx`, sortable and filterable, with seed search.
- **Route tree:** for a biome's first-visit layouts, step by step along the route, which room comes next and in how many layouts. Picking rooms narrows the list to the matching layouts.
- **Map of one layout:**
  - rooms, doors and links;
  - the route, numbered;
  - exact positions of everything the layout places, each kind a layer you can switch on and off: healing, max health, obolites, Clarity, calibrators, parasites, artifacts, consumables, weapons, keys, chests, malignant, elite spots and grapple spots;
  - hover details for each room (name, type, room-map counts);
  - a route strip: the rooms in order.
- Copy the seed and a SpeedrunKit line, and link to one layout by URL hash.
- A nickname table (room name → runners' name) that the page shows when it's filled in.

## Non-goals (this version)

- Room outlines like the in-game map, and the positions of what the room maps hold (enemy spawners, fixed pickups, hazards). Both need new reading of the room level assets, which the project rules reserve for the reverse-engineering session. Until then rooms are schematic shapes (the hull of their doors and pickup spots), and room-map content is shown as counts.
- All 295,659 story layouts: too large to ship. A later version in the editor could decode any layout from the user's own pak.
- Publishing: the page is built and checked locally on branch `layout-viewer`; nothing is pushed until the user says so.

## Anti-goals

- No game textures or other game art in the page: only our own drawings from coordinates.
- No claims beyond the data: names from class names stay marked as readings, and the Fractured Wastes key tour stays marked as an assumption.

## Approach

A static page with no build step: `research/rooms/viewer/` with `index.html`, `viewer.js`, `viewer.css`, and generated data, one script file per biome (loaded with a `<script>` tag, so it also works from `file://`).

1. `speedrun.ts` gains geometry: room transforms, used doors with their world positions, and the layout's locators with positions. It takes an optional list of extra seeds (the story-state defaults).
2. A shared Python module holds the room-content model of `build-layouts.py`. A new `build-viewer.py` writes the per-biome data and the defaults.
3. The page draws with SVG, with pan and zoom, layers, a list, the route tree and details. It's plain JavaScript.

Approaches considered: static SVG files per layout (no interaction, no route tree), and a React tab in the editor (couples to the main session's code; can come later and reuse the data). Picked: the standalone page.

## Left to the builder

The exact data format, the colours and icons, and how the route line is drawn between doors.

## Revision, 23 Dec 2026: a list and a map tab

The user, after trying the first version: "selecting a seed is incomplete, viewing a seed is incomplete; we ideally want it the other way around, have one list with filters reusable, then every visual map opens in a new tab and that's it". So the page split in two:

- **List (`index.html`):** one table of every layout, grouped by biome, with every count column. Search, number filters (column, ≥ ≤ =, value) and the route steps (the old route tree, now a filter per step) all live in the page address, so a filtered list is a link; the page also keeps the last one. A row opens its map in a new tab.
- **Map (`map.html#b=&s=`):** the map gets the window, with the numbers in a side panel and the route strip below. The tab title names the seed and biome, so many open tabs stay apart.
- **Room shapes:** each room's floor from its map mesh (RE-113), placed with the room's turn from the layout. Rooms with no map mesh are drawn around their doors and pickups, dashed.

My calls: biome chips select one biome (Shift- or Cmd-click adds more); route steps show only for one biome; a new sort column orders fewest rooms, metres and fights first and most pickups first.

Later the same day the user split biome 1: "the layout visualiser for biome 1 should actually have 2 categories, 1 for 0000000 (tutorial) and 1 for restarting at brute 100100000000 (true biome 1)". The list's chips became categories in run order: Overgrown Ruins: tutorial (`000000000000`), Overgrown Ruins: true biome 1 (`100100000000`, every layout of it), each other biome's first visit, and the other story states' SpeedrunKit defaults, grouped by biome. Route steps work on one category at a time. `layouts.xlsx` stays first visits only.

