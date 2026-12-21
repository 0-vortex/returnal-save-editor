# Returnal rooms, combinations and links

[`rooms.xlsx`](rooms.xlsx) lists Returnal's rooms, which rooms each story state places together, and how the rooms connect through their doors. It covers the PC Steam build of 25 Apr 2023, read from the game files on 21 Dec 2026.

A biome run loads one of the pre-built layouts the game ships: 327,172 layouts in 2,379 files. The save names which one (`LayoutPath` and `LayoutSeed`, confirmed in game by experiments CS and CF in [`../cut-content/README.md`](../cut-content/README.md) §3). The layouts use 417 of the game's 497 room metadata files. The other 80 are test, debug or unused rooms.

## Sheets

| Sheet | One row per | Holds |
|---|---|---|
| Read me | topic | What the sheets hold, door names, biome names, confidence labels. |
| Rooms | room metadata file (497) | Biome, room, type, theme, map; how many layouts and story states place it, copies per layout, rooms from the start; doors and door types; max to place, room attributes. |
| Doors | door of a placed room (1,152) | Door type and attributes, local position and facing; how often it is used, closed, open or not listed. |
| Links | room + door → room + door (19,616) | Which room connects to which through which doors, and in how many layouts and story states. Kind `door` comes from the layout files. Kind `inferred` (7 rows) links pieces that no door connects (teleporters, eagle nests, the Derelict Citadel boss room) by room type and is untested. |
| Story states | layout folder (116) | The folder's story flags, its files and layouts, different room sets, rooms per layout, rooms to the boss, first-visit routes. |
| Rooms by state | story state + room (7,756) | The combinations: which rooms a story state places and in what share of its layouts. |
| Layout files | layout file (2,379) | Folder, variant, layouts, room ranges. |
| Rules | rule (11) | What limits the layouts a run can get, each with confidence and source. |

Door names: `D0`, `D1` … are the doors of the room's metadata file, in order. `X1`, `X2` … are doors found only in the layouts (`TT_Cavern_00`, `UR_Mainpath_Bottom_02`, `UR_Reward_Climb_00`), numbered by height.

## Where the data comes from

- **Layouts:** the 2,379 shipped `.biolayout` files, unpacked from pakchunk0 into `.claude/tmp/2026-12-21-layouts/unpacked/` (git-ignored). [`../cut-content/scripts/layouts.ts`](../cut-content/scripts/layouts.ts) decodes them.
- **Rooms and doors:** the 497 `META_*` room metadata files of pakchunk1_s6, unpacked into `.claude/tmp/2026-12-21-fmodel/unpacked/`. The asset session's package reader (`.claude/tmp/2026-12-21-fmodel/scripts/uasset.ts`, git-ignored) decodes them ([`../cut-content/fmodel-findings.md`](../cut-content/fmodel-findings.md), "How the assets were read").
- **Rooms to boss and first-visit routes:** the layout catalog `layouts.ts catalog` (`.claude/tmp/2026-12-21-layouts/catalog-shipped.tsv`). It agrees with `extract.ts` on every layout's room count.
- **Story flag names:** the reflected `<Biome>LevelGenInfo` structs of the Returnal DLL (`.claude/tmp/2026-12-21-layouts/levelgen-structs.json`).
- **Biome names:** Ben Lincoln's code-name table [reported](https://www.beneaththewaves.net/Projects/Returnal.html).

All numbers are values counted by the scripts; the workbook has no formulas.

## Rebuild

From the repo root, after unpacking the files as above:

```bash
node_modules/.bin/tsx research/rooms/scripts/meta.ts .claude/tmp/2026-12-21-fmodel/scripts/uasset.ts .claude/tmp/2026-12-21-fmodel/unpacked/pakchunk1_s6/Metadata .claude/tmp/2026-12-21-rooms/rooms-meta.json
```

```bash
for g in AlienForest Swamp CrimsonDesert_TE IceComplex Citadel UnderwaterRuins TimelessTower_Phase1 TimelessTower_Phase2 TimelessTower_Phase3 Nightmare; do node_modules/.bin/tsx research/rooms/scripts/extract.ts .claude/tmp/2026-12-21-layouts/unpacked/Returnal/Content/LevelGen $g .claude/tmp/2026-12-21-rooms/rooms-meta.json .claude/tmp/2026-12-21-rooms/out & done; wait
```

```bash
uv run --with openpyxl python research/rooms/scripts/build.py .claude/tmp/2026-12-21-rooms/rooms-meta.json .claude/tmp/2026-12-21-rooms/out .claude/tmp/2026-12-21-layouts/catalog-shipped.tsv .claude/tmp/2026-12-21-layouts/levelgen-structs.json research/rooms/rooms.xlsx
```

## Open

- **Unlocks beyond the story flags.** Xeno-glyphs, datacubes and other unlocks don't appear in the room or generator data. How they change the rooms of a run is open; see the Rules sheet.
- **Reachable story states.** Not every flag combination with a folder may happen in normal play (Overgrown Ruins alone has 87 folders).
