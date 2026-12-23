# The developer menus, button by button

What each button of the two developer menus does, read through to its effect: what it calls in Blueprints and in
native code, what it writes, what it leaves behind and what can crash or hang. Read from the packages and binaries
of the Steam build of 25 Apr 2023; findings RE-059, RE-070, RE-075 and RE-087 to RE-091 in [`README.md`](README.md).
**Status of every row: read in code**, unless a row says a test confirmed it. The menus themselves were seen in game
on 22 Dec 2026 (layout-newgame §I); four buttons were run on 22–23 Dec (the layout session's `devmenu` runs 1 to 6,
checked here in their saves, logs and crash report).

**Reading finished on 23 Dec 2026.** Every button and control is followed to its end below. What is left for a
person is in [the last section](#what-a-person-is-still-needed-for): one launch, and a second only if the
benchmark button matters. **Read in outline only**, and marked so where it comes up: Join Game's network path, the
benchmark result screen's own branches, the middle states of the loading screen, the Epic net driver's listen call,
and what the console command `showdebug` draws.

How it was read: the widget tree gives each button's label; the class's `ComponentDelegateBinding` gives the function
bound to each button (several functions still carry an older widget name, so the function name is not the button);
`scripts/bp-trace.py` follows that function through the ubergraph; `scripts/bp-index.py` finds who else calls a
function; `scripts/atlas.py` gives the native function behind a call and prints it; `scripts/fn.sh` prints a function
of any other module. `m 3088` is a bytecode offset in the ubergraph. An address is in the game module unless it says
"engine" (`Returnal-Engine-Win64-Shipping.dll`) or "HMQScreen" (`Returnal-HMQScreen-Win64-Shipping.dll`).

"Ships" means a map of that name is in the paks.

## The three questions the test of 22 Dec left open

All three are settled by reading, together with the files that test left (the layout session's `bootmenu-test/` and
`devmenu/base/` folders: its mod log and the three saves the game wrote at the end).

### 1. What opening a map that does not ship does

- **Answer: no map is loaded. The game takes the failed travel for a disconnect and loads the boot map again.**
  Status: read in code, in the engine and the game; untested in game. RE-088.
- Step by step:
  1. The button puts up the loading screen, pops every screen and calls the engine's `OpenLevel` (engine
     `0x18068e300`), which sets a travel to `<map>?listen` (`0x18068e4d4`).
  2. On the next tick the engine builds the URL. A map name it cannot find in the packages makes the URL invalid
     (engine `0x180b51d46`, `0x180b51e97`). `Browse` stops at once with "Invalid URL" and a travel failure
     (`0x180b24d52`–`0x180b24ec4`), and the tick adds a second one (`0x180b47f97`). **The map loader is never
     reached**, so the current world stays as it is.
  3. Each failure runs the engine's `HandleTravelFailure` (engine `0x180b35810`): it tells the game instance (the game
     does not override that event), cancels a pending join, and calls the disconnect handlers with the world's net
     driver (`0x180b25c20`).
  4. The game mode's handler aborts the match (`ATouristGameMode::HandleDisconnect`, `0x180502a80`). The online
     session's handler (`0x18053b6f0`) lets the engine set a travel to `?closed`, pops every screen, and replaces the
     travel with `boot?listen?disconnected?ReturningFromMP` (`+0x229`).
  5. The boot map loads. Its level script calls `ATouristGameMode::OnBootLevelReady` (`0x18050d630`), which takes the
     loading screen down, resets the level scripts and pushes a new boot screen. The boot then runs as at launch:
     idle with `-BootBiome=CrimsonCity` on the launch line, a game start without it.
- **The loading screen** leaves only after a map has loaded and a hide was asked for: `OnPostLoadMap` moves it out of
  its waiting state (HMQScreen `0x18002d2e0`), and `OnBootLevelReady` asks for the hide. So here it goes away by
  itself. Its states in between are read in outline.
- **One condition, a runtime fact: the world must have a net driver.**
  - The game mode's handler reads the driver's name without a null check (`+0x4b`); the session handler does check
    (`+0x2c`). **Without a driver the same click crashes: access violation reading `0x190` at `0x180502acb`.**
  - Every map, the boot map included, is opened with `listen` (`LocalMapOptions=?listen?` in `DefaultEngine.ini`;
    engine `0x180b3e0d8` starts the listening), so a world normally has one: an `IpNetDriver`, or the Epic one when
    its online subsystem is there (`WindowsEngine.ini`).
  - The social manager destroys it when its connection status goes from connected to not, and listens again on
    reconnect (`UTouristSocialManager::SetConnectionStatus`, `0x1804dc0e0`, `+0x20e` and `+0x110`). The status starts
    as "not connected", so a session that never connected (Steam offline from the start) keeps the driver.
  - Whether the listen call itself succeeded on a given machine is not in the code. `bootmenu_info` of the `BootMenu`
    mod 0.2.0 prints the driver.
- A new boot screen object is what the mod found at 21:26:44 UTC on 22 Dec. That fits this path, and fits the game's
  own Exit to Main Menu as well; the record does not say which happened.

### 2. Why Resume was shown

- **Answer: because a resume point existed when the menu was shown.** Status: read in code; it fits the files; which
  showing the screenshot is from is not on record. RE-089.
- The show event hides the button unless the validity save in memory has `bSuspendAndResumeDataValid`
  (`m 3582`–`m 3683`, `SetVisibility(2)`, hidden). Nothing else decides it: not the suspend file, not the launch line.
  The button is a plain `FocusHoveringButton` with no visibility binding. A validity save the game had to create
  starts with the flag clear (its constructor, `0x1804eb8d0`).
- The menu was shown twice in that run: at 21:22:19 and, on a new boot screen object, at 21:26:44 (the mod's log).
- The files the game wrote ten seconds after the second showing prove that a cycle had been started and a resume point
  saved in between:
  - the validity file holds `SusResSaveVersion`, and the only code that writes that field is `SaveSuspendData`
    (`0x1804d8562`); the folder had no validity file before the run (the layout session's listing after H);
  - the profile holds `AFLevelGenTemplates1 = [Hex, Flat]`, a template deck with one entry taken, which only a level
    generation leaves (RE-085).
- So by the code Resume was hidden at the first showing and visible at the second. The screenshot fits the second.

### 3. Whether Reset Save Game accounts for the 2,992-byte profile

- **Answer: yes, on every point that can be checked.** Status: read in code; it fits the files; the click itself was
  not recorded. RE-090.
- `Reset Save Game` is `TouristGameplayStatics.ResetSaveGame(self, false)` and `StoreSaveGame(self)`. The first
  (`0x1805139a0`) calls the game instance's reset with all three saves selected (`0x180513840`, mask 7). With
  `bResetSettings` false each existing save runs its own `ResetGameData`; with true each would be replaced by a new
  object. The second marks the profile dirty so it is written.
- What the three resets do, and what the files show:

  | Save | Its reset | The file of 22 Dec |
  |---|---|---|
  | Profile | the native reset (`0x180545280`) clears the game data and keeps the settings; `BP_SaveGame` then clears its two intro stamps and the intro counter. It does not touch the other variables declared in the Blueprint | 2,992 bytes: no flag but `MalignantKeyMigrated`, which the game adds itself; the settings and the settings wizard's "done" marks still there; and the Blueprint's deck variable `AFLevelGenTemplates1` still there |
  | Suspend | reset to empty | an empty suspend save |
  | Validity | clears `bSuspendAndResumeDataValid` and `ResumeFailureCount`, **not** `SusResSaveVersion` (`0x180513600`) | only `SusResSaveVersion` |

- All three files carry the same second, 21:26:54 UTC: one action wrote them together, which a reset of all three
  saves does and a new cycle or a death does not.

## Developer Boot Menu

`UI/BootMenu/WBP_BootMenu`, the overlay `Overlay_DeveloperMenu`; the biome logic is in its child
`WBP_BootMenuInternal`. Shown by the screen's own `DevShowMenu` (RE-059), which runs four steps (`m 3440`): show the
overlay, give START GAME the focus, push the Debug Start Menu at once if the project setting `BootMenuType` is 2,
and hide Resume unless a resume point is valid.

**What every biome button ends in** (`LaunchBiome(BiomeConfig, ResumeSave, ResetPlayerBiomeConfig)`, `m 9369`):

1. The screen fades out. If a launch is already running (`Launching`), nothing more happens.
2. Hide the developer overlay; `ResetHMQLevelScripts()`.
3. With `ResetPlayerBiomeConfig`: `ProficiencyComponent.Reset(false)` and `GiveDefaultWeapons(true, true)` on the
   local player (`Reset Player Biome Config`).
4. Two frames later: `BiomeTransitionManager.EnterBiome_Async(BiomeConfig, 2, 'None')`,
   `StartGameTransitionScreen(self, 0, BiomeConfig)`, `SaveGame.SetAutoControllerPreset(false)`.
5. With `ResumeSave` instead: `ValidateResumePointIntegrity()`; if that fails, `StartGame(false)`, a new cycle; if it
   holds, `ResumeStarted()`, `LoadPlayerSuspendData`, `EnterBiomeFromBiomeTransitionSaveData_Async`, transition
   screen mode 3.

This is the developers' own way to call what the sessions called by hand: set the flags, set the restart biome
(`BiomeManager.SetRestartBiomeConfig`), reset the player, then `EnterBiome_Async(config, 2, 'None')`. The launch
option `-BootBiome=` runs the same `DebugBootBiome` (`CmdBootBiome`), so a biome button and the launch option do
the same thing.

| Button | Widget, event | Calls | Writes | Notes |
|---|---|---|---|---|
| START GAME | `WBP_DebugButton_Start`, OnClicked, `m 3088` | `StartGame(false)`: `LaunchBiome(BC_Swamp if SwampMode else BC_AlienForest, false, true)` | nothing itself | the normal new cycle (RE-010), the same call the boot makes by itself |
| Alien Forest | `Button_QuickStart_AF`, OnPressed, `m 9903` | `CheckBoxToOLG()`, `DebugBootBiome(1)`: restart biome `BC_AlienForest`, `LaunchBiome(BC_AlienForest, false, true)` | clears `SwampMode` | as `-BootBiome=AlienForest`, confirmed in game (RE-012) |
| Crimson Desert | `Button_QuickStart_CD`, `m 9853` | `DebugBootBiome(4)`: restart biome `BC_AlienForest`, launch `BC_CrimsonDesert` | clears `SwampMode` | as RE-012 |
| Citadel | `Button_QuickStart_CI`, `m 9858` | `DebugBootBiome(3)`: restart biome `BC_AlienForest`, launch `BC_Citadel` | clears `SwampMode` | as RE-012 |
| Swamp | `Button_QuickStart_SW`, `m 9205` | `DebugBootBiome(2)`: `SetSwampFlags()`, restart biome `BC_Swamp`, launch `BC_Swamp` | `SwampMode`, `HouseKeyFound`, `HouseComplete01`–`03`, `ActComplete01`; and, when `FirstPlayInSwamp` is not set, the session flag `ActStart02` | **confirmed in game for the button** (run 1): biome 2, layout `Swamp_C/0/x11/3668802828`, exactly these flags plus the game's own `A2_SW_000_WakeUp`, and a valid suspended cycle, as `-BootBiome=Swamp` |
| Ice Complex | `Button_QuickStart_IC`, `m 5546` | `DebugBootBiome(7)`: restart biome `BC_Swamp`, launch `BC_IceComplex` | **`SwampMode` only** | as RE-012 |
| Underwater Ruins | `Button_QuickStart_UR`, `m 5717` | `DebugBootBiome(5)`: restart biome `BC_Swamp`, launch `BC_UnderwaterRuins` | **`SwampMode` only** | as RE-012 |
| Timeless Tower | `Button_QuickStart_TT`, `m 6193` | `CheckBoxToOLG()`, `DebugTTBiome(BC_TimelessTower_p1)`: restart biome `BC_TimelessTower_p1`, launch it | clears `TTSkipToP2`, `TTSkipToP3`; session flags `TTPhase0Complete`, `TTPhase1Complete` off, counter `TTPhaseCount` 0 | **Tower phase 1, confirmed in game** (run 2): biome 13 (`TimelessTower`), layout `TimelessTower_Phase1_C/00/x0x/645814981`, no flag added to a fresh profile, no suspended cycle on arrival. The same call as `-TTBoot=0` and `-BootBiome=TimelessTower` |
| Phase 2 | `Button_TT_Phase2`, `m 10160` | `SetOLGState(false)`, `DebugTTBiome(BC_TimelessTower_p2)`: restart biome `BC_TimelessTower_p1`, launch phase 2 | `TTSkipToP2` set, `TTSkipToP3` cleared; session flag `TTPhase0Complete` on, `TTPhaseCount` 1 | **turns the layout cache off** (`HMQ.LevelGenCacheEnabled 0`) whatever the checkbox says; `-TTBoot=1` does not |
| Phase 3 | `Button_TT_Phase3`, `m 10221` | `SetOLGState(false)`, `DebugTTBiome(BC_TimelessTower_p3)` | `TTSkipToP3` set, `TTSkipToP2` cleared; session flags `TTPhase0Complete`, `TTPhase1Complete` on, `TTPhaseCount` 2 | cache off, as above |
| Disable OLG | `OLGBox`, a checkbox | read by `CheckBoxToOLG()` before each biome button: ticked sends `HMQ.LevelGenCacheEnabled 0`, unticked sends `1` | the console variable, for the session | starts ticked when the variable is 0. Ticked means live generation, not the cached layouts (RE-004). The same console variable was set by hand in the layout session's run G 3b |
| Debug Start Menu | `Button_DebugStartMenu`, OnClicked, `m 9898` | `PushScreenByClass(WBP_MainMenu_C)` | nothing | opens the second menu, below |
| Debug Biome | `Button_QuickStart_DM`, `m 4755` | `DebugBootBiome(12)`: `LaunchBiome(BC_DebugMinimal, false, true)` | nothing | as `-BootBiome=Debug_Minimal`: crashes with the cache on, loads forever with it off (RE-014) |
| Nightmare | `Button_QuickStart_NM`, `m 6146` | `DebugBootBiome(10)`: `LaunchBiome(BC_Nightmare, false, true)` | nothing | as `-BootBiome=Nightmare` (RE-014) |
| Benchmark | `Button_QuickStart_BM`, `m 9210` | `GameInstance.BenchmarkManager.StartBenchmark(None)` (`0x1805c9620`): pops every screen, remembers the current level and opens the benchmark map | nothing in the profile | the game's regular PC benchmark, the one in the graphics settings; the map `AF_Benchmark_Boot` ships. The result screen has an export: a `.csv` named with the date in `<Documents>/My Games/Returnal/BenchmarkResults/`. **Where it returns:** the button passes no screen class, so `StartBenchmark` leaves `bBenchmarkLaunchedFromSettings` clear (it sets it only for a class other than the boot video settings, `0x1805c9834`), and `EndBenchmark` does nothing more than stop the measuring (`0x1805a9ee2`). The result screen then opens the boot map (`WBP_BenchmarkResult` `m 7959`–`m 8071`). On the boot screen both flags are clear, so neither `ReturnFromBenchmark` nor the boot video settings come up (`m 7609`–`m 7952`): **the normal boot runs**, as at launch. The result screen's own branches are read in outline only |
| Resume | `Button_QuickStart_Resume`, `m 6177` | `StartGame(true)`: `LaunchBiome(…, true, true)` | nothing itself | hidden unless the validity save's flag is set when the menu is shown (question 2 above). The flag alone shows it: if the suspend save behind it is unusable, `ValidateResumePointIntegrity` fails, the suspend data is cleared and **a new cycle starts** (step 5 above) |

## Debug Start Menu

`UI/MainMenu/WBP_MainMenu`, pushed by the button above.

**What every "open a map" button does:** `ShowLoadingScreen` named after the map, then `PopAllScreens(self, true)` and
`OpenLevel(self, <map>, true, "listen")`. The option is always `listen`: the map is opened as a listen server. No
biome is entered and no generator runs, and the button itself writes no flag unless the row says so. Most of these
maps are not in the paks: they are the developers' old persistent maps (`Shelter_*`) and test maps. **A button whose
map does not ship loads nothing and ends on the boot screen again**, or crashes if the world has no net driver
(question 1 above); every row with "no" in the last column is that case.

**What the opened map then does is another matter.** A map opened this way runs in boot mode 0 (`SingleRoomPIE`).
Every boss (`BP_BossBase`, `m 6488`) checks for that mode and then applies its own developer loadout to the player:
`ApplyPlayerPreset` → the cheat manager's `ApplyLoadout(<the boss's PlayerLoadout>, player)`. With the base
loadout's defaults that **clears every gameplay flag of the profile** (`SaveGame.ClearAllFlags()`), then writes the
loadout's own flag list and the eight "tutorial" flags (`SetAllTutorialFlag`: `FirstPlay`, `FirstTimeSecondPlay`,
`LockOnEnabled`, `CombatEnabled`, `StartWithWeaponProficiency`, `PistolIntro`, `AltFireUnlocked`, `MistIntroduced`),
gives a random weapon from the loadout's list, proficiency, artefacts and parasites (each sets its `Discovery_…`
flag), money, health and a random Clarity of 1 to 5. It needs a cheat manager on the player controller; UE4SS turns
that on (RE-020), and the runs had it. Without one the loadout is most likely skipped: hypothesis.

| Button | Widget, `m` | Map opened | Extra | Ships |
|---|---|---|---|---|
| **Act 1** Alien Forest | `Button_AlienForest`, 28421 | `Shelter_AlienForest` | | no |
| Crimson Desert | `Button_CrimsonDesert`, 31269 | `Shelter_CrimsonDesert_AngenContent` | | no |
| Citadel | `Button_Citadel`, 30106 | `Shelter_Citadel` | | no |
| **Act 2** Swamp | `Button_Swamp`, 29363 | `Shelter_Swamp` | | no |
| Ice Complex | `Button_IceComplex`, 31334 | `Shelter_IceComplex_AngenContent` | | yes, and **it crashes** (run 5, in game): access violation reading `0xf0` about 2 s into the load. Read from the report's stack: the map's generator sets up room streaming (`ALevelGenBaseActor::OnAssetsLoaded` → `ActivateStreamingBehavior` → `ALevelGenRoomStreamingActor::Setup` → `SetupLevelChunk`), and `SetupLevelChunk` copies the LOD suffix (`LevelLODSuffix`, `+0xf0`) from the current biome's config, which the biome manager holds at `+0x180` (`0x18036967a`–`0x180369693`). No biome was entered, so the config is null and the read lands on `0xf0` |
| Underwater | `Button_Underwater`, 31227 | `Shelter_UnderwaterRuins` | | no |
| Fog Boss | `Button_FogBoss`, 31222 | `Shelter_SingleLevel` | sets the game instance's `SingleLevelName` to `AF_Boss_01` and `SingleLevelBiome` | no (the boss map ships, the loader map does not) |
| Citadel Boss | `Button_CitadelBoss`, 31289 | `Shelter_SingleLevel` | `SingleLevelName` `CI_PreBoss_00` | no |
| Reaper Boss | `Button_ReaperBoss`, 31314 | `CD_BossRoom_03` | the boss's loadout is `BPDA_PlayerLoadout_CrimsonDesert_Boss_Baseline` | yes. **Confirmed in game** (run 3): boot mode 0, no biome; the profile gained the base list's 12 flags and the 4 tutorial flags it did not have, GooGun trait records and Clarity 2 |
| Guardian Prototype | `Button_GuardianBoss`, 31349 | `TheGuardian_Prototype` | | no |
| Theia Prototype | `Button_Theia`, 31475 | `NM_Theia_00` | the boss's loadout is `BPDA_PlayerLoadout_Citadel` | yes. **Confirmed in game** (run 4): boot mode 0, no biome; 45 new flags (the Citadel list, the tutorial flags, and discovery and collected flags of the items given), CrystalGun trait records, Clarity 3, and the profile's achievement counter `GainClarity` 1 |
| Musician Boss | `Button_MusicianBoss`, 31490 | `Swamp_Boss_Arena` | | no |
| House 1 to 6 | `Button_House1`…`6`, 31279, 31319, 31324, 31284, 31354, 31359 | `AF_House_01`, with `listen?HouseEnabled=1?HouseConditions=1?HouseIndex=<n>` | `SetupHouseFlags(n)` first: **writes the profile**, `HouseComplete01`…`06` set below `n` and cleared from `n` up. The house map's own script reads the options | yes. **Confirmed in game** for House 1 (run 6): the house map loads in boot mode 0 with no biome; the profile gained `A1_AF_135_HouseA`, the house's own flag. The base profile had no `HouseComplete` flag to clear |
| Crimson Desert Combat | `CrimsonDesertCombat`, 31149 | `Shelter_CrimsonDesert_Combat` | | no |
| Citadel Time Travel | `CitadelTimeTravel`, 31217 | `Shelter_Citadel_Past` | | no |
| Alienforest Combat Testing | `AlienforestCombatTesting`, 30360 | `Shelter_LevelType` | | no |
| Collectibles Testing | `AllCollectibles`, 31144 | `EmptySandbox_AllCollectibles` | | no |
| Social Sandbox | `SocialSandbox`, 31274 | `Social_Empty_Sandbox` | the map holds chests, collectibles, a bedroll, destructibles and one enemy spawner (`BP_SpawnerSphere_SocialAvengeEnemy`); its own script only streams a `PostProcess` sublevel in. No boss, so no developer loadout is applied; no generator, so not the Ice Complex crash | yes |
| Multiplayer test | `Button_Multiplayer_Testroom`, 31344 | `EmptySandbox_Multiplayer` | | no |
| VFX Test Level | `Button_VfxShowcase`, 30365 | `vfx_test_level` | | no |
| VFX Showcase 2 | `Button_VfxShowcase2`, 30370 | `vfx_showcase_03` | | no |
| Player Abilities Test | `Button_PlayerAbilitiesTest`, 31299 | `PlayerAbilityTest` | | no |
| Weapon Showcase | `Button_WeaponShowcase`, 31304 | `CI_WeaponShowcase` | | no |
| April Demo | `Button_AprilDemo`, 31339 | `Shelter_AlienForest_AprilDemo` | | no |
| Mural Test | `Button_MuralTest`, 31329 | `AF_ExitIce` | | no |
| CD Demo | `Button_CDDemo`, 31399 | `Shelter_CrimsonDesert_AngenContent` | **writes the profile flag `CDDemo`** first. Its one reader is the live Crimson Desert generator (`BP_AngenLevelGen_CrimsonDesert_TE`, `Desert` and `DesertSecondary`): with the flag it builds a fixed demo path starting with the room `CD_Desert_Vast_01`, then clears the flag. That only runs with the layout cache off | no |

The other buttons:

| Button | Widget, `m` | Calls | Notes |
|---|---|---|---|
| Reset Save Game | `Button_ResetSave`, 28593 | `ResetSaveGame(self, false)`, `StoreSaveGame(self)` | **wipes the profile's progress at once**, settings kept, and resets the suspend save and the validity save with it. No question asked. What survives: the settings, the variables `BP_SaveGame` declares itself (the template decks, the UI colours), and the validity save's version field (question 3 above) |
| Start from Clipboard | `Button_Clipboard`, 30220 | hides the menu, shows a loading screen, `DebugGameplayStatics.DebugImportMapFromClipboard` | **the function is empty in this build** (its thunk calls a bare `ret`, shared with 16 other debug functions). Nothing is parsed and nothing loads. **The loading screen then stays for good:** it leaves only after a map load (HMQScreen `0x18002d2e0`), and none comes |
| Play Single Room | `Button_PlaySingle`, 30441 | needs both drop-downs; sets `SingleLevelName` (the chosen text up to " (") and `SingleLevelBiome` (the chosen number), opens `Shelter_SingleLevel` | **cannot work:** that map does not ship, so the click ends like any missing map (question 1); and the only reader of the two values is the generator `BP_AngenLevelGen_TechDebug`, which no shipped map uses |
| its first drop-down | `ComboBox_LevelNames`, 30375 | `TouristGameplayStatics.GetLevelList(false)`: every map under `/Game/Maps`, without the `_LOD`, `_Lights` and `_Audio` sublevels | a list of map names, not of room variants |
| its second drop-down | `ComboBox_Biomes`, 31232 | `BiomeManager.GetAllBiomes()`, as numbers | |
| Join Game, with the address box | `Button_JoinGame`, 28426; `JoinAddress` | `OpenLevel(self, <the text>, true, "")` | **network:** a text the engine takes for an address (`127.0.0.1` by default) starts a pending connection as a client, and the game stays where it is meanwhile. When the connection fails the two disconnect handlers of question 1 run with the pending driver: either the game stays in the map and listens again (`ShouldRemainInMapOnNetworkError`, `AbortPendingNetGameTravel`), or it travels to the boot map as in question 1. A text that is no address is a map name: a missing map. **Read in outline:** the engine's time-out and the game's network error notice are not followed |
| Settings | `Button_Settings`, 28617 | adds `UI/DebugUI/WBP_DebugSettingsMenu` to the screen, or closes it | see "The debug settings" below; seen in game (run 6) |
| Credits | `Button_Credits`, 31495 | `PushScreenByClass(WBP_PushableCreditsScreen_C)` | |
| To Boot Menu | `Button_ToBootMenu`, 31430 | `HMQOpenLevel(/Game/Maps/System/Boot)` | hidden while the current level is the boot level. The boot then runs as at launch: it starts the game unless the launch line keeps it idle |
| not shown | `Button_CrimsonCity`, `Button_FloraTest`, `Button_Spawnallrooms`, `Button_VisualTarget`, `Button_UnderwaterVisualTarget` | maps `Shelter_CrimsonCity`, `GrassBox`, `Shelter_SpawnAllRooms`, `AF_VisualTarget`, `Underwater_VisualTarget` | collapsed in the widget; none of the maps ships |

## The debug settings

`UI/DebugUI/WBP_DebugSettingsMenu`, opened by "Settings". Most of it sets tweakables (RE-061) at once, when a box is
ticked; only the last row waits for Apply or OK. Nothing in it travels to a map, so nothing in it can hang or crash
the game by this reading.

**A tweakable only exists if native code registered it.** `SetTweakableValue…` looks the name up; when it is not
there, or has another type, it stores nothing and reports "not found" (`SetTweakableValueInt`, `0x1805ffd60`:
`OutState` 1). The getter then returns the default the caller passed (`GetTweakableValueInt`, `0x1805f3a30`). The
file loader does not add names either: it skips an entry it cannot find (`0x1805f9750`, read in outline). **Three of
this menu's names are registered nowhere** (not in any of the 250 binaries, not in `Tweakables.xml`), so their
controls do nothing in this build. RE-087.

**What the menu prints is never seen.** Its eleven messages (the Sticky Ledges failure, the Climber Mode values and
the rest) go through `PrintString`, which is an empty function in this build, like the engine's on-screen debug
messages (RE-101). A click that fails looks the same as one that works.

| Section | Control | Does | Works in this build |
|---|---|---|---|
| Aiming Input | Use Aim Profile Override | `tourist__player__aiming__use_override_profile` | yes: registered, read by the player's aiming code (`0x1803daf80`) |
| | Show Debug Aim Input | console: `showdebug` and `HMQDrawDebug.PlayerAimInput 1` or `0` | half: **no `HMQDrawDebug.` variable is in any of the 250 binaries**, so the second command does nothing. `showdebug` is the engine's own; what it draws in this build is not read |
| Focus Aim | Use override | `tourist__player__focus_aim__override__active` | **no: the name is not registered** |
| Player Movement | Climber Mode | `tourist__player__movement__climber_mode__enabled`; then only prints the two values the mode uses (`…climber_mode__walkable_floor_angle`, `…max_step_height`) | yes: registered, read by the player's movement code (`0x1803ea420`) |
| | Sticky Ledges | `tourist__player__movement__ledges__disallow_fall_in_focus_aim`, `…ledges__activate_new_style`, `tourist__player__movement__perch_radius_threshold` | yes: all three registered, read by `UPlayerMovementComponent` (`CanWalkOffLedges`, `GetLedgeMove`, `UpdateTweakables`). The menu prints "FAILED to change all Sticky Ledges settings" if one is refused |
| Levelgen | a text box for a number | `SetTweakableValueInt('tourist__levelgen_fixed_seed', n)`; `BP_AngenLevelGen` reads it with default 0 and calls `SetRandomSeed` only for another value (`m 266`–`m 411`) | **no: the name is not registered**, so the box stores nothing and the generator always reads 0. The seed that works is the console variable `HMQ.LevelGenCacheForcedSeed` (RE-004) |
| Testing | Capture Mode (hide player) | `tourist__toggle_capture_mode` | **no: the name is not registered** |
| | Hide God Mode | `tourist__player__hide_god_mode` | the value is stored, and nothing reads it: all five references to its storage are in its own registration (`0x1800223e0`), and no other Blueprint or level script names it |
| | Optimized Player Mesh Collisions | the player mesh's overlap events off and two collision responses to "ignore"; unticked puts them back | yes, on the current player character only |
| | Camera Probe uses Aim Channel | the camera arm's probe channel, 17 or 4 | yes, on the current player character only |
| Settings | Trigger Test VO | plays the voice sequence `A1_AF_010_Abandon1` | yes |
| | Rumble, three volumes, voice language | on Apply or OK: `SetRumbleEnabled`, `SetVolumeEffects`, `SetVolumeVO`, `SetVolumeMusic` on the profile, and `RequestChangeAudioLanguage` on the audio manager | yes: **these are written to the profile** |

What it leaves behind: tweakables and the console variable last until the game exits; the two changes on the player
character last until that character is replaced; rumble and the volumes are saved.

## Mega Debug, the in-game menu

The third developer menu, and the largest: `UI/DebugUI/WBP_MegaDebug`, inside the HUD's debug screen
`UI/DebugUI/WBP_DebugUIBase`. It holds this page's debug settings menu as one of its panels, next to a room teleport,
a biome switch, the fixed dungeon seed, loadouts, spawners and some forty toggles. F6 or both sticks held opened it in
development. In this build nothing can: the engine no longer runs debug key bindings, and the HUD function that
showed the screen is empty. About half of its controls call functions that are empty too (every god mode, kill all,
the spawners, slow motion), and five groups write to the save (Reset Save, the developer-save buttons, the ability
buttons, the ciphers box, the challenge buttons).

The full reading, with a table of every control, is RE-105; the cheat commands behind the buttons are RE-106.
`mods/MegaDebug` 0.1.0 creates the widget from a console command; it is written and not run.

## The launch option and the buttons

The boot screen reads `-BootBiome=` and `-TTBoot=` in one place, `CmdBootBiome`, called from `ProcessBoot`
(`m 10370`) each time the boot screen is entered. No button reads them: `StartGame` asks only for the flag
`SwampMode`, and `DebugBootBiome` takes the biome it is given. So `-BootBiome=CrimsonCity` on the launch line does
not change what a button does. It does make every new entry of the boot screen idle again instead of starting
the game.

## Risky, in one place

- **Wipes or writes the profile:** Reset Save Game; **every map button that leads to a boss** (Reaper Boss, Theia
  Prototype: all gameplay flags cleared and replaced by a developer loadout, and an achievement counter moved);
  House 1 to 6 (`HouseComplete` flags); CD Demo (`CDDemo`); the boot menu's biome and Tower buttons (the flags in
  their rows).
- **Network:** Join Game connects to an address; every map button opens its map as a listen server.
- **Crashes or leaves the game stuck:** Ice Complex of the Debug Start Menu (crash, run 5); Debug Biome (crash or
  endless loading); Start from Clipboard (a loading screen with nothing behind it).
- **Throws the session back to the boot screen:** every button whose map does not ship, and Join Game when the
  connection fails. Without a launch option that keeps the boot idle, the boot screen then starts the game.
- **Crashes in one state:** the same buttons, in a session whose world has no net driver (one that was online and
  lost the connection): access violation reading `0x190`.
- **Changes the session:** Phase 2 and Phase 3 turn the layout cache off, and it stays off for later biome loads
  until a biome button with the box unticked turns it back on.
- **Looks harmless and is not:** Resume with an unusable suspend save starts a new cycle; after the Benchmark the
  normal boot runs, which starts the game unless the launch line keeps the boot idle.
- **Does nothing at all:** Start from Clipboard's import, and four debug settings (Focus Aim override, the Levelgen
  seed box, Capture Mode, Hide God Mode).

## What a person is still needed for

One launch for the two boot menus, and one for Mega Debug. The reading predicts every step; the launches are there
to confirm readings in the real game and to supply what the code does not hold. No other button needs a click.

### Launch 1

- **Why a person:** the game runs only on the user's machine, under their Steam account. Two mods write what they
  see to `UE4SS.log` and the game leaves its files, so the only thing that needs eyes is whether the loading screen
  clears.
- **Setup,** with the game closed:
  - the mods [`BootMenu`](mods/BootMenu/README.md) 0.2.0 and [`SuspendInfo`](mods/SuspendInfo/README.md) 0.1.0 in
    `ue4ss/Mods/`. Neither is installed now. Copying the two folders is a write to the game folder: it waits for the
    user's go-ahead, and for the test that is running now (`-saveddirsuffix=SRKTest`) to end;
  - Steam offline; launch line `-fullscreen -BootBiome=CrimsonCity -saveddirsuffix=REMenu`. The game makes the
    folder `Saved_REMenu` itself; no existing save is read or written. A new folder shows the first-run settings
    once.
- **Steps, on the idle boot screen:**

  | Step | The reading says | Refuted by |
  |---|---|---|
  | `bootmenu_info` | `world net driver =` an `IpNetDriver` or `NetDriverEpic` object: the session never connected, so the driver from the map load is still there | `none`: then the prediction for the map button below turns into the crash of question 1 |
  | `bootmenu`, then `suspend_info` | **no Resume in the menu**; the log has `Button_QuickStart_Resume` hidden (2) and no valid resume point (`bSuspendAndResumeDataValid=false`, or no validity save in memory): the folder has none (RE-089) | a Resume button in the list |
  | Debug Start Menu → Alien Forest under Act 1, a map that does not ship | a loading screen, then the boot screen again within seconds, idle; `bootmenu` finds a new boot screen object and shows the menu (RE-088) | anything else: a crash although a driver was printed, a loading screen that stays, a map that loads |
  | `bootmenu` → Debug Start Menu → Reset Save Game, then quit | a `SaveProfile.susresvalid.sav` appears, and all three saves carry the same second; the profile holds the settings and no flag but `MalignantKeyMigrated` (RE-090) | no validity file, or saves written at different times |

- **Afterwards, here, read-only:** `UE4SS.log` and the three files of `Saved_REMenu`, against the readings and the
  22 Dec files.

### Launch 2, only if the Benchmark button matters

- **Why a person:** the benchmark takes minutes and ends in a result screen with its own buttons.
- **Setup:** as launch 1.
- **The reading says** (RE-091): the regular benchmark runs; leaving the result screen brings the boot screen back,
  idle, and the profile is unchanged apart from play time.
- **Refuted by:** the game starting or resuming a cycle by itself, the boot video settings opening, or a profile
  that lost `bGraphicSettingsDone`.

### Launch 3, for Mega Debug

- **Why a person:** whether a widget built for the game's screen stack draws and takes input when a mod adds it to
  the viewport is not something the code decides; it has to be seen. Everything behind the buttons is read (RE-105).
- **Setup,** with the game closed: the mod [`MegaDebug`](mods/MegaDebug/README.md) 0.1.0 in `ue4ss/Mods/` (a write to
  the game folder, so it waits for the user's go-ahead), UE4SS's `CheatManagerEnablerMod` on (its folder is in `ue4ss/Mods/`), Steam
  offline, a separate save folder (`-saveddirsuffix=REMega`).
- **Steps,** in a cycle, in any biome:

  | Step | The reading says | Refuted by |
  |---|---|---|
  | `megadebug_info` | a player controller, the menu class `loaded`, a cheat manager | `not loaded`: then the class does not come with the HUD and the mod's `LoadAsset` fallback is what counts |
  | `megadebug` (or F9) | the menu draws over the game; the player stops moving while it is up; the first button has the focus | nothing drawn, or `Create failed` in the log |
  | pick a room in the rooms list, press the teleport button | the list holds the layout's room names; the player lands in that room | an empty list, or no movement |
  | `megadebug` again | the menu is gone and the game has input back | the cursor or the focus stays with the menu |

- **Do not press** in a save that matters: Reset Save, the developer-save buttons, Max and Reset abilities, the
  ciphers box, Start Challenge and the tier buttons.
- **Afterwards, here, read-only:** `UE4SS.log`.

Not asked for, because the code leaves no doubt or the result would change nothing: the dead debug settings, Start
from Clipboard, Play Single Room, Join Game, the remaining maps that do not ship, Credits and To Boot Menu.
