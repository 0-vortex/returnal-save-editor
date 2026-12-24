# Returnal rooms, combinations and links

[`rooms.xlsx`](rooms.xlsx) lists Returnal's rooms, which rooms each story state places together, and how the rooms connect through their doors. It covers the PC Steam build of 25 Apr 2023, read from the game files on 21 Dec 2026.

A biome run loads one of the pre-built layouts the game ships: 327,172 layouts in 2,379 files. The save names which one (`LayoutPath` and `LayoutSeed`, confirmed in game by experiments CS and CF in [`../cut-content/README.md`](../cut-content/README.md) §3). The layouts use 417 of the game's 497 room metadata files. The other 80 are test, debug or unused rooms.

## Sheets

| Sheet | One row per | Holds |
|---|---|---|
| Read me | topic | What the sheets hold, door names, biome names, confidence labels. |
| Rooms | room metadata file (497) | Biome, room, type, theme, map; how many layouts and story states place it, copies per layout, rooms from the start; doors and door types; max to place, room attributes. |
| Room contents | room + level + class (5,188) | What each room's map places, from its levels: hazards (with their variants, e.g. `_Hazards_A`/`_B`), water, grapple points, items, pickups, enemy spawn points, fights, story triggers. The kinds come from class names. The Rooms sheet has a one-line summary per room. |
| Room variants | room + sublevel (690, 197 rooms) | From each room's selector: whether a sublevel always loads, is one of a set, or loads alongside the others (Tower phases); the biomes it may load in; the story flags it needs or must not have; Tower phase flags; weight; the chance that the room loads one of the set at all (`DressingSelectionChance`); the chance of each one per biome; what it holds. The Rooms summary names each variant's biomes and flags. |
| Doors | door of a placed room (1,152) | Door type and attributes, local position and facing; how often it is used, closed, open or not listed. |
| Links | room + door → room + door (19,616) | Which room connects to which through which doors, and in how many layouts and story states. Kind `door` comes from the layout files. Kind `inferred` (7 rows) links pieces that no door connects (teleporters, eagle nests, the Derelict Citadel boss room) by room type and is untested. |
| Story states | layout folder (116) | The folder's story flags, its files and layouts, different room sets, rooms per layout, rooms to the boss, first-visit routes, the template sets it uses, variants and files per variant. |
| Templates | template (58) | Each generator's template sets, when a story state uses them, the save deck that holds them, and the rooms each template always adds. |
| Rooms by state | story state + room | The combinations: which walk-through rooms a story state places and in what share of its layouts. |
| Rooms by variant | variant folder + room | The same per variant (e.g. `x22` = Tower + Stairs): what a run gets once the save's decks have picked the variant. |
| Room links by state | story state + room pair | Which walk-through rooms border which, without door numbers, and in how many of the state's layouts. |
| Layout files | layout file (2,379) | Folder, variant, layouts, room ranges. |
| Rules | rule (22) | What limits the layouts a run can get, each with confidence and source. |

**Non-rooms:** 17 rooms have the types `ExtDecor` (exterior showpieces), `Wall_L` / `Wall_R` (wall pieces), `Blocker`, `BossBG` (backdrop), `Fake` and `SpecialLevelBlocker`. They're placed in layouts but aren't rooms you walk through. They stay in Rooms, Doors and Links, marked "Walk-through room: no" in Rooms. The combination and room-link sheets leave them out. Rabbit-hole rooms count as rooms. The `CantBeExplored` room attribute isn't the rule, because it also marks Citadel tower floors you walk through.

Door names: `D0`, `D1` … are the doors of the room's metadata file, in order. `X1`, `X2` … are doors found only in the layouts (`TT_Cavern_00`, `UR_Mainpath_Bottom_02`, `UR_Reward_Climb_00`), numbered by height.

## Where the data comes from

- **Layouts:** the 2,379 shipped `.biolayout` files, unpacked from pakchunk0 into `.claude/tmp/2026-12-21-layouts/unpacked/` (git-ignored). [`../cut-content/scripts/layouts.ts`](../cut-content/scripts/layouts.ts) decodes them.
- **Rooms and doors:** the 497 `META_*` room metadata files of pakchunk1_s6, unpacked into `.claude/tmp/2026-12-21-fmodel/unpacked/`. The asset session's package reader (`.claude/tmp/2026-12-21-fmodel/scripts/uasset.ts`, git-ignored) decodes them ([`../cut-content/fmodel-findings.md`](../cut-content/fmodel-findings.md), "How the assets were read").
- **Rooms to boss and first-visit routes:** the layout catalog `layouts.ts catalog` (`.claude/tmp/2026-12-21-layouts/catalog-shipped.tsv`). It agrees with `extract.ts` on every layout's room count.
- **Story flag names:** the reflected `<Biome>LevelGenInfo` structs of the Returnal DLL (`.claude/tmp/2026-12-21-layouts/levelgen-structs.json`).
- **Room contents:** the room levels (`.umap`, with the `.uexp` of small sublevels) of the 417 rooms. They are copied out of 8 paks into small paks (`minipak.ts`, asset session) and unpacked with u4pakreturnal into `.claude/tmp/2026-12-21-rooms/maps/unpacked/` (git-ignored). `contents.ts` lists each level's actors from its header.
- **Room variants:** the 199 room selectors (`<Room>_Selector` or `BP_<Room>_Selector`, Blueprints whose defaults list `SublevelDressings`), copied and unpacked the same way into `.claude/tmp/2026-12-21-rooms/maps/selectors/`. `selectors.ts` reads them. `AllowedInBiomes` is a bitmask with bit n = `EBiome` n. Mask 0 is read as no biome limit; it sits almost only on Tower entries.
- **Biome names:** Ben Lincoln's code-name table [reported](https://www.beneaththewaves.net/Projects/Returnal.html).
- **How the game's code behaves:** the reverse-engineering session's findings (`RE-001` …) in [`../reverse-engineering/README.md`](../reverse-engineering/README.md), cited with their own status. "Read in code" there is a lead for a test here, not a fact about play.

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
node_modules/.bin/tsx research/rooms/scripts/selectors.ts .claude/tmp/2026-12-21-fmodel/scripts/uasset.ts .claude/tmp/2026-12-21-rooms/maps/selectors .claude/tmp/2026-12-21-rooms/selectors.tsv
```

```bash
node_modules/.bin/tsx research/rooms/scripts/contents.ts .claude/tmp/2026-12-21-fmodel/scripts/uasset.ts .claude/tmp/2026-12-21-rooms/maps/unpacked .claude/tmp/2026-12-21-rooms/rooms-meta.json .claude/tmp/2026-12-21-rooms/contents.tsv
```

```bash
uv run --with openpyxl python research/rooms/scripts/build.py .claude/tmp/2026-12-21-rooms/rooms-meta.json .claude/tmp/2026-12-21-rooms/out .claude/tmp/2026-12-21-layouts/catalog-shipped.tsv .claude/tmp/2026-12-21-layouts/levelgen-structs.json research/rooms/rooms.xlsx .claude/tmp/2026-12-21-rooms/contents.tsv .claude/tmp/2026-12-21-rooms/selectors.tsv
```

The speedrun workbook and the layout viewer take four more steps, using the same files. First each story state's default layout (SpeedrunKit's rule), then the layouts with their routes and geometry, then the two outputs:

```bash
python3 -I research/rooms/scripts/story-defaults.py .claude/tmp/2026-12-21-layouts/catalog-shipped.tsv .claude/tmp/2026-12-21-rooms/story-defaults.tsv
```

```bash
node_modules/.bin/tsx research/rooms/scripts/speedrun.ts .claude/tmp/2026-12-21-layouts/unpacked/Returnal/Content/LevelGen .claude/tmp/2026-12-21-layouts/room-types.tsv .claude/tmp/2026-12-21-rooms/speedrun.jsonl .claude/tmp/2026-12-21-rooms/story-defaults.tsv
```

```bash
uv run --with openpyxl python research/rooms/scripts/build-layouts.py .claude/tmp/2026-12-21-rooms/speedrun.jsonl .claude/tmp/2026-12-21-rooms/rooms-meta.json .claude/tmp/2026-12-21-rooms/contents.tsv .claude/tmp/2026-12-21-rooms/selectors.tsv research/rooms/layouts.xlsx
```

```bash
uv run --with openpyxl python research/rooms/scripts/build-viewer.py .claude/tmp/2026-12-21-rooms/speedrun.jsonl .claude/tmp/2026-12-21-rooms/rooms-meta.json .claude/tmp/2026-12-21-rooms/contents.tsv .claude/tmp/2026-12-21-rooms/selectors.tsv public/layouts .claude/tmp/2026-12-23-room-shapes/out/room-outlines.json
```

The last argument is the room outlines that `research/reverse-engineering/scripts/room-outlines.mjs` writes (RE-113); see there for its command. Without it the map falls back to padded outlines of each room's doors and pickups. Each build also stamps a version on every file the pages load (`?v=` in `index.html`, `map.html`, `tower.html` and `tower-map.html`), so a browser never mixes files of two versions from its cache; GitHub Pages lets browsers keep each file for ten minutes. After editing a page file by hand, run `python3 research/rooms/scripts/build-viewer.py --stamp public/layouts`.

## Speedrun layouts

[`layouts.xlsx`](layouts.xlsx) is for speedrunners. It lists every layout a run can get on its first visit to each biome: 1,250 layouts, one sheet per biome, one row per layout, to sort and filter. Its Read me sheet explains each column. In short:

- **Seed and Layout path:** how to get that layout. On PC, `HMQ.LevelGenCacheForcedSeed=<seed>` gives it to a new cycle. In a suspend file, `LayoutPath` and `LayoutSeed` give it on resume. Both are confirmed in game.
- **Rooms and metres to the boss, and the route:** the route goes through every stop the boss door needs, as a runner gave them on 23 Dec 2026 (`stopsOf` in `speedrun.ts`), in the cheapest allowed order. It teleports where that saves the walk (a teleport counts as 60 m when choosing: 5 to 10 s); the metres are the ones walked.
  - **Overgrown Ruins, true biome 1:** `AF_Altar_00` before the xeno device at `AF_Reward_opened`, the melee sword at `AF_ExitDesert_00`, the item at `AF_Reward_Sacrifice` where the layout has one (where it comes from in the others is not known), then `AF_Altar_BossKey_01` and the boss.
  - **Derelict Citadel:** the tower climb first, then the teleport down to the bridge, as the layout catalog defines it.
  - **Echoing Ruins:** both key altars, `SW_Altar_BiomeKey_01` and `_02` in either order, then the boss.
  - **Fractured Wastes:** its layouts have no boss room. The route takes the three `IC_Key_Mainpath_00` key rooms in any order, then the door at `IC_BiomeExit_00`.
  - **Abyssal Scar:** the Delphic Visor (`UR_EyeOfTruthPlatform_00`), then the boss key at `UR_BossKey_Platforms_00`, among the visor's cubes, then the altar `UR_Altar_BossKey_00` and the boss. The altar is a guess, not confirmed: it adds about 2 km to every route but doesn't change the best layout.
  - Overgrown Ruins' tutorial and Crimson Wastes go straight to the boss.
  - Metres are straight lines between room centres, a rough guide.
- **On the route and in the whole layout:** rooms that can lock down, elite enemy spots, pickups by kind, chests, reward rooms and shops.
  - **Lockdowns** come from [`lockdown-rooms.tsv`](lockdown-rooms.tsv), a copy of the reverse-engineering session's table (RE-134 to RE-137, `research/reverse-engineering/lockdowns.md`): read in the game's code, not tried in game. A room locks only while a carrier is in it: an enemy modifier, a materializer or an arena wave tracker. *Rooms that lock down* are those that lock on every first visit or when their arena starts. *Rooms that may lock down* are those where the encounter drawn decides. Overgrown Ruins' relay rooms count as rooms that lock down: the code reading has the 13 `AF_Mainpath_*` ones draw, but runners saw every relay room lock every time. A cleared room stays cleared for the rest of the stay, so each counts once; a room the table doesn't list never locks.
  - Enemy spawn points and rooms with hazards are given as min–max over the room variants a first visit can roll.
  - Pickup names are read from class names (Resin = `ColHP_MaxHPUp…` and so on) and are candidates until checked in game.

`speedrun.ts` takes the routes from the layout decoder. Its rooms and metres to the boss and its exits match the layout catalog for all 1,250 first-visit layouts, and so do the routes of Overgrown Ruins, Crimson Wastes and Derelict Citadel. The routes of true biome 1, Echoing Ruins, Fractured Wastes and Abyssal Scar go through their stops and teleporters instead. Their best layouts and metres match the toolkit session's own script, layout for layout. `build-layouts.py` adds the room contents from the same data as rooms.xlsx, through `speedrun_model.py`, which the viewer shares.

## Layout viewer

[`public/layouts/`](../../public/layouts/index.html) is a page for the story layouts runners play, published with the site at https://0-vortex.github.io/returnal-save-editor/layouts/. It shows every layout of the story states a run plays, 1,400 in all: Overgrown Ruins' tutorial (its first visit) and true biome 1 (story state `100100000000`, FirstPlay and ChaserIntro: the cycle after the tutorial), and each other biome's first visit. For each of the 92 other story states of biomes 1 to 6, it shows the layout SpeedrunKit gives that state by default. `story-defaults.py` applies SpeedrunKit's rule, and its 99 picks match SpeedrunKit's own table. Locally, open `public/layouts/index.html` in a browser; it also works from disk.

It has two pages: one list of every layout, and a map per layout that opens in its own tab.

- **The list (`index.html`):** one table of every layout, by category: Overgrown Ruins' tutorial, its true biome 1, each other biome, and the other story states. It has the numbers of `layouts.xlsx`, counted on the route or in the whole layout; for the first visits, all 60,000 values match. True biome 1 comes from the same code but isn't in the workbook.
  - It's ranked by **Score**: metres walked, plus 60 m per teleport (5 to 10 s) and 250 m per expected lockdown (about 30 s at 8 m/s). Both weights are the toolkit session's assumptions, not timed. Expected lockdowns adds each room of the route once at its chance of locking: 1, or k/n for a room where k of n templates carry a lockdown. `layouts.xlsx` has the same Teleports, Expected lockdowns and Score columns.
  - Sort by any column, search by seed, room, template or story flag, and add number filters such as Resin ≥ 2.
  - **Route steps:** for one category, the rooms a run can meet at each step of the route, with how many layouts go each way, drawn as room cards (or names, by the same switch as the map). Picking one keeps those layouts. Grey steps are the same in every layout left; in Overgrown Ruins all 150 share 11 rooms, and the 12th can be any of 9.
  - **Central tower (Derelict Citadel):** a Tower column and filter, fast or slow by the tower's lower floor. CI_CentralTower_Floor_05 has 6 grapple hooks and a floater, Floor_06 has 1 and 1. That's the user's reading, relayed by the toolkit session, and not yet checked in game. 103 of the 200 first visits are fast. A map's details name both floors and the heights of the tower's doors; route metres don't count its climb of about 218 m.
  - Every filter lives in the page address (`#b=overgrown-ruins&f=maxhealth:ge:2&steps=12:AF_Mainpath_05`), so a filtered list is a link to share or bookmark. The page also keeps the last filters.
- **The map (`map.html#b=overgrown-ruins&s=1011824799`):**
  - each room's floor as the game's map mesh has it, seen from above (RE-113), in a colour per room kind (start, story and tutorial, corridor, main room, locks down, reward, shop, pre-boss, boss, biome exit) and lighter where the floor is higher, from RE-113's height bands; rooms off the route are dimmed;
  - the route below the map as room cards: each room drawn the same way up in every layout, with the doors the route comes in and goes out by. A Cards / Names switch, shared with the list's route steps, turns them back into names;
  - the route numbered in the order a run enters each room;
  - everything the layout places, each kind its own layer that you can switch on and off;
  - a hover card per room with its fight, enemy spawn points and hazards, and its fixed pickups;
  - the numbers beside the map, and the route as a strip of rooms below it.

  Seven rooms have no map mesh: the Derelict Citadel boss arena and six of Abyssal Scar's outer caverns. They're drawn around their doors and pickups, dashed. Pieces linked only by a teleporter, an eagle nest or the judge room sit far apart in the world. They're drawn side by side, in route order, joined by a dashed line. The floors are read from the game files; whether they look like the in-game map is for runners to judge.
- **Seed:** copy the seed or a SpeedrunKit line (`["Overgrown Ruins"] = { 1011824799 },`). Older links to a layout (`index.html#b=…&s=…`) open its map.
- **Nicknames:** `public/layouts/nicknames.js` holds the runners' names for rooms, which the page shows. `build-viewer.py` writes it only when it's missing, so edits survive a rebuild.

**Credits.** Runners mapped these layouts by hand long before anything was computed. [lawyerbodoh](https://discord.com/users/640996958823120898) spent a week building a [Miro board](https://miro.com/app/board/uXjVH-hkfgI=/?share_link_id=129087451010) of the Overgrown Ruins route from in-game map crops: every room that can come next, step by step, each with a name. It's the inspiration for the viewer, and the list's route steps are that board generated from the game files. Biome code names follow [Ben Lincoln's table](https://www.beneaththewaves.net/Projects/Returnal.html).

Not drawn yet: where the room maps' own enemy spawners, pickups and hazards sit; each room shows them as counts. RE-113 has their positions per room level, but which levels a run loads depends on the variants it rolls.

The editor's main page links to the viewer and to the Tower layouts from its header.

### Tower layouts

[`public/layouts/tower.html`](../../public/layouts/tower.html) lists every Tower of Sisyphus layout in the PC game files, for runners to rate before Tower layouts can be forced: 27,912 from three generators. Phase 1 (9,306) and phase 2 (6,606) have their own; phase 3's 12,000 serve every phase from 3 on (RE-P026, read in code). Each generator splits its layouts into folders by two flag digits, not yet matched to the game's flags: phase 1 has `00` 300, `01` 3, `10` 9,000 and `11` 3; phase 2 has `00` 600, `01` 3, `10` 6,000 and `11` 3; phase 3 has `00` 2,400 and `10` 9,600. On test profiles each phase loaded folder `00` (see Open).

- **The climb:** phase 1's rooms link door to door from TT_Bottom_00 to TT_Boss_06, and the climb is that route. In phases 2 and 3 every door is registered on the hub TT_Cavern_00, so the climb is the main-path rooms by height, from TT_Cavern_00 up to the boss. Metres up is the boss room's height over the start room: 1,645 to 2,063 m in phase 1, where the heights add up room by room, and always 1,738 m in phases 2 and 3. Side rooms are the layout's rooms off the climb.
- **Ratings:** fast, slow or ✕ (exclude) for a room or a whole room type. A layout's rating is its climb's slow rooms minus its fast ones, lower is better. A layout with an excluded room on its climb is hidden. A room's own rating wins over its type's. Each type shows the share of climbs that have one: Platforming and Hazard are on about half of phase 1's climbs and Superweapon on 3%, while Combat, Climax, RoomAB and Shop are on nearly every climb, so excluding those hides nearly everything. Ratings, picks, rejects and notes stay in the browser (`localStorage`). Copy my ratings turns them into text for Discord, and Import ratings adds such text to the browser's own; where both rate a room, the pasted one wins.
- **Slots:** a phase's climbs share one skeleton. Some slots always hold the same room, the others draw from a pool. Phase 1 has 22 slots, 9 of them fixed (Bottom_00, Reward_09, Health_00, Reward_08, Reward_06, Reward_09, Reward_10, Reward_06, Boss_06); its 13 others take combat rooms from pools of 5, 11 or 16, one Hazard or Platforming room of 9, the Climax room of the midpoint template (3), and one reward room of 2. Phase 2 has 20 slots, 8 fixed; phase 3 has 20, 5 fixed, with the starter slot (23 rooms) and three reward slots that the variety template fills. Phase 3's RoomAB starter forks after the starter, so its climbs leave slot 3 off: the list shows that as "no room".
- **Folders and saves (RE-P043, read in code):** each generator's layouts sit in folders named by two profile flags. The first digit is the stage flag: `TTPersistentStage1` for phase 1, `TTPersistentStage2` for phases 2 and 3. The SuperWeapon room's orb sets them when shot: the first visit's orb sets Stage1, the third visit's Stage2. Without its flag a phase loads folder 00, where every climb has the SuperWeapon_00 room (slot 10 in phase 1, 13 in phase 2, 17 in phase 3); with it, folder 10, with a reward or health room in that slot. The room can be left without shooting its orb (the user), so a save can stay on 00 in any phase, and phase 1 can be on 10 while phases 2 and 3 are still on 00. A profile's folder per phase is read from its two flags (`TouristGameplayStatics:GetPersistentGameplayFlag`, RE-081), never assumed from its progress. The second digit is `TT_Trailer_Run`, which only a developer loadout sets: folders 01 and 11 hold its short climbs (KhalilRun_P1 and _P2, one per template). The list opens on the climbs after the orb is shot (24,600) and switches to those before (3,300), like the story list's tutorial and true biome 1; the trailer's 12 aren't listed.
- **Forcing (RE-P042, read in code, not tried):** every section is a fresh draw at its elevator, a file weighted by its layout count and a layout at random from a seed set once per launch; the Tower has no suspend file, and only the template decks (`TTLevelGenTemplates0` to `2`, shared by the three phases) stay in the profile. `HMQ.LevelGenCacheForcedSeed`, set before each section (an `OnBiomeChanged` handler is early enough), forces a layout by the seed the list shows. The seed must be in the folder the profile's flags select at that load: with `HMQ.LevelGenFlagFallback` at its default, a miss removes the profile's stage flags and falls back to folder 00, so set it to 0 while forcing, and read the flags before choosing a seed. The seed fixes neither room dressings nor spawns. In co-op the host generates the map and sends it to the guest.
- **The list:** filters by phase, marks, search, the climb's slots and number columns all live in the page address, like the story list. The folders and templates aren't filters or columns, because the slots show what they change: the Climax room is the midpoint template, SuperWeapon_00 is folder 00, and phase 3's starter and reward rooms are its starter and variety templates. The map and Copy for Discord keep them, as the data needed to force a layout. Climb steps, as in the story list's route steps, shows one phase's slots with their rooms as cards and how many layouts take each: pick a room to keep the layouts that have it in that slot, and rate rooms on their cards. The table shows a column only when it varies among the picked phase's layouts. Rooms, rooms in all and side rooms follow the template, so they aren't columns; metres up is one only in phase 1. It's ranked by rating, then by fewest enemy spawn points on the climb: the places enemies can appear, not how many do. A row opens the layout's map in a new tab.
- **The map (`tower-map.html#c=<file>&i=<layout>`):** the Tower's rooms are stacked almost on one spot and rise up to about 2 km, so a top view would pile them up. The map is a side view instead: the climb as a column of room cards from the start (bottom) to the boss (top), each card the room's floor from above (RE-113) with what the layout places in it, and side rooms beside the climb room they link to. Click a room to rate it.
- **Copy for Discord:** what a runner sees (phase, seed, rating, the climb by room), then the data needed to find the layout and force it later: generator phase, folder, variant and its templates, file and layout index, the climb's room numbers, the side rooms and the pickups on the climb.
- **Not in the data:** expected lockdowns (the lockdown table has no Tower rooms), and the shops, items and weapon drops, which are rolled in play.

The list loads `data/tower/list.js` (6 MB); each map loads only its own layout file's data from `data/tower/` (120 files, 88.6 MB in all). `src/styles.css` keeps `public/layouts` out of Tailwind's class scan, which otherwise reads all of it on every dev start and build, and `vite.config.ts` keeps the prerender crawler out of `/layouts/`, which would otherwise write the app's 404 page over the viewer's files.

Rebuild:

```sh
SETS=tower node_modules/.bin/tsx research/rooms/scripts/speedrun.ts .claude/tmp/2026-12-21-layouts/unpacked/Returnal/Content/LevelGen .claude/tmp/2026-12-21-layouts/room-types.tsv .claude/tmp/2026-12-25-tower-viewer/tower.jsonl
uv run --with openpyxl python research/rooms/scripts/build-viewer.py --tower .claude/tmp/2026-12-25-tower-viewer/tower.jsonl .claude/tmp/2026-12-21-rooms/rooms-meta.json .claude/tmp/2026-12-21-rooms/contents.tsv .claude/tmp/2026-12-21-rooms/selectors.tsv public/layouts .claude/tmp/2026-12-23-room-shapes/out/room-outlines.json
```

`SETS=tower` makes `speedrun.ts` read every folder of the three Tower generators and keep TT_Platforming_02's tilt as a turn about Z. `--tower` writes `data/tower/` and stamps every page.

## What picks a run's layout

Read in the game files on 21 Dec 2026. R01–R04 confirmed steps 2 and 3 in game for Overgrown Ruins, the refill and the resume included, and that editing a deck picks the variant. R09 confirmed the same in Echoing Ruins, and that the file and the layout inside it are new picks each run (see Tests). Details and sources are in the Rules sheet.

1. **Story flags pick the folder.** The generators test only story flags. The test list adds a few debug or demo names and `IceShopDoorUnlocked`, but no xeno-glyph, scout log or datacube flag.
2. **Templates pick the variant.** Each generator has up to three template sets (Templates sheet), and the flags decide which sets a state uses. The variant folder name has one character per set: the template's digit, or `x`. All 2,379 shipped folder names fit this, so `build.py` stops if one doesn't.
3. **The save holds the template decks** (a resume removes one too, R02). `BP_SaveGame` keeps a deck per set (`AFLevelGenTemplates0–2` …). A run takes each deck's first template. An empty deck refills with the whole set in shuffled order, and the used template is removed after the level is made. So the next variant comes from the save, and each template comes once before a set repeats.
4. **A file, then a layout, both new picks each run** (R09, R06). The reverse-engineering session has read both draws in code; neither is tested in game. The file is drawn weighted by its layout count, so every layout of the folder is equally likely (RE-002). That refutes the earlier reading of the DLL name as even odds per file (RE-049). The layout is a uniform draw from the C runtime's `rand()` at each biome load (RE-001), seeded once per launch from the performance counter (RE-003). Nothing in `SaveProfile.sav` feeds either draw (RE-006).

Three things choose a layout outside these draws, all confirmed in game (Rules sheet):
- **A suspended cycle** resumes on its `LayoutPath` and `LayoutSeed`.
- **A forced seed:** `HMQ.LevelGenCacheForcedSeed=<seed>` gives a new cycle exactly that layout, skipping the decks. It goes in the UE4SS console at the title, or as a `[ConsoleVariables]` line in the user `Engine.ini`.
- **A boot option:** `-BootBiome=<biome>` starts a new cycle in that biome, and writes story flags as it does.

With the forced seed, one launch option and one ini line give a chosen biome on a chosen layout ([`../layout-newgame/README.md`](../layout-newgame/README.md) §F; RE-004, RE-005, RE-012).

The other unlocks don't choose rooms. Datacubes gate 18 loot items (`Loot.json`), scout logs spawn at `AudioLog` points in 11 rooms, and xeno-glyphs are in no layout or room metadata.

The template sets, story flag names and deck names are in [`scripts/templates.json`](scripts/templates.json), shared by `build.py` and `predict.ts`.

## Predicting a save's next variants

```bash
node_modules/.bin/tsx research/rooms/scripts/predict.ts .claude/tmp/2026-12-21-layouts/unpacked/Returnal/Content/LevelGen saves/FreshSave-FirstDeath-DLCSuits-38 3
```

The output covers each biome:
- the save's story-state folder;
- the template sets that state uses and the save's deck for each;
- the variant of the next runs, assuming the story state stays the same, with `?` where a deck refills in an unknown shuffle;
- how many variant folders, files and layouts match.

It reads only the slot folder you give it.

## Tests (R01–R11)

These check the mechanism above one step at a time. Each ends with the slot copied into `saves/`, so the files show what happened. Until a test passes, the mechanism stays as read in the files, not confirmed. R01–R03 change nothing. R04 is a single change and runs only after R01–R03 pass.

| Test | You do | Copy | Pass if |
|---|---|---|---|
| R01 next variant: **passed 21 Dec 2026** (FreshSave: predicted `x22`, got `x22`, layout 15 of file `3074164542`; both Overgrown Ruins decks lost their first template; other decks unchanged; the suspend file's 70 rooms are that layout's) | `predict.ts` on the slot names the next variant. Play into that biome and suspend the cycle in its first room. | slot before → `saves/R01-before`, after → `saves/R01-after` | The suspend file's `LayoutPath` has the predicted variant. In `SaveProfile.sav` every deck of that biome lost its first template, and the other biomes' decks are unchanged. |
| R02 resume: **ran 21 Dec 2026, and a resume does remove a template**. Same layout and seed, but `AFLevelGenTemplates2` went from `[Blob, Mainpath]` to `[Mainpath]`, while the empty `AFLevelGenTemplates1` stayed empty. The code removes templates after a level is made, so the resume load did it, without picking or refilling. Every load of a biome counts, and `predict.ts` and `compare.ts` now count resumes. | Resume the R01 cycle and suspend again at once. | → `saves/R02` | Same `LayoutPath` and `LayoutSeed`, and the decks are unchanged: a resume doesn't pop. |
| R03 a deck cycle. **R03-1 passed** (21 Dec 2026): the resume emptied both decks, and the next run refilled them with the whole set in a new order, using `Hex` + `Blob` (`x14`, layout 6 of file `3679972453`). The decks became `[Tower, Flat]` and `[Stairs, TinyVista, Prologue, Mainpath]`. **R03-2 passed** (the copy in `saves/R03-2` was later overwritten by one taken after another resume): predicted exactly from those decks, after the resume removed `Tower` and `Stairs`. The game loaded `x01` (Flat + TinyVista), layout 23 of file `2135310522`, and the decks ended as `[]` and `[Prologue, Mainpath]`. | Repeat R01 in the same biome and story state until `predict.ts` shows a `?`, then once more. | each run → `saves/R03-n` | Each template comes once before any repeats. After the refill, the deck holds the rest of the set without the template just used. |
| R04 chosen variant. **Passed 22 Dec 2026:** the game loaded `x02` (Flat + Stairs), layout 18 of file `2802697024`. Both edited decks lost the template used, and all 58 suspended rooms match that layout. So editing a deck in the save picks the next run's variant. **Built 21 Dec 2026:** `set-deck.ts --drop-suspended saves/R03-1 .claude/tmp/2026-12-21-rooms/R04 AFLevelGenTemplates1 Flat Tower`. That's R03-1's game-written profile with its suspend files left out and one deck swapped, `[Tower, Flat]` → `[Flat, Tower]`. Predicted `x02` (Flat + Stairs); unedited it would be `x22`. FreshSave can't serve as the base, because the library has to repair its hand-edited end to read it. | A copy of the R01-before slot with one change: the deck's first template set to one you pick. Install it with Steam offline. | after → `saves/R04` | The run's variant follows the edited deck. |
| R06 same save, same layout? **Answered 22 Dec 2026: no.** The identical R04 save gave the same variant and file (`x02`, `2802697024`), but layout 43 (seed 432683752) instead of 18 (seed 1277562725). So the save decides the variant, and the game picks the layout inside the variant file anew each run. Install the identical R04 file again, play to the base, suspend. | after → `saves/R06-after` | The same file and layout as R04 (`2802697024`, layout 18) mean the save decides the layout. A different layout means the game picks one at random. Rooms visited in both runs also show whether their variants repeat. |
| R07 same save, same room variant? **Run 1 (22 Dec 2026, 02:46):** from the R04 file the game loaded `x02`, layout 34 of file `2802697024`, the third different layout from that save. `AF_Tiny_03` (you called it the bridge) loaded **none** of its hazard variants, only lights, audio and dressing. So a room can load no variant at all. **Run 2 (02:54):** the same again: no hazards in `AF_Tiny_03` (you said it looked the same), and layout 43, the same as R06. **The rule, from the room's selector** (`AF_Tiny_03_Selector`): each sublevel entry has a type, an `AllowedInBiomes` biome mask (bit n = `EBiome` n, so `2` = Overgrown Ruins and `4` = Echoing Ruins), required and forbidden flags, and an `OccurrenceWeight`. `AF_Tiny_03_Hazards_A`–`E` are `SingleVariation` with mask `4`, so they load only when Echoing Ruins reuses the room. In Overgrown Ruins only `AF_Tiny_03_Dressing` (always, mask `2`) loads. `AF_Tiny_02`'s hazard entries have mask `2`, which fits its `Hazards_B` in R03-2. In the same run `AF_Corridor_03` loaded `Hazards_A`, and some rooms loaded sublevels that look tied to the story state (`AF_Reward_00_GunIntro`, `AF_Reward_opened_Onboarding`). Install the R04 file, go through the first door into `AF_Tiny_03` (1 room from the base in every `x02` layout), note its hazards, suspend there. Do it twice. | → `saves/R07-1`, `saves/R07-2` | The suspend file records which of `AF_Tiny_03`'s four hazard variants loaded: A = 4 ranged spawn points, B = 2 proximity spawners, C = 3 bullet waterfalls, D = 6 shockwave pulsers. Different variants from the same save mean the room variant is a new pick each run. |
| R08 is a room's variant a weighted random pick? **Answered 22 Dec 2026: picked anew each run.** Both runs from the same save gave `x21` (layouts 25 and 2). The pool room loaded `Hazards_B` in run 1 (you saw 2 pairs of beams in the air: 4 angle-scan beams) and `Hazards_A` in run 2 (2 areas of 5 beams on the ground: 2 beam-wall spawners). The workbook now names those two classes after what you saw. The save is `set-deck.ts --drop-suspended saves/R03-1 .claude/tmp/2026-12-21-rooms/R08 AFLevelGenTemplates2 TinyVista Stairs Prologue Mainpath`, predicting `x21` (Tower + TinyVista). `AF_Tiny_02` is 1 room from the base in all 50 `x21` layouts. Its selector gives it `Hazards_A` (2 beams) or `Hazards_B` (4 beams) in Overgrown Ruins, 50% each. Install the R08 save, enter `AF_Tiny_02`, note 2 or 4 beams, suspend there; repeat. | each run → `saves/R08-n` | Both A and B show up across a few runs from the same save, so the variant is picked anew each run. |
| R09 which file of a variant folder? **Answered 22 Dec 2026: a new pick each run.** Three runs from the same save gave `001` with file `2476677077` (layout 567), `000` with `553589132` (layout 20), and `001` with `853686097` (layout 344). Folder `001` gave both of its files. The deck rule held in Echoing Ruins each time, and the empty third deck refilled in a new random order each run. The save is the unchanged `SaveProfile.sav` of `saves/Returnal_Save_File-77-1-0-1697894435` without its suspend files. A new cycle there starts in Echoing Ruins (your report). Its decks predict `00?` (Tower + Large + a fresh shuffle of the last set), so `000` or `001`, each folder with 2 files of 800 layouts. Install the save, start, suspend at the base; repeat. | each run → `saves/R09-n` | Both files of one variant folder show up across runs from the same save: the file is a new pick each run. |
| R10 choose a room's variant in the suspend file. **Passed 22 Dec 2026:** you saw the 2 ground beam walls (`Hazards_A`), not R08-1's beams in the air. The game resumed the same cycle (`x21`, layout 25, all 65 rooms) and kept the edit: after the run the record still says `Hazards_A`. The room's snapshot fingerprints now list the old `Hazards_B` and a new `Hazards_A`. So the selector record, not the fingerprint, decides what loads, and a suspend-file edit picks a room's variant. The first install doesn't count: it was launched with `-BootBiome=TimelessTower` and never resumed. That fits the code reading (RE-078, read in code): a launch with a boot option never resumes, and entering the Tower clears the suspend data. You resumed twice. That's why `AFLevelGenTemplates2` lost two templates (`[Stairs, Prologue, Mainpath]` → `[Mainpath]`, one per resume, as R02 says) and why the pool room's `TimesRoomLoaded` went from 1 to 3. The pool room is a 50/50 pick, though, so a resume that rolled again would also show A half the time; R10-2 tests a 2% pick. **Plan:** The suspend file keeps each room's pick, and a resume restores it (Checking room variants). The save is `set-variant.ts .claude/tmp/2026-12-21-rooms/selectors.tsv saves/R08-1 .claude/tmp/2026-12-22-R10/slot 4 AF_Tiny_02_Hazards_A`. That's R08-1's slot with one change: the pool room's recorded pick goes from `Hazards_B` to `Hazards_A`, 2 bytes, in `SelectedSublevelDressing` and `SavedSelectedLevels`. Its snapshot fingerprint still names `Hazards_B`. The file puts R08-1's suspend in room 5 (`AF_Introduction_AltFire`); the pool room is room 4. Install it with Steam offline, resume, go into the pool room, note the beams, suspend there. | → `saves/R10` | You see 2 areas of 5 beams on the ground (A), not 2 pairs in the air (B), and the new suspend file still records `Hazards_A`. Then a suspend-file edit picks a room's variant. B means the resume doesn't load the record, and the snapshot fingerprint is the next field to test. |
| R10-2 the same with a rare pick. **Passed 22 Dec 2026:** you saw the 2 max-health pickups and took one. The game resumed the same cycle (`001`, file `2476677077`, layout 567, all 41 rooms). Each Echoing Ruins deck lost one template, so it resumed once. It kept the edit: the base's record still says `Silphium`, and its new snapshot (fingerprint `Silphium`) lists the pickup you took, `BP_ColHP_MaxHPUpSmall_C`. A new roll gives this 2% of the time, so the record decides what loads, and a suspend-file edit picks a room's variant. **Plan:** A fresh roll gives each of the Echoing Ruins base's five extras 2% of the time (10% that one loads, then 1 in 5), and nothing 90% of the time. The save is `set-variant.ts .claude/tmp/2026-12-21-rooms/selectors.tsv saves/R09-1 .claude/tmp/2026-12-22-R10-2/slot 0 SW_Start_00_Silphium`. That's R09-1's slot, suspended in the base (`SW_Start_00`), with its recorded pick changed from `CorpseWeapon` (a Selene corpse with a weapon) to `Silphium` (2 small max-health pickups, `ColHP_MaxHPUpSmall`). Install it with Steam offline and no launch option, resume once, look around the base, suspend there. | → `saves/R10-2` | You see the 2 max-health pickups and no corpse. A new roll would give that only 2% of the time, so the record decides what loads. Nothing extra (90% of new rolls) means the resume rolls again, and R10 was luck. |
| R11 what sets the flag SeenMaterializer? **Passed 24 Dec 2026:** the pickup does. Your main profile was suspended in `AF_Prologue_02` (room 14 of seed `4105635115`, story state `110111011111`) with its materializer tutorial loaded and the flag unset. You resumed, picked up the shotgun, then suspended and quit. The profile gained `SeenMaterializer` and `SecondRewardGranted`, as RE-142 read in code, plus the shotgun's own `collectible_collected__BP_ColWpn_BionicShotgun_WithTraits_C`; nothing was removed. That the pickup is the flag's only writer stays a code reading (RE-142). The profile's Overgrown Ruins folder is now `110111111111` (the 7th digit), so its next cycle there draws from that folder, where the 13 template relay rooms can lock (RE-141, read in code). Saves: `saves/R11-before`, `saves/R11-after`. |
| R05 which rooms shift. **First room checked in play (21 Dec 2026):** you described `AF_Tiny_02` as lasers on the left, a pool on the right you can't reach until biome 6, and 2 doors (a triangle and a square). Its map has a pool (2 underwater volumes) and two hazard variants: A with 2 beam hazards and B with 4 scanning beams. The suspend file says which one loaded. Its per-room `SublevelFingerprint` lists `AF_Tiny_02_Hazards_B`, so you got B. You then played on through the run and reported that the map descriptions of the next main-path rooms matched what you saw. **From the files, so far:** each run's suspend file lists its templates' rooms. `x22` has `AF_Tiny_03`, `x14` has `AF_Hex_00` and `AF_Cavern_00`, and `x01` has `AF_Flat_00` and `AF_Tiny_02`. Still to see in play. | Nothing extra. For each run above, the suspend file's per-room data names the run's rooms. | (the R01–R04 copies) | The rooms each template always adds (Templates sheet) are in the run, and you see them when you play it. |

Checking a run, after the slot was copied before and after:

```bash
node_modules/.bin/tsx research/rooms/scripts/compare.ts .claude/tmp/2026-12-21-layouts/unpacked/Returnal/Content/LevelGen saves/FreshSave-FirstDeath-DLCSuits-38 saves/R01-after
```

It prints:
- the suspended cycle's story state, variant, file and layout number;
- the variant `predict.ts` expected from the before slot;
- every template deck before and after;
- the story flags that changed;
- whether the suspend file's rooms are that layout's rooms;
- a PASS, FAIL or CHECK line per R01 criterion.

## Checking room variants

The suspend file keeps the selector's choice for each room it has run on so far (`SublevelSelectorData`): the variant it picked (`SelectedSublevelDressing`) and every sublevel it set to load (`SavedSelectedLevels`). These are the rooms near where the cycle was suspended, 1 to 9 per cycle here. `variants.ts` checks them against the room selectors (Room variants sheet), the run's biome and the profile's story flags:

```bash
node_modules/.bin/tsx research/rooms/scripts/variants.ts .claude/tmp/2026-12-21-rooms/selectors.tsv saves/R01-after saves/R03-1 saves/R03-2 saves/R04-after saves/R06-after saves/R07-1 saves/R07-2 saves/R08-1 saves/R08-2 saves/R09-1 saves/R09-2 saves/R09-3 saves/Returnal_Save_File-77-1-0-1697894435 saves/baseline saves/live-before-R01
```

Those are 15 cycles. The moved-aside copies are byte-identical to the copy taken before them, and R02 is R01's cycle resumed, so they're left out. Results (22 Dec 2026), over 62 rooms whose selector had run, 38 of them with a set:
- No entry loaded outside its biome: 0 of 102.
- No set entry loaded with its story flags unmet: 0 of 82. That covers "needs" (`BladeIntro`, `GunIntro`, `MistGatePassed`, `MistIntroduced`, `AFBossKeyUsed`, `SeenMaterializer`) and "not with" (`MistGatePassed`, `BladeIntro`, `HouseKeyFound`).
- Each set loaded at most one entry, always the recorded pick, and every set with allowed entries and no `DressingSelectionChance` had a pick.
- Every "always" entry without limits loaded: 40 of 40.
- One exception: in `saves/baseline` (a brand-new save) `AF_Prologue_Mood_02_Dressing`, an "always" entry that needs `FirstPlayInSwamp`, loaded without that flag. It's the only "always" entry with an unmet flag in these cycles.
- A resume keeps the choices: R02 restored R01's three rooms exactly.
- The picks are too few to test the odds, e.g. `AF_Tiny_02` gave B, B, A.

## Open

- **Reachable story states.** Not every flag combination with a folder may happen in normal play (Overgrown Ruins alone has 86 folders, plus Challenge).
- **Whether the file and layout draws behave as read in code.** In play, neither comes from the save (R06, R09). The code reading has the layout uniform per biome load (RE-001) and the file weighted by its layout count (RE-002); neither is tested. Testing the weighting needs many runs in a folder whose files differ in size: Crimson Wastes `111/000` (4 files of 100 layouts, 7 of 400) or a late Overgrown Ruins state such as `110111111111` (2 files of 20, 4 of 40). For reproducible play this doesn't matter: the suspend file and the forced seed pin the layout.
- **Story flags on "always" entries.** For set entries the flag gates held both ways in every suspended cycle (Checking room variants). For example, your own save (`saves/live-before-R01`, which has `MistGatePassed`) loaded `AF_Reward_opened_Enemies_D`, which needs that flag, and not `Onboarding`, which must not have it. The one "always" entry seen with an unmet flag, `AF_Prologue_Mood_02_Dressing` (needs `FirstPlayInSwamp`), loaded anyway. So "always" entries may ignore story flags. 8 of them carry flags, e.g. `AF_Introduction_Pistol_Dressing` (not with `BladeIntro`).
- **The odds of a room variant** (`_Hazards_A`/`_B`, `_Variant_*` …). Each room's selector says which sublevels may load in which biome and story state (R07), and the pick is new each run (R08). Whether the odds follow `OccurrenceWeight` is untested: `AF_Tiny_02`'s two entries both weigh 1, and the suspend files so far hold 1 to 9 rooms' picks per cycle, too few to tell. The suspend file records the pick: each room's `SublevelFingerprint`, which `compare.ts` prints.
- **The Tower of Sisyphus folders.** RE-P043 (read in code) matches the digits: the first is `TTPersistentStage1` for phase 1 and `TTPersistentStage2` for phases 2 and 3, the second `TT_Trailer_Run`. `predict.ts` doesn't read them yet, so it gives only the Tower's variant, not its folder. The SuperWeapon room can be left without shooting its orb (the user), so both folders are reachable in play. One climb on a copy of a profile with both flags, with each section's layout read out, would confirm folder 10 and the fresh draws. In the boot tests, on test profiles without the flags, each phase loaded folder `00`, confirmed in game (RE-014):
  - phase 1 through the developer boot menu: `TimelessTower_Phase1_C/00/x0x`;
  - phase 2 with `-TTBoot=1`: `TimelessTower_Phase2_C/00/x1x`, and it wrote `TTSkipToP2`;
  - phase 3 with `-TTBoot=2`: `TimelessTower_Phase3_C/00/001`, and it wrote `TTSkipToP3`.

