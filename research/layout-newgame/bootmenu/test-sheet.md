# Developer menu test sheet (Returnal PC, 23 Dec 2026)

This sheet tests the developer menus' buttons one at a time, one button per launch, in the separate save folder `Saved_RETest` ([§H](../README.md#h-a-separate-save-folder-from-a-launch-option-22-dec-2026-2314)). Your own save is never touched. What each button calls is the reverse-engineering session's reading of the game's code, button by button, in [`developer-menus.md`](../../reverse-engineering/developer-menus.md) (RE-075); none of it is tested yet. These runs check it in game.

**Every run is a developer path, not normal play.** A run shows what a button does to a fresh profile, not what normal play would have written.

**Results:** core runs 1–6 were run on 23 Dec 2026; see [§J](../README.md#j-the-developer-menus-button-by-button-23-dec-2026-00400110). The optional runs weren't done.

## Setup, done 23 Dec

- BootMenu 0.1.0 and LayoutCheck are in `ue4ss/Mods/`. From run 6 on, LayoutCheck is version 1.0.0 from the `returnal-mods` repo. Runs 1–5 had the copy that used to be in this folder, which has the same commands.
- The base profile is a reset profile with the settings wizard done and only `MalignantKeyMigrated` among its flags. Before each run I put it back (or another run's end state, where a run says so). Only `Saved_RETest` is written, never `Saved/`.
- Your `Engine.ini` and `GameUserSettings.ini` are copied into `Saved_RETest/Config`, so the tests run with your performance settings.
- Steam offline. Every map button opens its map as a listen server, so offline matters.
- The same launch options for every run: `-fullscreen -BootBiome=CrimsonCity -saveddirsuffix=RETest`

## Each run

1. Launch and wait for the idle boot screen.
2. `~`, then `bootmenu` (or F11).
3. Press the run's button. For a run in the second menu, press "Debug Start Menu" first.
4. Once it has loaded, run `biome_info` and `biome_cache`. Open the pause menu: is Suspend Cycle offered? Do you have a weapon?
5. `quit`, then tell me "done", with anything you saw.

I then save the logs and what the game wrote, and compare them with what the code reading predicts.

## Core runs (about 4 minutes each)

| Run | Menu → button | Calls (RE-075, read in code) | Expected | Why |
|---|---|---|---|---|
| 1 | Developer Boot Menu → "Swamp" | `DebugBootBiome(2)`, the same code as `-BootBiome=Swamp` | `SwampMode`, `HouseKeyFound`, `HouseComplete01`–`03`, `ActComplete01`; Echoing Ruins; Suspend offered as in F3. `A2_SW_000_WakeUp` isn't written by the button | The developers' own Act 2 start, against the launch option. **If Suspend Cycle is offered, leave with it instead of `quit`:** that gives run 8 a real suspended cycle |
| 2 | Developer Boot Menu → "Timeless Tower" | `DebugTTBiome(BC_TimelessTower_p1)`, Tower phase 1 | Clears `TTSkipToP2`, `TTSkipToP3` | Tower phase 1 has not been seen yet (RE-014) |
| 3 | Debug Start Menu → "Reaper Boss" | `OpenLevel` on `CD_BossRoom_03` (ships), as a listen server | No biome entered. **Wipes every gameplay flag of the profile:** the boss applies its own player loadout, which clears all flags, then sets its own flags, a weapon and items (RE-075, read after the run) | Straight to a boss room: practice for the speedrunners |
| 4 | Debug Start Menu → "Theia Prototype" | `OpenLevel` on `NM_Theia_00` (ships), as a listen server | The same: **wipes every gameplay flag** | The same |
| 5 | Debug Start Menu → "Ice Complex" | `OpenLevel` on `Shelter_IceComplex_AngenContent` (ships), as a listen server | The same | The only Act-column map that ships |
| 6 | Debug Start Menu → "Settings" (screenshot, then close it), then "House 1" | Settings shows `WBP_DebugSettingsMenu`. House 1 runs `SetupHouseFlags(1)`, then opens `AF_House_01` with `HouseIndex=1` | Settings:<br>- tick boxes that set tweakables at once: aim profile override, focus-aim override, climber mode, sticky ledges, capture mode, hide god mode;<br>- aim-input display, mesh collision and camera probe switches, and a test voice line;<br>- rumble, volumes and voice language on Apply or OK, which write the profile's settings;<br>- a "Levelgen" seed box that most likely does nothing.<br>House 1 clears `HouseComplete01`–`06` | What the debug settings offer; a house started from the menu |

## Optional runs

| Run | Menu → button | Calls (RE-075) | Expected |
|---|---|---|---|
| 7 | Developer Boot Menu → "Resume", without suspend data | `StartGame(true)` | A new cycle. The button should be hidden without a valid suspended cycle, but it showed (open) |
| 8 | Developer Boot Menu → "Resume", from run 1's suspended cycle | the same | Resumes run 1's cycle |
| 9 | Developer Boot Menu → "START GAME" | `StartGame(false)`: Echoing Ruins if `SwampMode` is set, otherwise Overgrown Ruins | A normal new cycle in Overgrown Ruins |
| 10 | Developer Boot Menu → "Benchmark" | the game's regular PC benchmark (`AF_Benchmark_Boot`), the same one as in the graphics settings | The export lands in `Documents/My Games/Returnal/BenchmarkResults/`, in the CrossOver bottle's user folder. What it does after returning to the boot screen is open |
| 11 | Developer Boot Menu → tick "Disable OLG", then "Alien Forest" | `HMQ.LevelGenCacheEnabled 0`, then the biome: live generation | Unknown. G run 3b loaded forever, but that was Debug_Minimal; each biome has its own live generator |
| 12 | Developer Boot Menu → "Phase 2" (or "Phase 3") | `DebugTTBiome`, and it turns the layout cache off by itself, unlike `-TTBoot` | Generated live, so the layout can't be compared with G runs 4 and 5. The cache stays off for the rest of that session |
| 13 | Debug Start Menu → "Alien Forest" (Act 1) | a map that doesn't ship | What a missing map does. Maybe back to the boot screen (hypothesis) |
| 14 | Debug Start Menu → "Reset Save Game", from run 1's profile, so there is something to wipe | `ResetSaveGame(self, false)`, `StoreSaveGame`, without asking | Progress gone, settings kept: the 2,992-byte profile after test I |
| 15 | Debug Start Menu → "Start from Clipboard" | an empty function in this build | A loading screen that stays up |
| 16 | Debug Start Menu → "Social Sandbox" | opens `Social_Empty_Sandbox` (ships) | Unknown |
| 17–21 | Debug Start Menu → "House 2" to "House 6" | as run 6 | `HouseComplete` flags set below the chosen house |
| 22–23 | Debug Start Menu → "CD Demo"; then a second launch from that profile: tick "Disable OLG", then "Crimson Desert" | CD Demo writes `CDDemo`, then opens a map that doesn't ship. Its only reader is the live Crimson Desert generator, which then builds a fixed demo path and clears the flag | A fixed path starting with `CD_Desert_Vast_01` |

## Skipped

| Button | Why |
|---|---|
| The other biome buttons and "Nightmare" | The same `DebugBootBiome` as the launch options already tested (F, F3, G run 2) |
| "Debug Biome" | `-BootBiome=Debug_Minimal`: a crash at boot, or endless loading (G run 3) |
| "Play Single Room" | Can't work: its map doesn't ship, and it lists maps, not room variants |
| The other Debug Start Menu buttons | Their maps don't ship |
| "Join Game", "Multiplayer test" | Network |

## After the series

I remove both mods and record the results in [§I](../README.md#i-the-developer-boot-menu-22-dec-2026-23162327) and the shared notes. `Saved_RETest` stays.
