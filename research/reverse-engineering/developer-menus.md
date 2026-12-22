# The developer menus, button by button

What each button of the two developer menus calls. Read from the packages of the Steam build of 25 Apr 2023; findings
RE-059, RE-070 and RE-075 in [`README.md`](README.md). **Status of every row: read in code**, unless a row says a
test confirmed it. The menus themselves were seen in game on 22 Dec 2026 (layout-newgame §I); four buttons were run
on 22–23 Dec (the layout session's `devmenu` runs 1 to 6, checked here in their saves, logs and crash report).

How it was read: the widget tree gives each button's label; the class's `ComponentDelegateBinding` gives the function
bound to each button (several functions still carry an older widget name, so the function name is not the button);
`scripts/bp-trace.py` follows that function through the ubergraph. `m 3088` is a bytecode offset in the ubergraph.

"Ships" means a map of that name is in the paks. **Test** marks a button worth one short launch in a separate profile
(`-saveddirsuffix=<name>`, RE-019).

## What the test of 22 Dec left open

- **The profile that shrank to 2,992 bytes.** `Reset Save Game` is the only button in either menu that resets the
  profile: `ResetSaveGame(self, false)` and `StoreSaveGame(self)`, at once, with no question. The `false` is
  `bResetSettings`, so settings stay. That fits the end state exactly (progress gone, the settings wizard still marked
  done). It is not proof: the clicks were not recorded.
- **The new boot screen object at 21:26:44.** `To Boot Menu` reloads the boot map. A button whose map does not ship
  asks the engine to open a map that is not there; what the game does then is not read. Falling back to the default
  map, the boot map, would give a new boot screen. Hypothesis.
- **Resume shown without suspend data.** Not explained. The only code that touches the button hides it unless
  `bSuspendAndResumeDataValid` is set (`m 3582`–`m 3683`).

## Developer Boot Menu

`UI/BootMenu/WBP_BootMenu`, the overlay `Overlay_DeveloperMenu`; the biome logic is in its child
`WBP_BootMenuInternal`. Shown by the screen's own `DevShowMenu` (RE-059).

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
| START GAME | `WBP_DebugButton_Start`, OnClicked, `m 3088` | `StartGame(false)`: `LaunchBiome(BC_Swamp if SwampMode else BC_AlienForest, false, true)` | nothing itself | the normal new cycle (RE-010). **Test** |
| Alien Forest | `Button_QuickStart_AF`, OnPressed, `m 9903` | `CheckBoxToOLG()`, `DebugBootBiome(1)`: restart biome `BC_AlienForest`, `LaunchBiome(BC_AlienForest, false, true)` | clears `SwampMode` | as `-BootBiome=AlienForest`, confirmed in game (RE-012) |
| Crimson Desert | `Button_QuickStart_CD`, `m 9853` | `DebugBootBiome(4)`: restart biome `BC_AlienForest`, launch `BC_CrimsonDesert` | clears `SwampMode` | as RE-012 |
| Citadel | `Button_QuickStart_CI`, `m 9858` | `DebugBootBiome(3)`: restart biome `BC_AlienForest`, launch `BC_Citadel` | clears `SwampMode` | as RE-012 |
| Swamp | `Button_QuickStart_SW`, `m 9205` | `DebugBootBiome(2)`: `SetSwampFlags()`, restart biome `BC_Swamp`, launch `BC_Swamp` | `SwampMode`, `HouseKeyFound`, `HouseComplete01`–`03`, `ActComplete01`; and, when `FirstPlayInSwamp` is not set, the session flag `ActStart02` | **confirmed in game for the button** (run 1): biome 2, layout `Swamp_C/0/x11/3668802828`, exactly these flags plus the game's own `A2_SW_000_WakeUp`, and a valid suspended cycle, as `-BootBiome=Swamp` |
| Ice Complex | `Button_QuickStart_IC`, `m 5546` | `DebugBootBiome(7)`: restart biome `BC_Swamp`, launch `BC_IceComplex` | **`SwampMode` only** | as RE-012 |
| Underwater Ruins | `Button_QuickStart_UR`, `m 5717` | `DebugBootBiome(5)`: restart biome `BC_Swamp`, launch `BC_UnderwaterRuins` | **`SwampMode` only** | as RE-012 |
| Timeless Tower | `Button_QuickStart_TT`, `m 6193` | `CheckBoxToOLG()`, `DebugTTBiome(BC_TimelessTower_p1)`: restart biome `BC_TimelessTower_p1`, launch it | clears `TTSkipToP2`, `TTSkipToP3`; session flags `TTPhase0Complete`, `TTPhase1Complete` off, counter `TTPhaseCount` 0 | **Tower phase 1, confirmed in game** (run 2): biome 13 (`TimelessTower`), layout `TimelessTower_Phase1_C/00/x0x/645814981`, no flag added to a fresh profile, no suspended cycle on arrival. The same call as `-TTBoot=0` and `-BootBiome=TimelessTower` |
| Phase 2 | `Button_TT_Phase2`, `m 10160` | `SetOLGState(false)`, `DebugTTBiome(BC_TimelessTower_p2)`: restart biome `BC_TimelessTower_p1`, launch phase 2 | `TTSkipToP2` set, `TTSkipToP3` cleared; session flag `TTPhase0Complete` on, `TTPhaseCount` 1 | **turns the layout cache off** (`HMQ.LevelGenCacheEnabled 0`) whatever the checkbox says; `-TTBoot=1` does not |
| Phase 3 | `Button_TT_Phase3`, `m 10221` | `SetOLGState(false)`, `DebugTTBiome(BC_TimelessTower_p3)` | `TTSkipToP3` set, `TTSkipToP2` cleared; session flags `TTPhase0Complete`, `TTPhase1Complete` on, `TTPhaseCount` 2 | cache off, as above |
| Disable OLG | `OLGBox`, a checkbox | read by `CheckBoxToOLG()` before each biome button: ticked sends `HMQ.LevelGenCacheEnabled 0`, unticked sends `1` | the console variable, for the session | starts ticked when the variable is 0. Ticked means live generation, not the cached layouts (RE-004). **Test** with one biome |
| Debug Start Menu | `Button_DebugStartMenu`, OnClicked, `m 9898` | `PushScreenByClass(WBP_MainMenu_C)` | nothing | opens the second menu, below |
| Debug Biome | `Button_QuickStart_DM`, `m 4755` | `DebugBootBiome(12)`: `LaunchBiome(BC_DebugMinimal, false, true)` | nothing | as `-BootBiome=Debug_Minimal`: crashes with the cache on, loads forever with it off (RE-014) |
| Nightmare | `Button_QuickStart_NM`, `m 6146` | `DebugBootBiome(10)`: `LaunchBiome(BC_Nightmare, false, true)` | nothing | as `-BootBiome=Nightmare` (RE-014) |
| Benchmark | `Button_QuickStart_BM`, `m 9210` | `GameInstance.BenchmarkManager.StartBenchmark(None)` | nothing in the profile | the game's regular PC benchmark, the one in the graphics settings. Opens the map `AF_Benchmark_Boot` (ships). The result screen has an export: a `.csv` named with the date in `<Documents>/My Games/Returnal/BenchmarkResults/`. Back on the boot screen one of three things follows, by two flags the benchmark manager sets (`m 7609`): the game starts or resumes by itself (`ReturnFromBenchmark`), the boot video settings open, or the normal boot runs. Which one this button leads to is not read. **Test** |
| Resume | `Button_QuickStart_Resume`, `m 6177` | `StartGame(true)`: `LaunchBiome(…, true, true)` | nothing itself | **without valid suspend data it starts a new cycle** (step 5 above). **Test** both cases |

## Debug Start Menu

`UI/MainMenu/WBP_MainMenu`, pushed by the button above.

**What every "open a map" button does:** `ShowLoadingScreen` named after the map, then `PopAllScreens(self, true)` and
`OpenLevel(self, <map>, true, "listen")`. The option is always `listen`: the map is opened as a listen server. No
biome is entered and no generator runs, and the button itself writes no flag unless the row says so. Most of these
maps are not in the paks: they are the developers' old persistent maps (`Shelter_*`) and test maps.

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
| Ice Complex | `Button_IceComplex`, 31334 | `Shelter_IceComplex_AngenContent` | | yes, and **it crashes** (run 5, in game): access violation reading `0xf0` about 2 s into the load. Read from the report's stack: the map's generator sets up room streaming (`ALevelGenBaseActor::OnAssetsLoaded` → `ActivateStreamingBehavior` → `ALevelGenRoomStreamingActor::Setup` → `SetupLevelChunk`), and `SetupLevelChunk` copies a string from an object the biome manager holds at `+0x180` (`0x18036967a`–`0x180369693`). No biome was entered, so that pointer is null |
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
| Social Sandbox | `SocialSandbox`, 31274 | `Social_Empty_Sandbox` | | **yes. Test** |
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
| Reset Save Game | `Button_ResetSave`, 28593 | `ResetSaveGame(self, false)`, `StoreSaveGame(self)` | **wipes the profile's progress at once**, settings kept. No question asked |
| Start from Clipboard | `Button_Clipboard`, 30220 | hides the menu, shows a loading screen, `DebugGameplayStatics.DebugImportMapFromClipboard` | **the function is empty in this build** (its thunk calls a bare `ret`, shared with 16 other debug functions). Nothing is parsed and nothing loads; the loading screen stays up |
| Play Single Room | `Button_PlaySingle`, 30441 | needs both drop-downs; sets `SingleLevelName` (the chosen text up to " (") and `SingleLevelBiome` (the chosen number), opens `Shelter_SingleLevel` | **cannot work:** that map does not ship, and the only reader of the two values is the generator `BP_AngenLevelGen_TechDebug`, which no shipped map uses |
| its first drop-down | `ComboBox_LevelNames`, 30375 | `TouristGameplayStatics.GetLevelList(false)`: every map under `/Game/Maps`, without the `_LOD`, `_Lights` and `_Audio` sublevels | a list of map names, not of room variants |
| its second drop-down | `ComboBox_Biomes`, 31232 | `BiomeManager.GetAllBiomes()`, as numbers | |
| Join Game, with the address box | `Button_JoinGame`, 28426; `JoinAddress` | `OpenLevel(self, <the text>, true, "")` | **network:** travels to the typed address as a client (`127.0.0.1` by default) |
| Settings | `Button_Settings`, 28617 | adds `UI/DebugUI/WBP_DebugSettingsMenu` to the screen, or closes it | see "The debug settings" below. **Test** (look only) |
| Credits | `Button_Credits`, 31495 | `PushScreenByClass(WBP_PushableCreditsScreen_C)` | |
| To Boot Menu | `Button_ToBootMenu`, 31430 | `HMQOpenLevel(/Game/Maps/System/Boot)` | hidden while the current level is the boot level |
| not shown | `Button_CrimsonCity`, `Button_FloraTest`, `Button_Spawnallrooms`, `Button_VisualTarget`, `Button_UnderwaterVisualTarget` | maps `Shelter_CrimsonCity`, `GrassBox`, `Shelter_SpawnAllRooms`, `AF_VisualTarget`, `Underwater_VisualTarget` | collapsed in the widget; none of the maps ships |

## The debug settings

`UI/DebugUI/WBP_DebugSettingsMenu`, opened by "Settings". Most of it sets tweakables (RE-061) at once, when a box is
ticked; only the last row waits for Apply or OK.

| Section | Control | Does |
|---|---|---|
| Aiming Input | Use Aim Profile Override | `tourist__player__aiming__use_override_profile` |
| | Show Debug Aim Input | console: `showdebug` and `HMQDrawDebug.PlayerAimInput 1` or `0` |
| Focus Aim | Use override | `tourist__player__focus_aim__override__active` |
| Player Movement | Climber Mode | `tourist__player__movement__climber_mode__enabled`, and applies its floor angle and step height to the player |
| | Sticky Ledges | `tourist__player__movement__ledges__disallow_fall_in_focus_aim`, `…ledges__activate_new_style`, `tourist__player__movement__perch_radius_threshold` |
| Levelgen | a text box for a number | `SetTweakableValueInt('tourist__levelgen_fixed_seed', n)`. The live generator's base class reads it and calls `SetRandomSeed(n)` when it is not 0 (`BP_AngenLevelGen`, `m 266`). **The name is not among the tweakables the DLL registers**, so the read most likely fails and nothing happens: hypothesis. It could only matter with the layout cache off |
| Testing | Capture Mode (hide player) | `tourist__toggle_capture_mode` |
| | Hide God Mode | `tourist__player__hide_god_mode` |
| | Optimized Player Mesh Collisions | the player mesh's overlap events and two collision responses |
| | Camera Probe uses Aim Channel | the camera arm's probe channel, 17 or 4 |
| Settings | Trigger Test VO | plays the voice sequence `A1_AF_010_Abandon1` |
| | Rumble, three volumes, voice language | on Apply or OK: `SetRumbleEnabled`, `SetVolumeEffects`, `SetVolumeVO`, `SetVolumeMusic` on the profile, and the audio language |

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
  endless loading); Start from Clipboard (a loading screen with nothing behind it); very likely every button whose
  map does not ship.
- **Changes the session:** Phase 2 and Phase 3 turn the layout cache off, and it stays off for later biome loads
  until a biome button with the box unticked turns it back on.
- **Looks harmless and is not:** Resume without suspend data starts a new cycle; Benchmark may start the game by
  itself when it returns.

## Suggested test order

One button per short launch, in `Saved_RETest`, with `-BootBiome=CrimsonCity` and the `BootMenu` mod.

1. Timeless Tower: done, run 2.
2. Benchmark: does it run, and where does the export land.
3. Resume, once without suspend data and once with it.
4. Disable OLG ticked, then Alien Forest: live generation.
5. Debug Start Menu: Reaper Boss, Theia Prototype, Ice Complex and House 1 are done (runs 3 to 6). Left: Social
   Sandbox.
6. One button with a missing map (Alien Forest of Act 1), to see what a missing map does.
7. Reset Save Game, then compare the profile with the 2,992-byte one.
8. Start from Clipboard, to confirm the stuck loading screen.
