# Developer menu test sheet (Returnal PC, 23 Dec 2026)

This sheet tests the developer menus' buttons and the debug settings one at a time, in the separate save folder `Saved_RETest` ([§H](../README.md#h-a-separate-save-folder-from-a-launch-option-22-dec-2026-2314)). Your own save is never touched. What each button calls is the reverse-engineering session's reading of the game's code, in [`developer-menus.md`](../../reverse-engineering/developer-menus.md) (RE-075); the runs check it in game.

**Every run is a developer path, not normal play.** A run shows what a button does to a test profile, not what normal play would have written.

**Results:** the core runs 1–6 were run on 23 Dec 2026; see [§J](../README.md#j-the-developer-menus-button-by-button-23-dec-2026-00400110). The remaining runs below finish the series. Every other button is listed under "Skipped", with its reason.

## Setup

- BootMenu 0.1.0, LayoutCheck 1.0.0 (`returnal-mods`) and SuspendInfo 0.1.0 (read-only, RE-078) in `ue4ss/Mods/`. Runs 1–5 had an earlier copy of LayoutCheck with the same commands.
- The base profile is a reset profile with the settings wizard done and only `MalignantKeyMigrated` among its flags. Before each launch I put it back, or another run's end state where a launch says so. Only `Saved_RETest` is written, never `Saved/`.
- Your `Engine.ini` and `GameUserSettings.ini` are copied into `Saved_RETest/Config`, so the tests run with your performance settings.
- Steam offline. Every map button opens its map as a listen server, so offline matters.
- The same launch options for every launch: `-fullscreen -BootBiome=CrimsonCity -saveddirsuffix=RETest`
- Before every write to the game folder, I check that no other session is installing or testing there.
- Another session's mod, SpeedrunKit, is in the Mods folder. While it's enabled, it changes weapon trait rolls by its rule set. Whether it stays on for these runs is the user's call.

## Each launch

1. Launch and wait for the idle boot screen.
2. `~`, then `suspend_info`, then `bootmenu` (or F11).
3. Press the launch's button. For the second menu, press "Debug Start Menu" first.
4. Once it has loaded, run `biome_info` and `biome_cache`. Open the pause menu: is Suspend Cycle offered? Do you have a weapon?
5. `quit`, then tell me "done", with anything you saw.

Some launches cover several buttons. Between them, `open /Game/Maps/System/Boot` in the console goes back to the boot map. RE-075 says the launch option makes every new entry of the boot screen idle again. That's untested; if it fails, each button gets its own launch.

## Core runs, done 23 Dec

| Run | Button | Result (§J) |
|---|---|---|
| 1 | Swamp | Same as `-BootBiome=Swamp`: 7 flags, a valid suspended cycle on arrival |
| 2 | Timeless Tower | Tower phase 1 loads; no flags |
| 3 | Reaper Boss | `CD_BossRoom_03` in boot mode 0. The boss's loadout wipes the profile's flags and writes 16 |
| 4 | Theia Prototype | `NM_Theia_00`, the same; 45 flags |
| 5 | Ice Complex | Crash on load: its generator needs a biome |
| 6 | Settings, then House 1 | The panel was seen; `AF_House_01` loads, `A1_AF_135_HouseA` |

## Remaining launches, in order

Safe ones first; the ones that may get stuck or wipe the profile last.

| Launch | Buttons | Profile | What it settles |
|---|---|---|---|
| L1 | Resume, without suspend data | base | Open question 3: `suspend_info` shows the button's visibility and the validity save the game holds. Then what Resume does (RE-075: a new cycle) |
| L2 | Resume, with run 1's suspended cycle | run 1's end | Resume shown and resuming |
| L3 | Debug Start Menu → Settings: rumble, the three volumes, voice language, Aim Assist; Apply, OK, Cancel; Trigger Test VO. Then Credits. Then START GAME | base | What the settings row writes to the profile; START GAME as a normal new cycle |
| L4 | Benchmark | base | What it runs, where the export lands, what follows on the boot screen |
| L5 | Settings: tick Capture Mode and Hide God Mode, then Alien Forest. Back to the boot map, set the other seven gameplay controls the other way, then Alien Forest. Back again, all as they were, then Alien Forest | a copy of your save, which has the gun | Each gameplay control ticked and unticked, with what changes |
| L6 | Social Sandbox; then House 2 to House 6, with the boot map between | base | The last shipped map; each house's flags |
| L7 | Tick Disable OLG, then Swamp | base | Live generation: whether it finishes. Swamp writes a suspended cycle on arrival, which gives the room list |
| L8 | Levelgen box = 12345, tick Disable OLG, then Swamp; twice, with the boot map between | base | RE-075 reads that the box does nothing. The same rooms twice, and other rooms than L7, would refute that |
| L9 | Phase 2; then Phase 3 if it loads | base | The Tower generated live: these buttons turn the cache off themselves |
| L10 | CD Demo | base | Writes `CDDemo`, then opens a map that doesn't ship (may get stuck) |
| L11 | Tick Disable OLG, then Crimson Desert | L10's profile | The fixed demo path from `CD_Desert_Vast_01`; `CDDemo` cleared afterwards |
| L12 | Debug Start Menu → Alien Forest (Act 1), a map that doesn't ship | base | Open question 2: what a missing map does; `bootmenu_info` shows whether a new boot screen appears |
| L13 | Join Game, with `127.0.0.1` | base | A client connection with nothing to join |
| L14 | Start from Clipboard | base | The stuck loading screen of an empty function |
| L15 | Reset Save Game | run 1's end, so there is something to wipe | Open question 1: the profile it leaves, against the 2,992-byte one |

## Skipped, with reasons

| Button | Why |
|---|---|
| Developer Boot Menu: Crimson Desert, Citadel, Ice Complex, Underwater Ruins, Nightmare | The same `DebugBootBiome` as the launch options (RE-075). The Swamp button matched `-BootBiome=Swamp` exactly (run 1). The launch options for these biomes and Nightmare ran in F3 and G run 2. Alien Forest is pressed in L5 |
| Debug Biome | `DebugBootBiome(12)`, as `-BootBiome=Debug_Minimal`: a crash at boot with the cache on, endless loading with it off (G runs 3a, 3b) |
| Play Single Room | Opens `Shelter_SingleLevel`, which isn't in the paks; only an unused generator reads its two drop-downs (RE-075). L12 shows what a missing map does |
| Debug Start Menu: Act 1 Crimson Desert and Citadel; Act 2 Swamp and Underwater; Fog Boss, Citadel Boss, Guardian Prototype, Musician Boss; VFX Test Level, VFX Showcase 2, Crimson Desert Combat, Citadel Time Travel, Alienforest Combat Testing, Collectibles Testing, Multiplayer test, Player Abilities Test, Weapon Showcase, April Demo, Mural Test | Their maps aren't in the paks (RE-075). L12 runs one of them for what a missing map does |
| To Boot Menu | Hidden on the boot level, the only place this menu opens |

## The three open questions (developer-menus.md)

1. The profile that shrank to 2,992 bytes: L15.
2. The new boot screen object at 21:26:44: L12.
3. Resume shown without suspend data: L1 and L2.

## After the series

I remove the mods I installed, record the results in [§J](../README.md#j-the-developer-menus-button-by-button-23-dec-2026-00400110) and the shared notes, and send the run folders to the reverse-engineering session. `Saved_RETest` stays.
