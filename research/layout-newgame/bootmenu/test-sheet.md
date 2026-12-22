# Developer menu test sheet (Returnal PC, 23 Dec 2026)

This sheet tests the developer menus' buttons one at a time, one button per launch, in the separate save folder `Saved_RETest` ([§H](../README.md#h-a-separate-save-folder-from-a-launch-option-22-dec-2026-2314)). Your own save is never touched. The "Calls" columns are what the reverse-engineering session read in the game's code (RE-059 for the first menu, RE-070 for the second); none of it is tested yet. These runs check it in game.

**Every run is a developer path, not normal play.** A run shows what a button does to a fresh profile, not what normal play would have written.

## Setup, once

I do this with the game closed, after your go-ahead:
1. Install BootMenu 0.1.0 and LayoutCheck into `ue4ss/Mods/`.
2. Keep the current `Saved_RETest` profile as the base. It's a reset profile with the settings wizard done and only `MalignantKeyMigrated` among its flags. Before each run I put it back, so every run starts from the same state. Only `Saved_RETest` is written, never `Saved/`.
3. Optional: copy your `Engine.ini` and `GameUserSettings.ini` from `Saved/Config` into `Saved_RETest/Config`, so the tests run with your performance settings instead of the defaults. I'll show you what's in them first.

You set this once:
- Steam offline.
- The same launch options for every run: `-fullscreen -BootBiome=CrimsonCity -saveddirsuffix=RETest`

## Each run

1. Launch and wait for the idle boot screen.
2. `~`, then `bootmenu` (or F11).
3. Press the run's button. For a run in the second menu, press "Debug Start Menu" first.
4. Once it has loaded, run `biome_info` and `biome_cache`. Open the pause menu: is Suspend Cycle offered? Do you have a weapon?
5. `quit`, then tell me "done", with anything you saw.

I then save the logs and what the game wrote, and compare them with the matching launch-option run.

**Unconfirmed variable in every run:** `-BootBiome=CrimsonCity` is still on the launch line when a button starts the game. If a button loads nothing, that may be why.

## Core runs (about 4 minutes each)

| Run | Menu → button | Calls (read in code) | Compare with | Why |
|---|---|---|---|---|
| 1 | Developer Boot Menu → "Swamp" (Echoing Ruins) | `DebugBootBiome(2)`, after setting `HMQ.LevelGenCacheEnabled` from the checkbox | F3's `-BootBiome=Swamp`: `ActComplete01`, `SwampMode`, `HouseKeyFound`, `HouseComplete01`–`03`, `A2_SW_000_WakeUp`, and Suspend offered | The developers' own Act 2 start: the same flags as the launch option, or not |
| 2 | Developer Boot Menu → "START GAME" | `StartGame(false)` | a New Game on a fresh save | The plain start, from the menu |
| 3 | Developer Boot Menu → "Benchmark" | its event (`m 9210`); what it runs isn't read yet | – | Maybe a repeatable performance number for your settings |
| 4 | Debug Start Menu → "Settings" (screenshot, then back), then "House 1" | Settings opens `WBP_DebugSettingsMenu`. House 1 opens `AF_House_01` with `HouseIndex=1` and sets the `HouseComplete` flags up to the house before it, clearing the rest | – | What the debug settings offer; a house sequence started from the menu |
| 5 | Developer Boot Menu → "Resume" | `StartGame(true)` | – | The code should hide this button without a valid suspended cycle, but it showed (RE-059's open question) |

## Optional runs

| Run | Menu → button | Calls (read in code) | Compare with |
|---|---|---|---|
| 6 | Developer Boot Menu → "Crimson Desert" | `DebugBootBiome(4)` | F's `-BootBiome=CrimsonDesert`. If it and run 1 both match, the other four biome buttons need no run |
| 7 | Developer Boot Menu → "Timeless Tower" Phase 2 | `DebugTTBiome` | G run 4 (`-TTBoot=1`) |
| 8 | Developer Boot Menu → "Timeless Tower" Phase 3 | `DebugTTBiome` | G run 5 (`-TTBoot=2`) |
| 9 | Developer Boot Menu → "Nightmare" | its event (`m 6160`) | G run 2 |
| 10 | Developer Boot Menu → tick "Disable OLG", then "Crimson Desert" | sends `HMQ.LevelGenCacheEnabled 0` first: live generation | G run 3b: endless "Loading Generator" |
| 11 | Debug Start Menu → "CD Demo" | sets the flag `CDDemo` | – |
| 12 | Debug Start Menu → "Reset Save Game", starting from run 1's profile so there is something to wipe | resets and stores the profile at once, without asking | the 2,992-byte RETest profile after test I |
| 13–17 | Debug Start Menu → "House 2" to "House 6" | as run 4 | run 4 |

## Waiting on the reverse-engineering session

| Button | What is missing |
|---|---|
| The Debug Start Menu buttons for the four other maps that ship: `CD_BossRoom_03`, `NM_Theia_00`, `Shelter_IceComplex_AngenContent` and `Social_Empty_Sandbox` | Which button opens which (asked). Social Sandbox only with Steam offline |
| "Start from Clipboard" | What `DebugImportMapFromClipboard` expects on the clipboard (asked) |

## Skipped

| Button | Why |
|---|---|
| "Debug Biome" | Debug_Minimal: G run 3a crashed at boot |
| The other Debug Start Menu buttons (the Act columns, the boss buttons, the test and demo levels), apart from those that open the four maps above | Their maps don't ship (RE-070), so they can't load anything |
| "Join Game", "Multiplayer test" | Network |

## After the series

I remove both mods and record the results in [§I](../README.md#i-the-developer-boot-menu-22-dec-2026-23162327) and the shared notes. `Saved_RETest` stays.
