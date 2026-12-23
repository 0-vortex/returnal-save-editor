# Developer menu test sheet (Returnal PC, 23 Dec 2026)

This sheet tests the developer menus' buttons one at a time, one button per launch, in the separate save folder `Saved_RETest` ([§H](../README.md#h-a-separate-save-folder-from-a-launch-option-22-dec-2026-2314)). Your own save is never touched. What each button calls is the reverse-engineering session's reading of the game's code, button by button, in [`developer-menus.md`](../../reverse-engineering/developer-menus.md) (RE-075); none of it is tested yet. These runs check it in game.

**Every run is a developer path, not normal play.** A run shows what a button does to a fresh profile, not what normal play would have written.

**Results:** runs 1–6 were run on 23 Dec 2026; see [§J](../README.md#j-the-developer-menus-button-by-button-23-dec-2026-00400110).

**The remaining buttons and the debug settings** are read in code in [`developer-menus.md`](../../reverse-engineering/developer-menus.md). The few checks the code can't settle are listed there and run only when the user says so.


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
