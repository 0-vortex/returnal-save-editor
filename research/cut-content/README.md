# Cut, demo and debug content in Returnal (PC)

This file lists what the PC build contains and the routes that might reach it, each written as a test you can run. A route counts only once you have seen it work. Confirmed in game so far, on 20 Dec 2026:
- **E06a:** the console works, and so does the game's cheat manager.
- **E06e:** `open /Game/Maps/Nightmare/NM_Theia_00` loads the cut Nightmare/Theia map.
- **E06h:** `open /Game/Maps/Nightmare/NM_Start` plays the first ending: an unskippable cutscene, then credits you can skip, then you are placed on the bridge. Seen unlit, the map holds only the bridge and the trees the ending needs. The "Nightmare" maps at least partly host shipped ending sequences.
- **E06m:** with `r.ForceDebugViewModes=1` in the user `Engine.ini`, `viewmode unlit` renders the unlit maps visibly.
- **E06e+:** in `NM_Theia_00` the cut Theia boss fight is playable and works.
- **E06o:** `DM_Start_01`, the debug biome's start room, loads.
- **E06q–t:** the test and dev maps `PS5_TestLevel1_HT`, `WindTest_MN`, `Social_Empty_Sandbox` and `AF_Benchmark_Boot` all load through `open`.
- **E06u:** during a run, `SpawnActor` drops the cut Nightmare Mode artefact into the world. The game then crashed.

Also on record:
- **Crash on 20 Dec at 23:50:** `Could not find SuperStruct BP_DST_Generic_C to create BP_DST_FogBoss_C`. It happened when you opened `NM_Theia_00` again after killing the boss.
  - The asset belongs to `Gameplay/Enemies/FogBoss/`, a separate, complete boss kit of 533 files.
  - That suggests the Theia level, or its boss, uses FogBoss damage shapes [untested].
- **The "potion"** in the Theia room (reported by you):
  - Its text looked broken or placeholder-like, resembling the consumable that heals on melee kills.
  - It restored about a large Silphium's worth of health every second, so you could not die.
  - Its asset is not identified. Cut consumables in the paks that might fit [files]: `BP_ColCon_ClarityBuffHealing`, `BP_ColCon_DMGHeals`, `BP_ColCon_DoubleHeal`, and the older `BP_ConsumableHP`, `BP_ConsumableHP_Large`, `BP_ConsumableHP_Small`.

Everything else is untested or still open.

Every claim carries one of these labels:

- **[files]** checked in the game's own files on this Mac: paks, DLLs, configs, saves.
- **[engine]** Unreal Engine 4.25 behaviour as I know it from the engine source. Not checked against this build.
- **[reported]** someone else's finding, with a link.
- **[untested]** a guess about what the game does. It needs your test.

Build examined: the Steam install of 16 Dec 2026. Its binaries were built on 25 Apr 2023, going by the PDB timestamps in `Manifest_DebugFiles_Win64.txt` [files]. The install has no anti-cheat files (no EasyAntiCheat or BattlEye) [files].

## Short answer

- **Still in the build:** two non-playable biomes, `Debug_Minimal` and `Nightmare`. Each has a biome config, maps and a level generator. Nightmare also has a pre-built layout and a full set of "Theia" boss assets. A few test maps also ship [files].
- **Only traces left:** `CrimsonCity`, `CitadelPast` and `ExcavationSite` survive only as audio states and fog presets. `AF_AprilDemo` has a level generator but no biome config. 66 test rooms survive only as descriptors without maps [files].
- **Developer tools:** the shipping DLL keeps a developer cheat manager with 143 console commands. They include travel to a biome by its config (`StartGameTransitionScreen`), `OpenDebugMenu`, god mode and unlocks. A "MegaDebug" menu ships too, with pages for BiomeSetup, Entitlements and SwitchSuit. There are also an ImGui debug menu and debug key bindings. The console is not created in a shipping build [files][engine].
- **A console like Counter-Strike's:** yes, **confirmed in game on 20 Dec 2026**. UE4SS v4.0.0 under notproton opens the console, and `ToggleHUD`, a `TouristCheatManager` command, works (E06a). The ready-made Returnal config needed two fixes on this setup: one extra signature file and three hooks switched off. The working setup is in [E06](#e06-ue4ss-console-and-cheat-manager-third-party-your-call).
- **Cheapest routes first:**
  1. lines in your user `Engine.ini`, with no tools;
  2. a suspended cycle pointed at a cut biome, made with this project's library;
  3. UE4SS.
- **Related to the pre-order suit:** when offline, the game takes a pre-order flag from your user `Game.ini` [files]. See [section 5](#5-related-the-pre-order-entitlement-cache-x01).

## 1. Inventory

Pak paths below are relative to `Returnal/Content/`, which mounts as `/Game/`. The pak named is the one holding the entry [files].

### 1.1 Biomes in `EBiome`

`EBiome` lists, in this order [files: schema.json, from the DLL]: `NoBiome, AlienForest, Swamp, Citadel, CrimsonDesert, UnderwaterRuins, CrimsonCity, IceComplex, CitadelPast, ExcavationSite, Nightmare, AF_AprilDemo, Debug_Minimal, TimelessTower, TimelessTower_Open`.

Ben Lincoln's table maps the shipped code names to the game's biome names: AlienForest = Overgrown Ruins, CrimsonDesert = Crimson Wastes, Citadel = Derelict Citadel, Swamp = Echoing Ruins, IceComplex = Fractured Wastes, UnderwaterRuins = Abyssal Scar, TimelessTower = Tower of Sisyphus [reported: [Returnal](https://www.beneaththewaves.net/Projects/Returnal.html)].

Shipped biome configs, all in `pakchunk1_s2` under `Gameplay/Biomes/`: `BC_AlienForest, BC_Citadel, BC_CrimsonDesert, BC_DebugMinimal, BC_IceComplex, BC_Nightmare, BC_Swamp, BC_TimelessTower_p1/p2/p3, BC_UnderwaterRuins` [files]. There is no config for CrimsonCity, CitadelPast, ExcavationSite or AF_AprilDemo.

| Biome | What ships [files] | Reachable? |
|---|---|---|
| **Debug_Minimal** | `Gameplay/Biomes/BC_DebugMinimal`; maps `Maps/DebugMinimal/DM_Start_01` (+ `_BootLayer_00`, `_BootLayer_01_Transient`, `_NeverLod`), `DM_Corridor_01`, `DM_Corridor_02` (+ `_NeverLod`); room descriptors `Maps/Metadata/META_DM_Start_01`, `META_DM_Corridor_01/02`; generator `Maps/Generators/BP_AngenLevelGen_Debug_Minimal`; display name "DEBUG MINIMAL" in the DLL. No pre-built layout under `LevelGen/`. | Candidate: C03, E04, E06c |
| **Nightmare** | `Gameplay/Biomes/BC_Nightmare`; maps `Maps/Nightmare/NM_Start` (+ `_BootLayer`, `_Cine`), `NM_Theia_00`, `NM_Theia_Cine`; descriptors `META_NM_Start`, `META_NM_Start_Cine`, `META_NM_Theia_00`, `META_NM_Theia_Cine`; generator `Maps/Generators/BP_AngenLevelGen_Nightmare`; pre-built layout `LevelGen/Default__BP_AngenLevelGen_Nightmare_C/2273789153-1.biolayout` (stored, readable: one room, `/Game/Maps/Metadata/META_NM_Start.META_NM_Start`, type `Nightmare`); loadout `Gameplay/Player/AlwaysCook/Loadouts/BPDA_PlayerLoadout_Nightmare`; tool map `Maps/Generators/OfflineLevelGen/OfflineLevelGen_Standalone_Nightmare`; enemy folder `Gameplay/Enemies/Theia/` (behaviour tree, data, animations, level parts, visuals); display name "NIGHTMARE". | Candidate: C01, C02, C04, E05, E06d, E06e |
| **AF_AprilDemo** | Generator `Maps/Generators/BP_AngenLevelGen_AlienForest_AprilDemo`; enum `Maps/AlienForest/E_AlienForest_AprilDemoTemplates`; audio `Audio/Mix/AprilDemo_CD/` (Stairs, StartRoom) and `Audio/Worlds/Biome_Transitions/CD/AprilDemo_Play_BiomeTransition_CD_To_Menu`; display name "ALIEN FOREST DEMO" and the string `Biome.AF_AprilDemo` in the DLL. No biome config. | Not directly. The demo SKU mode (E02) is the only lead. |
| **CrimsonCity** | Only `Audio/Mix/States/Biomes/Set_State_Biome_CrimsonCity`, `Effects/Materials/Cloudscape/MI_Cloudscape_CrimsonCity` and the fog preset `Effects/NGP/TW/Materials/FogvolumeBiomePresets/MPC_CrimsonCity_FluidFogData`. | No: there is nothing to load. |
| **CitadelPast** | Only `Set_State_Biome_CitadelPast` and `MPC_CitadelPast_FluidFogData`. | No |
| **ExcavationSite** | Only `Set_State_Biome_ExcavationSite` and `MPC_ExcavationSite_FluidFogData`. | No |

Notes:

- `BiomeManager` has a function `GetTimetravelCounterpartBiome` [files]. With the "Past" name, that suggests CitadelPast and perhaps CrimsonCity were time-travel versions of shipped biomes. This is inference only.
- Ben Lincoln calls Debug Minimal and Nightmare development biomes that "may even be playable with some hacking". He also links the Theia boss to Nightmare [reported: [Returnal](https://www.beneaththewaves.net/Projects/Returnal.html)].
- Theia also appears in shipped story content: the DLC cinematic audio `Cine_DLC_9A_EndTheiaDoor`, `Cine_DLC_9C_TheiaBed`, `Cine_DLC_9B_TowerWakeupPostTheia`, and the movie `SleepClips_Theia.mp4` [files]. So the Nightmare biome may belong to the Tower of Sisyphus ending rather than be cut.
  - One point against: mod 77's finished save reached the secret ending (`TTUnlockedSecretEnding`, `TT_495_SecretEnd2A` in its flags), yet its `BiomesEntered` has no `Nightmare` [files]. This suggests the normal ending does not enter the biome. It does not prove it.

### 1.2 Test and development maps that ship

All as `.umap` in the paks [files]:

| Maps | What they are |
|---|---|
| `Maps/Benchmark/` (11: `AF_Benchmark_Boot`, `_Audio`, `_Camera`, `_Houdini`, `_Lighting`, `_NeverLOD`, `_SetDressing`, `_Themes`, `_VFX`, `AF_WorldAtmosphere_Benchmark`) | The PC benchmark. The DLL has a `BenchmarkManager` with `bBenchmarkLaunchedFromSettings`, and the input settings have a `Benchmark` action [files]. Likely reached from the graphics settings [untested]. |
| `Maps/PS5Tests/PS5_TestLevel1_HT/PS5_TestLevel1_HT` | Platform test level |
| `Maps/PrototypeCD/WindTest_MN` | Wind test, Crimson Desert prototype |
| `Maps/Social/Social_Empty_Sandbox` | Empty sandbox for the online features |
| `Maps/Generators/OfflineLevelGen/OfflineLevelGen_Standalone{,_AF,_CD,_CI,_IC,_Nightmare,_SW,_TTp1,_TTp2,_TTp3,_UR}` | The tool maps that pre-generate layouts |
| `Maps/Global/AF_PostProcess_dev`, `Maps/Global/LightingReference/*` | Lighting and post-process references |

Reaching any of these needs a map load: `open` in a console (E06e) or a different boot map (E04) [untested].

The house (`Maps/House/House01`–`06`) and hospital (`Maps/Hospital/`, 43 maps) levels are shipped story content [files: mod 77's flags include `HouseComplete01`–`06` and `HospitalComplete01`–`05`].

### 1.3 Developer tools in the shipping build

**Console** [files]:
- `Returnal/Config/DefaultInput.ini` (pakchunk0) sets `ConsoleKeys` = `Tilde`, `Section`, `Insert`.
- The engine does not create the console object in a shipping build (`ALLOW_CONSOLE`, `UGameViewportClient::SetupInitialLocalPlayer`) [engine]. The keys alone should therefore do nothing (E00).

**Cheat managers** [files]: three classes. Their UFunction lists come from `scripts/functions.ts`, which reads the DLLs' reflection data.
- `UTouristCheatManager` (Returnal DLL), with 143 Exec functions.
- `UHMQCheatManager` (HMQGame DLL), with 18.
- The Blueprint `Gameplay/Game/BP_CheatManager` (pakchunk0, Oodle), presumably the player controller's cheat class [untested].

The commands that matter here:

| Command (parameters) | Why it matters |
|---|---|
| `StartGameTransitionScreen(InMode: EGameTransitionMode, BiomeConfig: FString)` | Switches biome by config name. The cheat prepends `/Game/Gameplay/Biomes/`, so give e.g. `BC_Nightmare` (checked by a crash, 20 Dec 2026). Modes: `Boot`, `Restart`, `Switch`, `Resume` |
| `OpenDebugMenu()` | Probably opens the MegaDebug menu below [untested] |
| `BeginTimelessTower()`, `EndTimelessTower()` | Tower runs |
| `UnlockAllItems()`, `UnlockItem(ItemClass)`, `GivePlayerAbility(ClassName, Level)`, `MaxPlayerAbilities()` | Unlocks. These write progress into the save. |
| `SetPersistentFlag(Flag)`, `ClearPersistentFlag(Flag)`, `DumpPersistentFlags()` | Story flags |
| `SetLoadout(Index)`, `SetLastLoadout()` | The `BPDA_PlayerLoadout_*` sets, including Nightmare and TimelessTower_Trailer |
| `SetClarity(Value)`, `ModifyMoney(Value)`, `ModifyPlayerKeys(KeyType, Value)` | Resources |
| `ToggleGodMode()`, `ToggleDemigodMode()`, `ToggleHUD()`, `ToggleFirstPersonCharacter()`, `ToggleFlashLight()`, `ToggleDebugInfo()`, `ToggleDebugInputKeys()` | Debug toggles |
| `StartCinematic(CinematicName)`, `PlayMedia(MediaData)`, `SpawnActor(ClassName)`, `SwitchPlayerWeapon(WeaponClassName)`, `BPCheat(EventName)` | Content by name. The `BPCheat` event names live in `BP_CheatManager`, which is Oodle-compressed (unknown). |
| `SetDeveloperSaveGame()`, `ClearDeveloperSaveGame()` | Call Blueprint events (`ReceiveSetDeveloperSaveGame`) of unknown effect. Could replace your save, so avoid. |
| `TriggerCrash()` | Crashes the game on purpose. Avoid. |
| `UHMQCheatManager`: `HMQSetStreamLevelInstanceLoaded/Visible(LevelName, b)`, `TeleportToActor`, `CyclePlayerStart(Direction)`, `DumpCheats()` | Level streaming and teleport |

- **Debug-mode flag** [files]: `TouristCheatManager` also has `IsDebugModeEnabled` and `CheckDebugModeEnabled`. Disassembled, they only read a flag on the player controller's cheat manager. It appears to be the "debug key mode" that `ToggleDebugInputKeys` switches (the DLL has the strings "Debug key mode enabled/disabled"). It does not appear to lock the console commands themselves.
- **Who calls the exec functions** [engine]: the console calls exec functions on the player controller, its cheat manager and others.
- **`EnableCheats` probably refuses here** [engine][files]: the engine's plain `EnableCheats` creates a cheat manager only when `AGameModeBase::AllowCheats` allows it, which by default means a standalone game. `DefaultEngine.ini` sets `LocalMapOptions=?listen?`, so the game likely runs as a listen server, and `EnableCheats` likely refuses.

**MegaDebug menu**, under `UI/DebugUI/` (Oodle) [files]:
- the main widget, `WBP_MegaDebug`;
- its pages: `WBP_MegaDebugAimAssist`, `BiomeSetup`, `Entitlements`, `Interactables`, `MetaModifiers`, `PlayerLoadout`, `SwitchSuit`, `Tutorials`, `WeaponSpawner`;
- other debug widgets: `WBP_DebugSettingsMenu`, `WBP_DebugVoiceChatSettingsMenu`, `WBP_SystemInfo`, `WBP_MusicInfo`, `WBP_DebugButton`, `WBP_DebugUIBase`.

**HMQ debug menu (ImGui)** [files]:
- The HMQDebug DLL has `UHMQDebugMenuRenderComponent` with `ShowDebugMenu`, `ToggleDebugMenu` and `IsDebugMenuVisible`. `TouristHUD` has `GetHMQDebugMenuRenderComponent`.
- The ImGui module ships, and the game created an empty `Saved/ImGui/` in your prefix, which suggests the module starts up.
- `DefaultInput.ini` binds `ToggleHMQDebugMenu` to F7.

**Debug key bindings** in `DefaultInput.ini` [files]:
- F6 `OpenDebugMenu`, Q `ToggleGodMode`, Alt+V `SetDeveloperSaveGame`, O `SpawnEnemy`, C `SpawnCollectible`, 9 `SetLoadout -1`, F10 `ToggleDebugInputKeys`, and more.
- Action mappings: Ctrl+Shift+1/2/3/4/6 = `DebugTransitionToAF/CD/CI/SW/UR`, Ctrl+Q `DebugToggleOneshotMode`, `å` `DebugShowNotification`.
- The engine ignores `DebugExecBindings` in shipping builds [engine]. The game also reads them itself (`HMQInputBlueprintLibrary.GetDebugExecBindings`, `TouristCheatManager.UpdateDebugInputBindings`) [files]. So they may come alive once a cheat manager exists and `ToggleDebugInputKeys` is run [untested].

**Console variables** in the game DLLs [files: `scripts/cvars.ts`, flags read from each registration call, checked by hand at three call sites]. Flag `0x1` marks a cheat variable, which the engine refuses to set from an ini file in shipping [engine]. Selected:

| CVar | Flags | Default | What the help text says |
|---|---|---|---|
| `Tourist.SKUModeOverride` | 0x0 | 0 | 0 = normal game, 1 = demo, 2 = kiosk |
| `Tourist.BetaBuild` | 0x0 | 0 | 0 = normal, 1 = beta |
| `HMQ.LevelGenOverlayVisible` | 0x0 | 0 | on-screen level-generation map |
| `HMQ.LevelGenCacheEnabled` | 0x0 | 1 | load pre-generated layouts |
| `HMQ.LevelGenFlagFallback` | 0x0 | 1 | reset flags when no layout matches |
| `Tourist.Enemies.Loot.Enabled` | 0x0 | 1 | enemies may drop loot (used as a test in E01) |
| `Tourist.ToggleFirstPersonDLCSuit` | 0x20 | 1 | DLC suits in first-person sequences |
| `Returnal.Player.RemotePlayerSuitType` | 0x0 | 2 | how the co-op partner's suit is shown |
| `Tourist.PlayerAssetManager.CheckEntitlementsForSuitOnLoad` | 0x1 (cheat) | 0 | entitlement check when the suit loads |
| `HMQ.BlockAllEnemySpawns` | 0x1 (cheat) | 0 | rooms spawn no enemies |
| `SuspendAndResume.AutoResume` | 0x1 (cheat) | 1 | resume a suspended cycle at start |

**Project settings** [files][engine]:
- `UTouristProjectSettings` holds `AutoBootMode` (`EProjectBootMode`: `Normal`, `BootIntoBiome`, `BootIntoChallenge`, `BootIntoSingleRoomBiome`), `AutoBootBiome`, `AutoBootRoom` and `BootMenuType` (`Normal`, `ShowQuickStartMenu`, `ShowDebugMenu`), plus `bGodMode`, `bAllResources` and `DefaultLoadout`.
- Its config file is `EditorPerProjectUserSettings`, which the engine loads only in editor builds. So an ini file cannot set these in the game.
- UE4SS could set them in memory [untested].

### 1.4 Demo, beta and trailer traces

- Demo audio logs: `Audio/VO/VO_Environment/VO_Env_AudioLogs/VO_Env_AudioLog_Selene_Demos_v2/` (Arrival, Mural, XenoTech var1/var2, WhiteShadow, FreshStart, BiomesLocation) [files].
- `IsDemoMode`, `IsDLCMode` and `IsArcadeMode` in `TouristGameplayStatics`; the `Tourist.SKUModeOverride` and `Tourist.BetaBuild` CVars above [files].
- Loadout `BPDA_PlayerLoadout_TimelessTower_Trailer` [files].
- **How the SKU setting is used** [files: disassembly]:
  - Code in the game DLL, next to `ATouristGameMode::GetRestartBiomeConfig`, reads `Tourist.SKUModeOverride`.
  - When the value is 1 it creates the name `DemoMode`, and when it is 2 `KioskMode`. These are likely flags used when a cycle starts [untested]. Layouts are filed by such flag combinations.
  - The DLL also has `IsDemoMode`, `IsKioskMode` and `IsBetaBuild`, and the engine's `GIsDemoMode`.
  - The setting is not read-only, so the console can set it at run time. A new cycle should then pick it up without a relaunch [untested].

### 1.5 Not in the build

- `DefaultGame.ini` excludes these map folders from cooking [files]: `Maps/_Houdini, _Asset_Calibration, Cinematics, DarkForest, DarkForestProto, DeadCells, DesignRooms, EmptySandbox, Khalil_marketing, Misc, Proto, QA, SaveForLater, Sharman, TechDebug, TechShowcase, Test, TestIsland, TestShafts, ToBeDeleted, VisualTarget_3, Z_TargetBlocks`.
- 66 of the 497 `Maps/Metadata/META_*` room descriptors have no shipped map [files]. Examples: `Test_Room_1`–`8`, `Test_Island_*`, `Test_Boss_1`, `EmptySandBox_Boss_0`, `AF_TechDebug_00/01`, `animation_test_level`, `tombraider`. The level generator `BP_AngenLevelGen_TechDebug` ships, but its maps do not. None of these can be loaded.
- Ben Lincoln lists cut weapons, alt-fires, items and consumables that exist only as data [reported: [Returnal](https://www.beneaththewaves.net/Projects/Returnal.html)]. They are out of scope here.

## 2. Routes, ranked

Ranked by how likely each is to show cut content, then by cost and risk. "PS5" says whether the route could carry to the PS5 goal.

| # | Route | Tools | Likely to reach content | Risk | PS5 |
|---|---|---|---|---|---|
| 1 | **E01–E05** lines in your user `Engine.ini`: a test CVar, the demo/kiosk SKU, a different boot map | none | Medium. The game writes these files [files], and reading them back at startup is standard [engine]. The effects are unknown. | Low: remove the line to undo. The boot-map and kiosk tests may write a fresh save, so keep a copy. | No |
| 2 | **C01–C04** suspended cycle pointed at BC_Nightmare / BC_DebugMinimal | this project's library (`scripts/make-experiment.ts`); the editor cannot edit suspend files yet | Low to medium. The game may ignore, re-validate or regenerate these fields. | Low: the save file itself is the experiment. Expect a failed resume or a crash. | Maybe (save files only) |
| 3 | **E06** UE4SS: console plus cheat manager, then `StartGameTransitionScreen`, `open`, `OpenDebugMenu` | UE4SS (open source DLL injection); Wine DLL override | High. **Console and cheat manager confirmed in game (E06a, 20 Dec 2026).** The biome tests E06b–e are not run yet. | Medium: third-party code in the game process; crashes; cheats that write progress or trigger achievements. Play offline. | No |
| 4 | **E00** press the console and debug keys | none | Very low [engine] | None | No |
| 5 | **C05** `BiomesEntered` += Nightmare | editor library | Very low: it looks like a history list | Low | Maybe |
| 6 | **E07** Universal Unreal Unlocker | closed source; newer versions paid | As E06, without a Returnal-specific config | Medium | No |
| 7 | **E08** pak mod overriding configs or assets | a pak writer (UnrealPak, repak) | Adds nothing over E01–E05 for configs. Asset swaps need Oodle tools. | Medium | No |

Suggested order: E00, E01, then E04/E05 and C01–C03, then E02/E03, then E06. Each test starts from your pinned baseline and changes one thing. Only build on a route once you have seen it work.

## 3. Save-edit experiments (C01–C05)

**Baseline:** `saves/baseline/`, a suspended cycle in Overgrown Ruins [files: `scripts/levers.ts`]:

```
SaveProfile.susres.sav
  SuspendAndResumeData.BiomeTransitionData.BiomeConfig (ObjectProperty) = /Game/Gameplay/Biomes/BC_AlienForest.BC_AlienForest
  SuspendAndResumeData.BiomeTransitionData.LayoutPath  (StrProperty)    = ../../Content/LevelGen/Default__BP_AngenLevelGen_AlienForest_C/000000000000/x1x/4030845130-50.biolayout
  SuspendAndResumeData.BiomeTransitionData.LayoutSeed  (IntProperty)    = 1790812122
  SuspendAndResumeData.PersistenceBiomeData[0].Biome  (EnumProperty)   = EBiome::AlienForest
SaveProfile.susresvalid.sav
  bSuspendAndResumeDataValid = 1, SusResSaveVersion = 1
SaveProfile.sav
  GameState.BiomesEntered = [EBiome::NoBiome]
```

How the layout path is built [files]:
- Pre-built layouts live in the paks at `Returnal/Content/LevelGen/Default__<generator CDO>/<flag bits>/<variant>/<id>-<count>.biolayout`.
- The file name's id matches the second header field. `2273789153` is `0x878744E1`.
- Mod 77's suspended cycle points at `BC_UnderwaterRuins` and an `UnderwaterRuins_C/11/1/…-800.biolayout`.

**Making the files.** The editor shows the suspend files read-only today, so it cannot make C01–C04 yet. Its experiment model applies changes to `SaveProfile.sav` only. Until it can, `scripts/make-experiment.ts` makes them with the same library:
- it applies one change to a copy of the slot;
- it checks the result parses back byte for byte, and checks it against the schema;
- it writes the slot and a `CHANGE.txt` to a new folder;
- it refuses to write into an existing folder, a Steam folder or a SaveGames folder.

All five have been built from `saves/baseline` into `.claude/tmp/2026-12-20-cut-content/exp/C01`…`C05`. Diffed against the baseline, each has exactly its listed change (C04 has two), and the untouched files are byte-identical [files].

```bash
node_modules/.bin/esbuild research/cut-content/scripts/make-experiment.ts --bundle --platform=node --format=esm --outfile=.claude/tmp/cut-content/make-experiment.mjs
```

```bash
node .claude/tmp/cut-content/make-experiment.mjs C01 saves/baseline .claude/tmp/cut-content/C01
```

Common to C01–C04:
- The slot is your baseline `SaveProfile.sav` and `SaveProfile.susresvalid.sav`, plus the changed `SaveProfile.susres.sav`.
- The game resumes a valid suspended cycle at start. The `SuspendAndResume.AutoResume` CVar defaults to 1 [files].
- `SusResValidSaveGame` has a `ResumeFailureCount` field [files]. A failed resume may therefore be counted and the cycle dropped, which would leave you on Helios [untested].
- Keep Steam offline.

### C01: suspended cycle in BC_Nightmare (config only)

- **File:** `SaveProfile.susres.sav`
- **Field:** `SuspendAndResumeData.BiomeTransitionData.BiomeConfig` (ObjectProperty)
- **Value:** `/Game/Gameplay/Biomes/BC_AlienForest.BC_AlienForest` → `/Game/Gameplay/Biomes/BC_Nightmare.BC_Nightmare`
- **Why:**
  - The biome config names the biome, its boot layers and its level generator.
  - `BC_Nightmare` ships.
  - Of the suspend file's fields, this one most directly selects the biome.
  - The layout path stays at the Overgrown Ruins layout, so this test shows whether resume reads the config at all.
- **Look at:**
  - Where you wake up: Overgrown Ruins as normal (field ignored), Nightmare surroundings (`NM_Start`), a mix, Helios (resume dropped), or a crash.
  - Whether it happens again on a second launch.
- **Risk:** a crash or a dropped cycle. `SaveProfile.sav` is unchanged.

### C02: suspended cycle with the Nightmare layout (layout only)

- **File:** `SaveProfile.susres.sav`
- **Field:** `SuspendAndResumeData.BiomeTransitionData.LayoutPath` (StrProperty)
- **Value:** `../../Content/LevelGen/Default__BP_AngenLevelGen_AlienForest_C/000000000000/x1x/4030845130-50.biolayout` → `../../Content/LevelGen/Default__BP_AngenLevelGen_Nightmare_C/2273789153-1.biolayout`
- **Why:**
  - This file is the only shipped Nightmare layout. It holds one room, `META_NM_Start` [files].
  - The test shows whether resume rebuilds the rooms from `LayoutPath`, independently of the config.
- **Look at:** the room layout. One `NM_Start` room, or rooms missing, would mean the field is read. Otherwise as in C01.
- **Risk:** as C01.

### C03: suspended cycle in BC_DebugMinimal (config only)

- **File:** `SaveProfile.susres.sav`
- **Field:** `SuspendAndResumeData.BiomeTransitionData.BiomeConfig`
- **Value:** → `/Game/Gameplay/Biomes/BC_DebugMinimal.BC_DebugMinimal`
- **Why:**
  - The Debug_Minimal biome has its own start map and two corridors.
  - It has no pre-built layout. If the config is honoured but the Overgrown Ruins layout is rejected, the game would have to generate a layout at run time, which its generator supports (`LevelGenBaseActor`).
- **Look at:** grey, untextured or test-like rooms (`DM_Start_01`, `DM_Corridor_*`). Otherwise as in C01.
- **Risk:** as C01.

### C04: both fields for Nightmare (only after C01 and C02)

- **File:** `SaveProfile.susres.sav`
- **Fields:** `BiomeConfig` as in C01 and `LayoutPath` as in C02, together.
- **Why:** run this only if C01 and C02 each show that the game reads its field. It makes the two agree.
- `StartRoomTransform`, `LayoutSeed` and `PersistenceBiomeData[0].Biome` stay as they are. If the player spawns out of bounds, the next single change is `PersistenceBiomeData[0].Biome` → `EBiome::Nightmare`.

### CL: suspended cycle on a generated layout (21 Dec 2026)

- **File:** `SaveProfile.susres.sav`, built from the live save after the game is closed.
- **Field:** `SuspendAndResumeData.BiomeTransitionData.LayoutPath`
- **Value:** `…/AlienForest_C/100110000000/x01/2135310522-50.biolayout`, the shipped layout of the current cycle, becomes `…/AlienForest_C/100110000000/x01/3604802648-1.biolayout`, made by the generator in E06am. It has the same story flags and the same variant.
- **Why:** this tests whether resuming honours `LayoutPath`. That would make it the way to play any generated layout.
- **How to build:** `node make-experiment.mjs CL BASELINE_DIR OUT_DIR <layout path>`. A dry run on a copy changed exactly that one field, and the other two files stayed byte-identical [files].
- **Keep `Returnal/Content/LevelGen/` in place** while testing, since the layout file lives there.
- **Precondition** [files, 21 Dec 2026 02:31]: the suspended cycle must be marked resumable.
  - After you quit, `SaveProfile.susresvalid.sav` held only `SusResSaveVersion`. `bSuspendAndResumeDataValid` was absent, which means false, so the game will not resume that cycle and a swapped layout would never load.
  - The cycle had also moved to `100110010000/x14/1784109356-50.biolayout`.
  - So: start a run, leave it with the game's own **Suspend Cycle**, then swap `LayoutPath` to a generated file in the same flags folder and variant (`AlienForest_C/<flags>/<xNN>/`).
- **Installed, 21 Dec 2026, 02:35.** After a run left with Suspend Cycle (`bSuspendAndResumeDataValid = 1`), `LayoutPath` went from `…/100110010000/x02/1845699595-50.biolayout` (shipped) to `…/100110010000/x02/1488250190-1.biolayout` (generated).
  - The generated layout has 56 placements, 42 distinct rooms. Among them: `AF_Start_03`, `AF_ShopHUB_00`, `AF_Boss_01`, `AF_Murals_00`, `AF_SecretRoom_01`, `AF_RewardSlotmachine_01`, `AF_RewardGraverobbing_01`, `AF_Reward_Bedroll_00`, `AF_ExitDesert_00`, `AF_ExitCitadel_00`, `AF_TimelessTower_00`.
  - Only the suspend file was replaced; `SaveProfile.sav` and the validity file are unchanged [files].
  - The pre-swap backup is `.claude/tmp/2026-12-20-cut-content/SaveGames-suspended-20261221-0235/`.
  - **Result, 21 Dec 2026: resuming loads forever.** On the attempt the game wrote `ResumeFailureCount = 1` into `SaveProfile.susresvalid.sav` [files].
  - So the resume does read `LayoutPath`: an ignored field would have resumed normally.
  - Likely cause [untested]: the cycle's saved room state (explored rooms, room activation, map locators, player room) belongs to the old layout, so a layout swapped mid-cycle never finishes loading. The generated file itself may also be at fault; this run cannot tell the two apart.
  - A check needing no game launch [untested]: compare the start rooms of the shipped `100110010000/x02/1845699595-50.biolayout` (Oodle, in pakchunk0, which the asset session can read) and the generated file (`AF_Start_03`).
- **Look at:**
  - whether the rooms after the start differ from before. The generated layout contains, among others, `AF_ShopHUB_00`, `AF_Altar_BossKey_01`, `AF_TimelessTower_00`, `AF_RewardRabbithole_00`, `AF_House_01` and `AF_Introduction_Sword`;
  - or a normal resume (field ignored), Helios (resume dropped), or a crash.

### CS: suspended cycle on another layout of the same file (21 Dec 2026)

- **File:** `SaveProfile.susres.sav`, from the 02:35 suspended backup (`.claude/tmp/2026-12-20-cut-content/SaveGames-suspended-20261221-0235/`).
- **Field:** `SuspendAndResumeData.BiomeTransitionData.LayoutSeed`
- **Value:** `-83836044` becomes `-1218725770`. That moves from layout 20 to layout 26 of the same file, `AlienForest_C/100110010000/x02/1845699595-50.biolayout`. `LayoutPath` is unchanged.
  - *Corrected 21 Dec 2026:* this section first said layouts 19 and 25, from a seed table read one off. See "the save names one exact layout" below.
- **Why:** this tests whether the save can choose a shipped layout. All 50 layouts of that file start in `AF_Start_03`, so the saved spot in the start room stays valid.
- **How to build:** `node make-experiment.mjs CS BASELINE_DIR OUT_DIR <seed>`. Only that field changes [files].
- **Main path to the boss** [files, `layouts.ts show`]:
  - Layout 20: `AF_Start_03 > AF_Tiny_03 > AF_Introduction_AltFire > AF_Mainpath_18 > AF_Reward_00 > AF_ExitCitadel_00 > AF_ForestConnector_01 > AF_Mainpath_05 > AF_Reward_opened > AF_ShopHUB_00 > AF_Introduction_Sword > AF_Mainpath_02 > AF_Prologue_02 > AF_ForestConnector_02 > AF_Mainpath_06 > AF_Flat_00 > AF_House_01 > AF_Mainpath_01 > AF_PreBoss_02 > AF_Boss_01` (19 rooms after the start, 2,671 m).
  - Layout 26: `AF_Start_03 > AF_Tiny_03 > AF_Introduction_AltFire > AF_Mainpath_17 > AF_Reward_00 > AF_ExitCitadel_00 > AF_ForestConnector_02 > AF_Mainpath_07 > AF_Reward_opened > AF_ShopHUB_00 > AF_Introduction_Sword > AF_Mainpath_13 > AF_Prologue_02 > AF_ForestConnector_01 > AF_Mainpath_02 > AF_PreBoss_02 > AF_Boss_01` (16 rooms, 2,124 m).
- **Installed 21 Dec 2026, 03:22** [files]: profile and validity from the 02:35 backup, and the swapped suspend file, each byte-checked. The live save from before is in `.claude/tmp/2026-12-20-cut-content/SaveGames-before-CS-20261221-0322/`.
- **Result, 21 Dec 2026: the resume loaded layout 26.** The user resumed normally but couldn't tell the rooms apart by eye. Three checks:
  - The game's own `ULevelGenCache::GetLastLoadStatus()`, read with the asset session's UE4SS command `biome_cache`, reported `AlienForest_C/100110010000/x02/3076241526`, the seed set.
  - When the game saved again (03:28), it kept `LayoutSeed` -1218725770 and the same `LayoutPath` [files].
  - That save's per-room data names exactly layout 26's 67 rooms by index and name. The 02:35 save names exactly layout 20's 53 [files].

  So a suspended cycle at its start room can be moved to another layout of the same file by changing `LayoutSeed` alone. Not checked: a cycle with rooms already explored, and PS5.

### CF: suspended cycle on a layout of another file (21 Dec 2026)

- **File:** `SaveProfile.susres.sav`, from the same 02:35 suspended backup (start room, `x02` layout 20).
- **Fields:** `BiomeTransitionData.LayoutPath` and `BiomeTransitionData.LayoutSeed`, one choice of layout in two fields:
  - `…/AlienForest_C/100110010000/x02/1845699595-50.biolayout` becomes `…/100110010000/x20/3314425249-50.biolayout`;
  - `-83836044` becomes `-1928676735` (layout 31 of that file).
- **Why:**
  - It tests whether the save can choose any of the 750 layouts of its story state.
  - In both layouts, the start room, the level blocker, the Rabbithole and the Tower entrance have the same indices and positions relative to the start [files].
  - The player was saved in the start room.
- **Target** [files]: 54 rooms; the boss 13 rooms from the start (1,709 m), the shortest walk of the 750; 12 health and 4 max-HP pickups.
  - Main path: `AF_Start_03 > AF_Prologue_05 > AF_Introduction_AltFire > AF_Mainpath_18 > AF_Reward_00 > AF_ExitCitadel_00 > AF_ForestConnector_02 > AF_Mainpath_05 > AF_Reward_opened > AF_ShopHUB_00 > AF_Introduction_Sword > AF_Mainpath_02 > AF_PreBoss_02 > AF_Boss_01`.
- **How to build:** `node make-experiment.mjs CF BASELINE_DIR OUT_DIR <layout path> <seed>`. The dry run changes those two fields only [files].
- **Look at:**
  - the room right after the start room: `AF_Prologue_05` instead of `AF_Tiny_03`;
  - `biome_cache`, which should name `x20` and `2366290561`;
  - or a resume on layout 20 (fields ignored), Helios, endless loading or a crash.
- **Installed 21 Dec 2026, 10:35** [files]: profile and validity from the 02:35 backup, and the swapped suspend file, each byte-checked. The live save from before (10:34, layout 26 with progress) is in `.claude/tmp/2026-12-20-cut-content/SaveGames-before-CF-20261221-1035/`.
- **Result, 21 Dec 2026: the resume loaded `x20` layout 31.** Three checks:
  - In game, `biome_cache` reported `AlienForest_C/100110010000/x20/2366290561` (user; also in `UE4SS.log`).
  - After Suspend Cycle (10:39), the game kept the new `LayoutPath` and `LayoutSeed`.
  - The suspend file's per-room data names exactly the layout's 54 rooms by index and name; room 4 is `AF_Prologue_05` [files]. The save is in `.claude/tmp/2026-12-20-cut-content/SaveGames-after-CF-20261221-1039/`.

  So a cycle suspended in its start room can be moved to any shipped layout of its story state by setting `LayoutPath` and `LayoutSeed` together. Not checked: a cycle suspended away from the start area, other biomes, and PS5.

### CB: suspended cycle moved to another biome (21 Dec 2026)

- **File:** `SaveProfile.susres.sav`, from the 02:35 suspended backup, where the player is in the Overgrown Ruins start room.
  - The 10:39 save would not do: there the player is in the second room, `AF_Prologue_05`.
- **Fields:** the three that say what loads on resume, one choice in three fields:
  - `BiomeTransitionData.BiomeConfig`: `BC_AlienForest` becomes `/Game/Gameplay/Biomes/BC_CrimsonDesert.BC_CrimsonDesert`;
  - `LayoutPath` becomes `…/Default__BP_AngenLevelGen_CrimsonDesert_TE_C/000/xx0/1389721195-100.biolayout`;
  - `LayoutSeed` becomes `-1781260295` (layout 81 of that file).

  `PersistenceBiomeData[0].Biome` (AlienForest) and the room-indexed data are left as they are. CS and CF showed the game rebuilds room data for the loaded layout.
- **Why:**
  - It tests whether the save can start a cycle's biome anywhere, here Crimson Wastes before the story reaches it.
  - Folder `000` is that story state: none of `DesertIntro`, `TankIntro` or `CDCave` is in the save [files].
  - All 200 layouts there start in `CD_Start_02` and have the boss 19 rooms away. Layout 81 has the shortest walk: 2,219 m, 21 health and 13 max-HP pickups [files].
- **Risk:**
  - Neither start room has a player spawn point, so the player resumes at the saved spot: 11, 18 and 29 m from the start room's origin. The `CD_Start_02` pickups sit 26 to 35 m above its origin, so that spot may be on the floor, or may not [files].
  - A first Crimson Wastes visit may write story progress (`BiomesEntered`, intro flags) into the profile. The backups stay in place; keep Steam offline.
- **Look at:**
  - `biome_info` should name the current biome; `biome_cache` should name `CrimsonDesert_TE_C/000/xx0/2513707001`;
  - the desert start area;
  - or Overgrown Ruins (fields ignored), Helios, endless loading, falling, or a crash.
- **How to build:** `node make-experiment.mjs CB BASELINE_DIR OUT_DIR <config> <layout path> <seed>`. The dry run changes those three fields only [files]. Built in `.claude/tmp/2026-12-21-layouts/cb-install/`; not installed yet.
- **On hold, 21 Dec 2026, 10:55:** the user first wants a fresh-cycle test (below).
  - When installed, only the suspend files go in. The live `SaveProfile.sav` stays: the main session added `FramesPerSecLimit = 30.0` to it at 10:54, and the story flags have moved on since 02:35.

### CN: a fresh cycle put on a chosen layout (planned, 21 Dec 2026)

- **User's point:** a new cycle starts with the xeno portal undiscovered, so you first go and enable the unlock. The 02:35 save already has the portal working, which is why its runs are fast. Speedrunners reach the brute (big dog) room trigger and restart the cycle.
- **Plan:**
  1. The user starts a new cycle, and as soon as they have control in the start room, before the portal unlock, uses Suspend Cycle and quits.
  2. Check the suspend file: the story folder, the layout drawn, and that the player is in the start room.
  3. Change only `LayoutPath` and `LayoutSeed` to the chosen layout of that folder.
  4. The user resumes and plays the cycle as a fresh run.
- **Story state now** [files, 10:54 profile]: AlienForest `100111010010`. `AltFireIntroduced` and `CitadelGateVO` are set since 02:35. That folder has 750 layouts in 15 files, all starting in `AF_Start_03`. The boss is 10 rooms from the start in 128 of them, 13 in 208, 16 in 263 and 18 in 151.
- **Candidate:** `x00/1049294359-50` layout 7 (seed 3712173808, signed -582793488): 51 rooms, the boss 10 rooms away, the shortest walk (1,283 m) [files].

### C05: `BiomesEntered` += Nightmare (new cycle)

- **File:** `SaveProfile.sav` only. As with the editor's `keepCycle: false`, there are no suspend files.
- **Field:** `GameState.BiomesEntered` (Array of `EBiome`)
- **Value:** `[EBiome::NoBiome]` → `[EBiome::NoBiome, EBiome::Nightmare]`
- **Why:**
  - The task names this field as a lever.
  - Mod 77's list matches the biomes it actually visited [files], so it looks like a history list. Nothing found routes a cycle by it.
  - It is cheap, and a menu that lists entered biomes could show "NIGHTMARE".
- **Look at:** any screen that lists biomes (database, ship terminals, challenge screens). Expect nothing.
- **Risk:** low. `SocialChallengeManager.MarkBiomeEntered` reads biome entries [files], so stay offline.

## 4. Engine-side experiments (E00–E08)

Your user config folder (the game writes it; `Engine.ini` and `Game.ini` exist there now) [files]:

`~/Library/Application Support/Steam/steamapps/compatdata/1649240/pfx/drive_c/users/steamuser/AppData/Local/Returnal/Steam/Saved/Config/WindowsNoEditor/`

**How these files work** [engine]:
- Values in this layer override the game's defaults at startup.
- `[ConsoleVariables]` entries are applied in shipping builds, except cheat CVars.
- The game may rewrite the files when it exits. Check your lines are still there after each run.

Each E test is one added block. Remove it before the next test.

### E00: keys only (no changes)

At the main menu and in Helios, press these keys:
- `~`, `§`, `Insert` (console keys);
- F6 and F7 (debug menus);
- F10 (debug keys);
- Ctrl+Shift+1 (debug transition to Overgrown Ruins).

- **Expect:** nothing [engine]. Shipping builds have no console object and ignore `DebugExecBindings`. Anything that does respond is a large shortcut.

### E01: test that the user Engine.ini is read

Add to `Engine.ini`:

```ini
[ConsoleVariables]
Tourist.Enemies.Loot.Enabled=0
```

- **Why:**
  - This CVar has no cheat flag [files].
  - Its effect is easy to see and harmless: enemies stop dropping loot.
  - It is registered by the game's own DLL, as the SKU and level-generation CVars are.
  - If loot stops, both the ini route and game CVars work in this build under notproton.
- **Look at:** kill a few enemies in Overgrown Ruins and watch for Obolite drops.
- **Undo:** delete the two lines.

### E02 / E03: demo and kiosk SKU

Run only after E01 worked.

```ini
[ConsoleVariables]
Tourist.SKUModeOverride=1
```

(E03: `=2` for kiosk.)

- **Why:**
  - The help text in the DLL lists 0 = normal game, 1 = demo, 2 = kiosk. The variable has no cheat flag [files].
  - The April demo traces (an Overgrown Ruins generator, Crimson Wastes demo mixes, a "CD to menu" transition) and the demo audio logs suggest a demo flow still exists [files]. Whether this switch reaches it is unknown.
- **Look at:**
  - title or menu changes, a time limit;
  - which biome a new cycle starts in, and its room layout;
  - the "ALIEN FOREST DEMO" name;
  - whether the run ends after Crimson Wastes.
- **Risk:** demo and kiosk builds often do not save, or reset the save. Kiosk is the riskier of the two. Keep a copy of `SaveGames/`. Undo by deleting the line.

### E04 / E05: boot into a cut map

E04, in `Engine.ini`:

```ini
[/Script/EngineSettings.GameMapsSettings]
GameDefaultMap=/Game/Maps/DebugMinimal/DM_Start_01.DM_Start_01
```

E05 is the same with `/Game/Maps/Nightmare/NM_Start.NM_Start`, then with `/Game/Maps/Nightmare/NM_Theia_00.NM_Theia_00`.

- **Why:**
  - The game boots `GameDefaultMap=/Game/Maps/System/Boot.Boot` from `DefaultEngine.ini` [files].
  - A map given on the command line is ignored in shipping builds [engine: `UGameInstance::StartGameInstance`, `UE_ALLOW_MAP_OVERRIDE_IN_SHIPPING`], so the config is the way in.
  - The game itself keeps class settings in your user ini files: `Game.ini` holds `[/Script/MoviePlayer.MoviePlayerSettings] bIsFirstBoot=False` [files].
- **Look at:**
  - whether the game skips the title and loads straight into a level;
  - whether you can move, and whether a HUD appears;
  - or a black screen or a crash.
- **Risk:**
  - This skips the boot flow that loads your profile. The game may start a fresh profile and save it, so keep a copy of `SaveGames/`.
  - A broken boot can be undone by deleting the lines while the game is closed.

### E06: UE4SS console and cheat manager (third-party: your call)

**What it gives:**
- the Unreal console (`~` or F10), the "Counter-Strike console";
- a cheat manager constructed from the player controller's own `CheatClass`.

UE4SS's bundled `ConsoleEnablerMod` and `CheatManagerEnablerMod` are on by default in its `mods.txt`. The cheat-manager mod constructs the object directly, so the engine's AllowCheats check does not apply [reported: [UE4SS source](https://github.com/UE4SS-RE/RE-UE4SS/tree/main/assets/Mods)]. All 143 `TouristCheatManager` commands and the engine's `open` would then be available [untested].

**Returnal support** [reported]: UE4SS has `assets/CustomGameConfigs/Returnal/`. Its `UE4SS-settings.ini` sets `[EngineVersionOverride] MajorVersion=4, MinorVersion=25`, and its `UE4SS_Signatures/*.lua` resolve engine functions by the DLLs' exported names. Returnal is a modular build, which UE4SS's settings account for [source: [Returnal config](https://github.com/UE4SS-RE/RE-UE4SS/tree/main/assets/CustomGameConfigs/Returnal)]. Nexus mods 47 and 61 for Returnal reportedly rely on UE4SS. Nexus refused automated reading, so this was not checked: [47](https://www.nexusmods.com/returnal/mods/47), [61](https://www.nexusmods.com/returnal/mods/61).

**What it needs on this Mac:**

- **Which binary loads it** [files]:
  - Steam starts `Returnal/Binaries/Win64/Launcher.exe -fullscreen` (notproton-run.log). That is a 32-bit program which does not import `dwmapi.dll`.
  - The 64-bit `Returnal-Win64-Shipping.exe` loads `Returnal-ApplicationCore-Win64-Shipping.dll`, which imports `dwmapi.dll` from the same folder.
  - So UE4SS's proxy `dwmapi.dll` in `Win64/` loads into the game only.
- **Which release** [reported: [v4.0.0 release notes](https://github.com/UE4SS-RE/RE-UE4SS/releases/tag/v4.0.0)]:
  - Take UE4SS v4.0.0 (12 Nov 2026), the basic zip rather than `zDEV-`.
  - In this layout, `dwmapi.dll` goes in `Win64/` and everything else in `Win64/ue4ss/`. The proxy also accepts `Win64/UE4SS.dll`.
  - Overlay the Returnal config from the same tag: [`UE4SS-settings.ini` and `UE4SS_Signatures/`](https://github.com/UE4SS-RE/RE-UE4SS/tree/v4.0.0/assets/CustomGameConfigs/Returnal) go into `Win64/ue4ss/`.
- **The DLL override** [files: notproton 26.3 `run` script]:
  - Wine must load the native `dwmapi.dll` instead of its own. A UE4SS maintainer gives `WINEDLLOVERRIDES="dwmapi.dll=n,b"` as the fix for current Wine and Proton, with the `ue4ss/` layout [reported: [UE4SS #1189](https://github.com/UE4SS-RE/RE-UE4SS/issues/1189)].
  - notproton takes `NAME=value` before `%command%` in the Steam launch options as environment. It keeps a `WINEDLLOVERRIDES` set that way, appended after its own VC runtime overrides, on both of its launch paths.
  - So the launch options become: `WINEDLLOVERRIDES="dwmapi=n,b" MTL_HUD_ENABLED=1 WINEMSYNC=1 NOTPROTON_GAME_MODE=0 CX_GRAPHICS_BACKEND=d3dmetal %command% -fullscreen`. The part after the override is your current line.
  - After a launch, the `WINEDLLOVERRIDES=` line in `compatdata/1649240/notproton-run.log` should contain `dwmapi=n,b`.
- **Check it loaded** [reported: UE4SS installation guide]: `Win64/ue4ss/UE4SS.log` appears with fresh timestamps.
- **First run on this Mac, 20 Dec 2026** [files: notproton-run.log, UE4SS.log]:
  - The launch-option override reached Wine, and UE4SS v4.0.0 loaded into the game.
  - The Returnal config's lookups resolved (`GUObjectArray address … <- Lua Script`).
  - Initialisation then looped on: `UGameEngine::Tick is a requirement when FName_Constructor.lua is present! Please supply 'UE4SS_Signatures/GameEngineTick.lua'`. The Returnal config predates this v4 requirement and has no such file.
- **Fix 1** [files: UE4SS.log of the next run]:
  - `Returnal-Engine-Win64-Shipping.dll` exports `?Tick@UGameEngine@@UEAAXM_N@Z`.
  - Adding `ue4ss/UE4SS_Signatures/GameEngineTick.lua` containing `return LoadExport("?Tick@UGameEngine@@UEAAXM_N@Z")` got past that loop.
  - UE4SS then waited about 2 minutes for the KismetStringLibrary default object. It found it, resolved its hooks and initialised.
- **Second run crashed** [files: CrashContext.runtime-xml, UE4SS.log, the DLLs' export tables]:
  - The crash was `EXCEPTION_ACCESS_VIOLATION reading address 0x0`, inside UE4SS, called from `UGameEngine::Tick` +0x264. That is the virtual call that handles map travel (`TickWorldTravel`, vtable slot 0x450).
  - UE4SS resolved three of its engine hooks to the wrong functions in this build. Returnal's engine probably shifts the virtual-table slots UE4SS assumes for 4.25.
    - `GameEngine::LoadMap` went to `UEngine::TickWorldTravel`.
    - `GameModeBase::InitGameState` went to `USkeletalMesh::WantsNegXTriMesh`.
    - `AActor::Tick` went to `AActor::CheckStillInWorld`.
  - These resolved correctly: `BeginPlay`, `EndPlay`, `GameViewportClient::Tick`, `ProcessEvent`, `ProcessConsoleExec`, `UStruct::Link`, `ProcessInternal`.
- **Fix 2** [untested]:
  - In `ue4ss/UE4SS-settings.ini`, set `HookLoadMap = 0`, `HookInitGameState = 0` and `HookAActorTick = 0`.
  - The console and cheat-manager mods use only `ExecuteInGameThread` (engine tick) and a UFunction hook on `PlayerController:ClientRestart`, so they should not need those three.
- **Result, confirmed in game by you on 20 Dec 2026:** with fix 1 and fix 2 the game runs, the console opens, and `ToggleHUD` hides the HUD (E06a).
- **Working setup, in full:**
  1. UE4SS v4.0.0 basic zip unpacked into `Win64/`: `dwmapi.dll` plus `ue4ss/`.
  2. The Returnal custom config from tag v4.0.0 copied into `ue4ss/`.
  3. `ue4ss/UE4SS_Signatures/GameEngineTick.lua` added.
  4. `HookLoadMap`, `HookInitGameState` and `HookAActorTick` set to 0.
  5. Steam launch option `WINEDLLOVERRIDES="dwmapi=n,b"` in front of the existing options.
  6. Steam offline.
  - Start-up waits about 2 minutes before UE4SS is ready.
- **Fallbacks:**
  - If UE4SS loads but crashes, move the contents of `ue4ss/` into `Win64/` (the flat layout from #1189).
  - To switch it off, remove the override from the launch options. With no override, Wine loads its own `dwmapi.dll` [untested]. Deleting `Win64/dwmapi.dll` and `Win64/ue4ss/` switches it off for certain.
- **GUI console:** keep UE4SS's own GUI console off, as the Returnal config already does (`GuiConsoleEnabled = 0`). It renders with OpenGL/DX11 beside the game's renderer.

**Tests**, one per launch, each a separate result:

| Id | Console input | Shows |
|---|---|---|
| E06a | `ToggleHUD` | The cheat manager exists and its commands run (the HUD disappears). **Worked, 20 Dec 2026.** |
| E06b | `OpenDebugMenu` | The MegaDebug menu (BiomeSetup, Entitlements, SwitchSuit…). **Ran 20 Dec 2026: the console printed an empty line and nothing opened.** |
| E06c | `StartGameTransitionScreen Switch BC_DebugMinimal` | Travel into Debug_Minimal through the biome system. **20 Dec 2026:** the full path crashed, because the cheat prepends `/Game/Gameplay/Biomes/` itself (`LowLevelFatalError … package with name containing double slashes. PackageName: /Game/Gameplay/Biomes//Game/Gameplay/Biomes/BC_DebugMinimal`). With the short name: no output and nothing visible happened. |
| E06d | `StartGameTransitionScreen Switch BC_Nightmare` | Travel into Nightmare. **20 Dec 2026:** the full path crashed the same way. With the short name, the loading screen started but never finished. Next: E06f. |
| E06e | `open /Game/Maps/Nightmare/NM_Theia_00` | The Theia map loaded bare, outside the biome system. **Worked, 20 Dec 2026: the map loads, but it is very dark.** A bare `open` loads no biome boot layers. Its lighting may live in `NM_Theia_Cine` or the biome's boot layers [untested]. **Lit, 21 Dec 2026:** with the biome's atmosphere level loaded on top (`theia_light`, see `fmodel-findings.md` §2b), the fight plays normally. **Direct, 21 Dec 2026:** from Helios, `open` plus `theia_light` plays the fight with no ending first; dying leaves the player on the floor with no cycle end. **Respawn, 21 Dec 2026:** with `BiomeSwitchMod`, `theia_open` opens the arena lit in one step. Each death reloads the arena once, and the fight starts over (user confirmed, two deaths). The game's own restart does nothing in a directly opened map; see `fmodel-findings.md`. **Won, 21 Dec 2026:** the user beat Theia in this loop. **Packaged, 21 Dec 2026:** the standalone `TheiaFight` mod, now in the [returnal-mods](https://github.com/0-vortex/returnal-mods) repo, (F7 or `theia`) and a player README; tested in game. |
| E06f | During the endless E06d loading screen: `SetGameTransitionScreenReady 1`, then if needed `UnlockGameTransitionScreen` | Whether the transition screen only waits for its "ready" signal. Both are `TouristCheatManager` commands [files]. **21 Dec 2026: neither ended the endless loading.** |
| E06g | In the dark map: `ToggleFlashLight`, then `ToggleFog`, or raise the in-game brightness | Whether the cheat flashlight or fog toggle makes the map visible. **20 Dec 2026: neither did anything in the Theia room.** |
| E06h | `open /Game/Maps/Nightmare/NM_Start` | The Nightmare start map, which has its own `_BootLayer` and `_Cine` maps [files]. **Worked, 20 Dec 2026:** it plays the game's first ending, then leaves you next to the car in an unlit map. So at least part of the "Nightmare" biome is where the shipped ending sequences play. |
| E06v | `open /Game/Maps/Nightmare/NM_Theia_Cine` | **Worked, 21 Dec 2026:** the same bridge ending as `NM_Start`, but with the astronaut and Theia loaded into the scene, which plays glitchily. The credits roll; after skipping them you are on the bridge with somewhat better lighting. So the `NM_…_Cine` maps are the cinematic sets of the bridge ending. |
| E06w | `open /Game/Maps/Nightmare/NM_Start_BootLayer` | **Loads, 21 Dec 2026:** dark, and the player falls endlessly. Loaded on its own, the boot layer has no floor geometry: it is the layer the biome system adds on top of the rooms. |
| E06x | `open /Game/Maps/Nightmare/NM_Start_Cine` | **Worked, 21 Dec 2026:** plays the Tower of Sisyphus ending ("Find Release", the full ascension), not the first ending. After skipping the cinematic you can play in that area. So the Nightmare maps host both the base-game and the DLC endings. |
| E06y | `open /Game/Maps/DebugMinimal/DM_Start_01_BootLayer_00` | **Loads, 21 Dec 2026:** endless fall, like the Nightmare boot layer. Before falling you may have seen half a house on the right. `Ghost` did nothing once the fall had started. Returnal's player character may block the engine's fly and ghost cheats [untested]. `ToggleDebugCamera`, `Slomo 0.02` and the game's `SetTimeDilation 0.02` also did nothing there, so the house went unseen. Whether these work anywhere else is untested. |
| E06z | `open /Game/Maps/DebugMinimal/DM_Start_01_BootLayer_01_Transient` | **Loads, 21 Dec 2026:** a very square map, more minimal than the others, probably built to test one specific thing. What it tests is unknown; a loadout is one guess. |
| E06aa | `open /Game/Maps/DebugMinimal/DM_Start_01_NeverLod` | **Loads, 21 Dec 2026:** a teleporter pad and nothing else, then you fall through the map. |
| E06ab | `open /Game/Maps/DebugMinimal/DM_Corridor_01_NeverLod` | **Loads, 21 Dec 2026**, unlike `DM_Corridor_01`, which crashed. It holds a different prop that you could not make out. |
| E06ac | `open /Game/Maps/DebugMinimal/DM_Corridor_02_NeverLod` | **Loads, 21 Dec 2026:** like corridor 01's copy, an object above you that you could not make out, then you fall through the map. |
| E06ad | `open /Game/Maps/DebugMinimal/DM_Corridor_02` | **Worked, 21 Dec 2026:** a large corridor. Unlike `DM_Corridor_01`, it loads as a map of its own. |
| E06ae | `open /Game/Maps/Benchmark/AF_Vista_06_Benchmark` | **Worked, 21 Dec 2026:** the benchmark scene. You can fly but not pass through objects, so you got stuck in the first rock when the level started. |
| E06af | `open /Game/Maps/Benchmark/AF_Benchmark_Themes` | **Loads, 21 Dec 2026:** you fall through the map, and the lighting is poor. It looks like a layer of the benchmark rather than a full scene. |
| E06ag | `open /Game/Maps/Hospital/Hospital_Proto` | **Loads, 21 Dec 2026:** you fall through the map. The geometry is probably in the `Hospital_Env_Proto` layer, which loading this map does not bring in [untested]. |
| E06ah | `open /Game/Maps/Hospital/Hospital_Env_Proto` | **Loads, 21 Dec 2026:** you spawn about 1 m below the floor, pressed against its underside. Many props are there but you could not make them out. The map has no player start, so you appear at the origin [untested]. `Teleport` did nothing either. The engine's `UCheatManager` functions `Teleport`, `Ghost`, `Fly`, `Slomo` and `ToggleDebugCamera` all have real code in this build, not empty stubs [files: Engine DLL]. So Returnal's own systems (movement, safe-location or time-dilation handling) probably undo them, while `summon` and the `TouristCheatManager` commands work [untested]. |
| E06ai | `open /Game/Maps/Hospital/Hospital_Empty` | **Loads, 21 Dec 2026:** a very small square room. Its only working interaction is the bed. Using it plays a cutscene and sends you back, after which the bed can no longer be used. |
| E06aj | `open /Game/Maps/Hospital/Hospital_Env_TheiaRoom` | **Loads, 21 Dec 2026:** you fall through the map. Like the other environment layers, it has no floor where you spawn. |
| E06ak | `open /Game/Maps/Generators/OfflineLevelGen/OfflineLevelGen_Standalone_Nightmare` | **21 Dec 2026:** dev menus showed for a split second, then the game closed. No crash report was written, unlike every real crash. The map ran the offline layout generator and wrote a new layout into the install [files]: `Returnal/Content/LevelGen/Default__BP_AngenLevelGen_Nightmare_C/746106996-1.biolayout` (719 bytes, one room `META_NM_Start`, like the shipped `2273789153-1.biolayout`). The game also wrote `Saved/ImGui/Game.ini` with an ImGui `Debug##Default` window, so the dev menus were ImGui. So the generator still works in the shipping build, and closing the game is probably its normal end [untested]. Delete the new `Returnal/Content/LevelGen/` folder when you are done exploring. |
| E06al | Keeping the generator's dev menu on screen | The tool is the game's `AOfflineLevelGenManager` (`BeginPlay` → `KickoffOfflineGeneration` → `NewMapGenerated`), fed by generation-pattern tables such as `NightmareLevelGenInfo` [files]. Two non-cheat settings control it: `HMQ.OfflineLevelGenNumMaps` (layouts per pattern) and `HMQ.OfflineLevelGenFilter` (`Biome+Biome` or `Biome+RowName`). The ImGui module has `ImGui.InputEnabled`, `ImGui.SwitchInputMode`, `ImGui.ForceShowCursor` and `ImGui.ShowDemo` [files: DLL strings]. Raising `HMQ.OfflineLevelGenNumMaps` before `open` should keep the tool busy, and its menu visible, for longer. **Worked, 21 Dec 2026:** with `HMQ.OfflineLevelGenNumMaps 2000`, the menu stayed up for 2–3 seconds and you recorded it. It is a full tool screen titled **"Editor Level Generation"**:
  - a **Generated Maps** list of entries like `Nightmare 1,592,278,975` (biome and seed);
  - an **All Biomes** biome picker, a **Number of maps** field, and a **Gameplay flags** box with an **Add Flag** button;
  - **Add Pattern** and **Generate** buttons;
  - a **Generation Pa…** (patterns) column on the right, hidden behind the Metal HUD.

  The game then closed. It wrote `Returnal/Content/LevelGen/Default__BP_AngenLevelGen_Nightmare_C/1592278975-2000.biolayout` (1.4 MB, 2,000 layouts) [files]. The file name's number is the first seed in the list, and the header holds the second (657,137,292), so the setting took effect. A local copy of the screenshot is `.claude/tmp/2026-12-20-cut-content/editor-level-generation.webp`. |
| E06am | `open /Game/Maps/Generators/OfflineLevelGen/OfflineLevelGen_Standalone` | **21 Dec 2026:** the same "Editor Level Generation" screen. It starts generating every biome on its own, beginning with AlienForest. With the console open, the mouse works on the screen:
  - The biome list offers AlienForest, Swamp, Citadel, CrimsonDesert, UnderwaterRuins, IceComplex, Nightmare, TimelessTower and TimelessTower_Open, but not Debug_Minimal, AF_AprilDemo or the trace-only biomes.
  - Setting Nightmare with 200 maps and pressing **Add Pattern** added `Nightmare (200) - dev` under Generation Patterns.
  - **Generate** cannot be clicked while a run is going.

  Within minutes it had written 211 AlienForest layouts into `Returnal/Content/LevelGen/Default__BP_AngenLevelGen_AlienForest_C/<flags>/xNN/` [files]. Normal runs may pick these up [untested]. That folder did not exist before today and holds only generated files, so **delete `Returnal/Content/LevelGen/` before playing normally**. UE4SS's mod loader also created an empty `Returnal/Content/Paks/LogicMods/`. |

| Id | Console input | Shows |
|---|---|---|
| E06an | `HMQ.LevelGenOverlayVisible 1` during a run | **No visible effect, 21 Dec 2026.** Its help text says "the little loading map", and its UI has an "Always show loading overlay" option, so it may only draw while a biome loads [untested]. Undo: `HMQ.LevelGenOverlayVisible 0`. |
| E06i | In an unlit map: `viewmode unlit` (undo: `viewmode lit`), or `show lighting` | Whether the renderer's unlit view makes the map visible. **Refused, 20 Dec 2026:** "debug viewmodes not allowed", the Engine DLL's `Debug viewmodes not allowed on consoles by default. See AllowDebugViewmodes()`. See E06m. |
| E06j | In `NM_Start` or `NM_Theia_00`: `StreamLevelIn NM_Start_BootLayer` or `StreamLevelIn NM_Theia_Cine`, or `HMQSetStreamLevelInstanceLoaded NM_Start_BootLayer 1` | Whether loading the boot or cinematic layer brings the lighting in. **20 Dec 2026: none of these lit the map.** |
| E06k | `r.Gamma 3` (undo `r.Gamma 1`), then `r.DefaultFeature.AutoExposure.Bias 4` (undo `0`) | Brighter output with no restart. `r.Gamma` is registered with flags 0x20 and `r.DefaultFeature.AutoExposure.Bias` with 0x0: neither cheat nor read-only [files]. **20 Dec 2026: `r.Gamma 3` had no visible effect. The exposure bias brightened the view, but only enough to make out the bridge in `NM_Start`.** |
| E06l | `summon DirectionalLight`, or `summon PointLight` | A light spawned in front of the camera by the engine's `UCheatManager::Summon` [engine]. **20 Dec 2026: `PointLight` worked; `DirectionalLight` did not.** |
| E06m | Game closed; add `[SystemSettings]` with `r.ForceDebugViewModes=1` to your user `Engine.ini`; relaunch; `viewmode unlit` | `r.ForceDebugViewModes` (RenderCore DLL, flags 0x24: read-only, not cheat) forces debug view modes "even on cooked builds". A read-only variable can be set from an ini at startup [files][engine]. If cooking stripped the shaders a mode needs, it may render black or crash [untested]. Added to the user `Engine.ini` on 20 Dec 2026; the pre-edit copy is `.claude/tmp/2026-12-20-cut-content/Engine.ini.before-forcedebugviewmodes`. **Worked, 20 Dec 2026: with the ini line in place, `viewmode unlit` shows the meshes of `NM_Start`.** Walking around hits invisible collision (an unseen rock launched the player out of the map). **Undo:** delete only the `r.ForceDebugViewModes=1` line. Don't restore the pre-edit copy: the main session has since added other `[SystemSettings]` lines, such as `t.MaxFPS=30` (21 Dec 2026). |
| E06e+ | `open /Game/Maps/Nightmare/NM_Theia_00` with `viewmode unlit` | **Worked, 20 Dec 2026: the Theia room is playable, and the Theia boss fight works.** It is hard; you got through it with a "test potion" in the room that made you invincible. The boss kit is `Gameplay/Enemies/Theia/` (136 files, incl. `BP_TheiaBoss`, teleport requests, `BP_TheiaChair`, `BP_TheiaEnemySpawner`) [files]. |
| E06o | `open /Game/Maps/DebugMinimal/DM_Start_01` | **Worked, 20 Dec 2026:** a single start room with a Reconstructor, an online orb and a door mesh, and nothing beyond the square. |
| E06p | `open /Game/Maps/DebugMinimal/DM_Corridor_01` | **Crashed, 21 Dec 2026, 00:00** [files: minidump]. The map load failed, the engine raised a travel failure, and Returnal's handler read a null pointer: `UEngine::TickWorldTravel` → `BroadcastTravelFailure` → `HandleTravelFailure` → `ATouristGameMode::HandleDisconnect`+0x4b, reading `0x190`. **Retried later on 21 Dec 2026: it loads.** So the first crash came from the game's state at the time, not from the map itself. |
| E06q | `open /Game/Maps/PS5Tests/PS5_TestLevel1_HT/PS5_TestLevel1_HT` | **Worked, 21 Dec 2026:** a test level that loads and can be explored. |
| E06r | `open /Game/Maps/PrototypeCD/WindTest_MN` | **Loads, 21 Dec 2026:** fog and stars only, probably a wind or animation test. Nothing to do. |
| E06s | `open /Game/Maps/Social/Social_Empty_Sandbox` | **Worked, 21 Dec 2026:** the online-features sandbox loads. |
| E06t | `open /Game/Maps/Benchmark/AF_Benchmark_Boot` | **Worked, 21 Dec 2026:** the Overgrown Ruins benchmark level loads. |
| E06u | `SpawnPlayerMetaModifier NightmareMode` (also `EasyMode`, `HardMode`); if the name is wrong, `SpawnActor /Game/Gameplay/Collectibles/Artefacts/Unique/BP_ColArt_NightmareMode.BP_ColArt_NightmareMode_C` | The cut difficulty artefacts. `BP_ColArt_EasyMode`, `BP_ColArt_HardMode` and `BP_ColArt_NightmareMode` ship [files]. Ben Lincoln lists Easy, Hard and Nightmare Mode in `MetaMods.csv` [reported]. The row names are guesses from the asset names [untested]. **21 Dec 2026, in Helios: none of the four commands did anything visible.** Possible reasons [untested]: the row names differ (`MetaMods.csv` is Oodle-compressed, so they could not be checked), or artefacts do not apply in Helios and need a run in a biome.
- **21 Dec 2026, during a run:** the `SpawnActor …BP_ColArt_NightmareMode_C` command **spawned the cut Nightmare Mode artefact in the world**. No effect from the `SpawnPlayerMetaModifier` commands was reported.
- **The game then crashed** [files: crash report, minidump]: `EXCEPTION_ACCESS_VIOLATION reading address 0x530`, 311 s into the session, in a non-exported function of `Returnal-Returnal-Win64-Shipping.dll` (+0x380fe3, in game code, not UE4SS).
- A guess [untested]: the artefact expects data that the normal loot spawn supplies and `SpawnActor` does not. |
| E06n | `Ghost` (fly, no collision), `Fly` (fly with collision), `Walk` (back to normal); or `ToggleDebugCamera` for a free camera | Exploring past invisible collision. These are engine `UCheatManager` commands [files: Engine DLL exports `Ghost`, `Fly`, `Walk`, `ToggleDebugCamera`]. Returnal's player character may override how they behave [untested]. |

**Avoid:**
- commands that write progress or touch online systems: `UnlockAllItems`, `UnlockItem`, `GivePlayerAbility`, `SetPersistentFlag`, `SetClarity`, `ModifyMoney`, `Social*`, `MP*`, `KickClient`, `FakeClientInvite`, `*Vivox*`, `*EchoChannel*`;
- `SetDeveloperSaveGame` / `ClearDeveloperSaveGame` (unknown effect on the save);
- `TriggerCrash`.

**Risk:** third-party code in the game process; more crashes on a setup that already crashes; possible Steam achievements from unlock commands. Remove the UE4SS files to undo.

### E07: Universal Unreal Unlocker

UUU gives the same console and cheat-manager unlock, plus a free camera. It is closed source. An older v3 is free; newer versions come through the author's Patreon. The binary is officially hosted only on the framedsc page [reported: [framedsc UUU guide](https://framedsc.github.io/GeneralGuides/universal_ue4_consoleunlocker.htm)]. No source says it was tested on Returnal. Under CrossOver its injector would have to run inside the same Wine prefix [untested]. Use it only if UE4SS fails.

### E08: pak mods

The paks are unsigned, and their indexes unencrypted [files]. A patch pak with `_P` in its name, added to `Content/Paks/`, could replace `Returnal/Config/DefaultEngine.ini` or an asset [engine]. For configs it adds nothing over E01–E05. Replacing assets, for example `BC_AlienForest` with the Nightmare data, needs Oodle-capable tools to read the originals and a pak writer (UnrealPak from UE 4.25, or repak). Lowest priority.

## 5. Related: the pre-order entitlement cache (X01)

This is outside cut content, but it bears on the suit goal and on T02/T03/T07/T08.

**Disassembly of `UEntitlementManager::IsDigitalDeluxeEdition()`** (Returnal-Returnal-Win64-Shipping.dll, 0x1802cdd20) [files]:
- When `UTouristSocialManager::IsConnectedToServers()` is false, it calls `GConfig->GetString` and then `GConfig->GetBool("Entitlement", "bPreorderEntitlement", …, GGameIni)`, and returns the stored value.
- When connected, it asks the online subsystem instead.
- `IsPreOrder()` returns a cached member that the online check fills.

Your user `Game.ini` holds `[Entitlement] bPreorderEntitlement=False` [files].

- **X01:** in `Game.ini`, change `bPreorderEntitlement=False` → `True`, and start the game with Steam offline.
  - **Look at:** the suit locker in Helios.
  - **Unknown:** what "Digital Deluxe" grants on PC, and whether the game rewrites the value before reading it [untested]. Undo by setting it back.
- **Related functions** [files]: `TouristGameplayStatics.IsAllowedToWearSuit(SuitType)`, `TouristPlayerController.StartSwitchSuit(NewSuitType)`, and `FirstPersonPlayerCharacter.GetFirstPersonDLCSuitToggle`. A `PlayerSuitType` set in the save may be checked against `IsAllowedToWearSuit` [untested].

## 6. Open questions

Most of these are now answered in [`fmodel-findings.md`](fmodel-findings.md), read from the unpacked assets in a separate session (21 Dec 2026). Its claims carry their own labels. Below is the original list.

These sit in Oodle-compressed assets. An Oodle unpacker would answer them:
- **`BP_CheatManager`:** its `BPCheat` event names, and what `ReceiveSetDeveloperSaveGame` does.
- **`BC_Nightmare` and `BC_DebugMinimal`:** boot layers, start room, level generator class.
- **Demo mode:** what the SKU switch does in the Blueprints.
- **`BPDA_PlayerLoadout_Nightmare`:** the full loadout. Its `.uexp` is stored and extractable, but its names sit in the Oodle-compressed `.uasset`.
- **The MegaDebug pages:** what `WBP_MegaDebugBiomeSetup`, `Entitlements` and `SwitchSuit` offer.
- **The pre-order flag:** which suits or items the deluxe/pre-order checks gate.

Tools that would read them, all Windows programs (run under CrossOver, your call):
- [u4pakreturnal](https://www.beneaththewaves.net/Software/Returnal_Unpacker.html): rust-u4pak with Ooz for Oodle; unpacks whole paks, with no repacking.
- [FModel](https://fmodel.app): a browser for single assets, with Blueprint and property views.

## 6a. Warning: opening maps rewrote the story progress (21 Dec 2026)

After the console session, the game believed the story was past Nemesis, and you respawned with low health. Your 22:55 backup is from before any map was opened. A diff of its `SaveProfile.sav` against the live one [files] shows `GameState.GameplayFlags` went from 33 to 61 entries, with 55 added and 27 removed:

- **Removed:** early Act 1 flags such as `AFLongIntroMedia`, `AFLongIntroCinematic`, `A1_AF_026_AFVista`, `A1_AF_095_FirstDeath`, `FirstDeathMedia`, `ShipStart`, `UsedShipComputer`, `Dash_Complete`, `UnlockDoor`.
- **Added, story:** `UnlockedCitadel`, `CitadelFirstplay`, `MistGatePassed`, `CitadelGateVO`, `HouseKeyFound`, `ActComplete03`, `SwampMode`, `HospitalF2TComplete`, plus intro flags (`BladeIntro`, `GunIntro`, `LockOnEnabled`, `CombatEnabled`, `StartWithWeaponProficiency`, `AltFireUnlocked`).
- **Added, discoveries and pickups:** `Discovery_BP_ColArt_NightmareMode_C`, `collectible_collected__BP_ColArt_NightmareMode_C`, `Discovery_ConsumableClarityBuffLoot`, `consumable_used__BP_ConsumableMeleeKillAdrenLevelUp_C`, and others.
- `BiomesEntered` and `BiomesCompleted` did not change.

Likely causes [untested]:
- The ending and hospital maps set their own story flags when they play. `HospitalF2TComplete` fits the `Hospital_Empty` bed cutscene, and `ActComplete03` or the Citadel flags fit an ending map.
- A map may also apply a preset state that replaces earlier flags.

**Lead for the potion:** the session's flags record which consumables were picked up and used [files]:
- collected and used: `BP_ColCon_MeleeKillAdrenLevelUp` and `BP_ColCon_ExplosiveJump`;
- collected only: `BP_ColCon_RabbitHole`;
- discovered only: `ClarityBuffLoot`.

You recalled the potion's text mentioning melee kills, so `BP_ColCon_MeleeKillAdrenLevelUp` (`/Game/Gameplay/Collectibles/Consumables/`) is the likeliest match. **Confirmed in game on 21 Dec 2026:** during a run, `SpawnActor /Game/Gameplay/Collectibles/Consumables/BP_ColCon_MeleeKillAdrenLevelUp.BP_ColCon_MeleeKillAdrenLevelUp_C` spawns it. It is the same item as in the Theia room. Its text says melee kills increase the adrenaline level, in an odd format that includes "tools". What you saw it do in the Theia room, heal every second and prevent death, does not match that text [untested].

**Restore confirmed, 21 Dec 2026:** after copying back the 22:55 backup, the game shows the story at biome 1 again.

**Likely cause, from the asset findings** (`fmodel-findings.md`, section 3):
- `SetLoadout`, `SetLastLoadout` and key 9 apply a loadout. That unlocks items, writes story flags and gives three random consumables [files]. The session's save shows exactly three consumables collected and flags from `BPDA_PlayerLoadout_Citadel`.
- Alt+V (`SetDeveloperSaveGame`) writes the developer flags. `LockOnEnabled` and `CombatEnabled` are among them [files].
- **F10 may be how the debug keys switched on** [untested]. UE4SS adds F10 as a console key, and the game's `DefaultInput.ini` binds F10 to `ToggleDebugInputKeys`. With the cheat manager present, opening the console with F10 may have turned on the game's debug keys, after which:
  - Q is `ToggleGodMode`, which could explain the "invincible" potion;
  - 9 is `SetLoadout -1`, which could explain the flag rewrite and the three consumables;
  - E kills all enemies;
  - D, Z and X change damage, sanity and proficiency.
- **You confirmed on 21 Dec 2026 that you opened the console with F10 before the Theia fight.** That fits the explanation, but does not yet prove the debug keys were live.
  - A harmless check: in Helios, press F10 once, close the console with `~`, then press U, which the debug keys bind to `ToggleHUD`. If the HUD toggles, the debug keys are live. Press F10 again to turn them off.
  - **Checked on 21 Dec 2026: U did not toggle the HUD.** F10 opens UE4SS's console, which probably takes the key before the game's own bindings see it. So F10 likely did not switch the debug keys on, and **the cause of the story rewrite and the potion is open again**.
  - A remaining lead [untested]: something run directly on map load, such as a map or game-mode Blueprint, applies a loadout or the developer flags.
- **Resolved, 21 Dec 2026:** you told the asset session you had pressed **9** in that session. Key 9 is `SetLoadout -1` (`fmodel-findings.md`, commit 9ca516d). Each press [files]:
  - picks a loadout from the biome the game thinks you are in (here Citadel);
  - wipes every story flag and writes that loadout's flags, marking all tutorials done;
  - gives three random consumables and picks them up for you. The "potion" was one of them.
  - resets Obolites, Ether, health, artefacts, parasites and keys.

  So the game's debug keys were live without F10. One reading of both results [untested]: the debug keys are on once UE4SS creates the cheat manager, and pressing F10 for the U check switched them off.
- **Avoid while UE4SS is installed:** keys 9, Ctrl+9, Alt+V and Ctrl+V; the commands `SetLoadout`, `SetLastLoadout`, `SetDeveloperSaveGame` and `ClearDeveloperSaveGame`; and, while the debug keys are live, D (damage), E (kill all enemies), Q (god mode), C (spawn collectible), Z and X.
- Avoid F10. Open the console with `~`, or remove `F10` from `KeysToAdd` in `ue4ss/Mods/ConsoleEnablerMod/Scripts/main.lua`.

**Rule from now on:** `open` and cinematics can write progress into the save. Back up `SaveGames/` before exploring, and restore it afterwards with the game closed, before Steam Cloud syncs.

## 6a+. What the `LevelGen` layout files are

**Layout files** (`.biolayout`), not maps [files]. Each describes one biome run: which hand-built rooms (`META_*` room descriptors and their maps) are placed, where, and how their doors connect, plus spawn locators.

**The path:** `LevelGen/Default__BP_AngenLevelGen_<Biome>_C/<flag bits>/<variant>/<id>-<count>.biolayout`.
- The flag bits (e.g. `100110000000`) are the story-progress combination the layout is valid for.
- `xNN` is the template variant.
- The count is how many layouts the file holds: 50 or 800 in the shipped files, 1 or 2,000 in the ones generated here.

**An example:** one generated Overgrown Ruins layout (`100110000000/x01/3604802648-1.biolayout`) places 59 rooms, 47 of them distinct. They include:
- the start room `AF_Start_03`, `AF_ShopHUB_00`, `AF_Altar_BossKey_01` and `AF_Altar_00`;
- the Tower of Sisyphus entrance `AF_TimelessTower_00`;
- `AF_RewardRabbithole_00`, `AF_House_01`, `AF_Story_03`, `AF_Prologue_02`;
- the tutorial rooms `AF_Introduction_Sword` and `AF_Introduction_AltFire`;
- `AF_ExitCitadel_00` with its wall pieces.

**Visiting one:** `open` cannot load a layout. The game picks one when a biome run starts. Whether it ever picks the loose generated files is unknown; the cycle checked on 21 Dec used a shipped one.

The direct route is the C02 save edit: point the suspended cycle's `LayoutPath` at a generated file and resume [untested].

**Generating more:** each biome has its own tool map: `OfflineLevelGen_Standalone_AF`, `_CD`, `_CI`, `_IC`, `_SW`, `_UR`, and the Tower phases `_TTp1`, `_TTp2`, `_TTp3`. Set the amount first with `HMQ.OfflineLevelGenNumMaps <n>`. Each map generates, writes into the game folder, then closes the game.

## 6a++. Choosing a layout (21 Dec 2026)

- **The generated layouts are out of the game folder.** On 21 Dec 2026 they were moved from `Returnal/Content/LevelGen/` (597 files) to `.claude/tmp/2026-12-20-cut-content/generated-LevelGen/` for analysis. The install is back to its shipped layout.
- **Two settings that choose layouts** [files]:
  - `HMQ.LevelGenCacheForcedSeed` takes a text value. Its help text says that if it is non-zero, it overrides the random seed with this exact seed when a biome layout loads. It is registered with flags 0 (neither cheat nor read-only), so the console or `Engine.ini` should be able to set it. This is the in-game way to pick a layout on PC [untested].
  - `HMQ.ForceIdenticalLevelGen` (flags 0, default 0) forces an identical layout per biome [untested].
- **Seeing a layout in game** [files; E06an: no visible effect during a run]: `HMQ.LevelGenOverlayVisible 1` (flags 0, default 0; help text "Put the little loading map up in your screen").
  - The shipping DLL still holds its debug UI strings, e.g. `Random seed: %d`, `Final map`, `Map, %d rooms, %d used doors, %d closed (dead-end) doors, %d open (unassigned) doors`, `Show locators (%d)`.
  - Related settings, all flags 0: `HMQ.LevelGenOverlayShowMap` (default 1), `HMQ.LevelGenOverlayListUnloadedRooms` (default 1) and `HMQ.LevelGenOverlayFocusOnPlayer` (default 0).
- **The generator's checks** [files]: its debug log reports tries that fail on `map door selection`, `room selection`, `room door selection` and `overlap test`, so it does its own room collision test. Its rules come from data tables chosen by `HMQ.OfflineLevelGenFilter` ("Biome+Biome or Biome+RowName").
- **The shipped layouts** [files, pak index]: 2,379 `.biolayout` files in pakchunk0, holding 327,172 layouts (15 to 800 per file, about 6.5 GB). Almost all are Oodle, so they need u4pakreturnal and the asset session's mini-pak workaround.

  | Generator | Files | Layouts |
  |---|---:|---:|
  | AlienForest | 1,998 | 89,559 |
  | Swamp | 91 | 68,100 |
  | CrimsonDesert_TE | 108 | 40,000 |
  | IceComplex | 17 | 39,200 |
  | Citadel | 6 | 32,800 |
  | UnderwaterRuins | 38 | 29,600 |
  | TimelessTower_Phase3 | 96 | 12,000 |
  | TimelessTower_Phase1 | 12 | 9,306 |
  | TimelessTower_Phase2 | 12 | 6,606 |
  | Nightmare | 1 | 1 |

  - How a cycle picks one [untested]:
    - The folder is the story-flag combination. `HMQ.LevelGenFlagFallback` resets the flags "if there are no biome layouts for the current persistent flag combination".
    - What chooses the `xNN` variant is unknown.
    - The seed most likely picks the layout inside the file.
  - A decoded catalog would give per layout:
    - the rooms, doors and locators;
    - the path length from the start room to the boss and the exits;
    - counts of reward, shop and secret rooms.

    Enemies are not in the layout file. They would need each room's map and may also depend on the seed.
- **The layout file format** [files, 21 Dec 2026]. `scripts/layouts.ts` reads it (`show FILE [INDEX]`, `catalog ROOT OUT.tsv [ROOM_TYPES.tsv]`).
  - **A file:**
    - a u32 count and the file id (the number in its name);
    - a table of one u32 per layout. Layout 0's seed is the file id and layout k's seed is entry k-1; the last entry equals the count in all 2,379 shipped files;
    - one offset per layout. Each layout is a zlib record.
  - **A layout:**
    - a list of objects: the map (`LevelGenMap`), then the door, locator and object-data objects it refers to;
    - fields are written by name, with types from the game's reflected classes. Counts and references are UE packed integers.
  - **Checked:** every readable layout parses to its last byte. That covers the 13 stored shipped files and the 2,622 generated layouts in 597 files.
- **What a layout holds** [files]:
  - **Rooms:** the room metadata (`META_*`), position, parent room and generation tags such as `Start`, `Mainpath`, `SecondaryPath`, `LockedDoor`, `SecretPath`, `Story` and `ExtDecor`.
  - **Doors:** used, closed and open doors, with door types.
  - **Spawn points (locators):** each has its type (`Bonus`, `BigBonus`, `StartingBonus`, `RiskyBonus`, `HookShotBonus`, `ObjectivePOI`, `Exit` and more). Many come with the actor already chosen, e.g. `BP_ColCur_Large`, `BP_ColPro_Large`, `BP_ColHP`, `BP_ColHP_MaxHPUpSmall` or `BP_ColKey_Basic`.

  So item placements are part of the layout. Enemies are not.
- **The catalog** has one row per layout:
  - rooms, main-path rooms, the start room and the boss room;
  - rooms and walked metres from the start to the boss along the door graph, and the room count to each biome exit;
  - reward rooms, shops, locked doors, spawn points, health and max-HP pickups;
  - counts per room type and per spawned actor.

  Room types come from the asset session's decoded `META_*` files.
- **Seen in the pak index:** `UnderwaterRuins_C/Challenge/3376933997-600.biolayout`, 600 layouts in a `Challenge` folder, probably for challenge mode [untested].
- **The save names one exact layout** [files; 5 of 5 suspend files checked, 21 Dec 2026]: `BiomeTransitionData.LayoutSeed`, read as unsigned, is one of the per-layout values in the file `LayoutPath` names.

  | `LayoutPath` (under `LevelGen/Default__BP_AngenLevelGen_…`) | `LayoutSeed` | Layout |
  |---|---:|---:|
  | `AlienForest_C/100110000000/x22/3074164542-50` | -789352849 | 39 of 50 |
  | `AlienForest_C/100110000000/x01/2135310522-50` | 929039092 | 10 of 50 |
  | `AlienForest_C/100110010000/x14/1784109356-50` | -1547492619 | 2 of 50 |
  | `AlienForest_C/100110010000/x02/1845699595-50` | -83836044 | 20 of 50 |
  | `Swamp_C/0/x01/366605227-50` | 677874540 | 7 of 50 |

  - So (path, seed) picks one shipped layout. The seed sits at table entry k-1 for layout k (layout 0's seed is the file id).
  - The mapping is checked against the save's per-room data: in all five suspend files it names exactly that layout's rooms, by index and name. The layouts are numbered from 0.
  - It also gives CL a simpler likely cause [untested]: the generated file holds the single value 1, and the seed CL kept (-83836044) is not in it.
  - Positions look relative to the start room: `StartRoomTransform.Translation` is (0, 0, -100000), and the player's `SafeLocation` was a few metres from it. All 50 layouts of `100110010000/x02/1845699595-50` start in `AF_Start_03` [files].
- **The folder is the story-flag set** [files; 3 of 3 saves]. Each digit of a generator's folder name is one field of its `<Biome>LevelGenInfo` struct, in reflected order, with 1 meaning the flag is in `GameplayFlags`.
  - The digit counts match: AlienForest 12, CrimsonDesert 3, UnderwaterRuins 2, TimelessTower 2, Swamp, Citadel and IceComplex 1, Nightmare 0. Nine-letter folders are `Challenge`.
  - AlienForest's twelve, in order: `FirstPlay`, `BladeIntro`, `ActComplete02`, `ChaserIntro`, `FirstTimeSecondPlay`, `AltFireIntroduced`, `SeenMaterializer`, `MistIntroduced`, `ParasiteIntro`, `MistGatePassed`, `CitadelGateVO`, `HouseKeyFound`.
  - Three saves rebuild their own folder from their flags:
    - 22:55 → `100110000000`;
    - 02:32 → `100110010000`;
    - 02:35 → `100110010000`.
  - So the editor can tell which layouts a save can get. One story state has 15 variants (`x00`–`x24`) of 50 layouts each, so 750. What picks the variant is still open.
- **How the game picks a layout** [files: symbol names only, untested]:
  - `ULevelGenCache::ChooseBiolayoutFile` picks the file.
  - The helpers `ChooseEvenChanceFilename(files, FRandomStream)`, `ChooseLockSeedFilename(files, FLevelGenParameters)` and `ChooseForceIdenticalFilename(files)` suggest the variant file is drawn at random with even odds, unless a seed is locked or identical generation is forced.
  - The offline generator gathers `AccumulatingSeeds` (u32) with `AccumulatingLevelDatas`. That matches the per-layout table in each file.
  - A `UBiolayoutReportCommandlet` (`CatalogBiolayoutCache`, `CatalogLayouts`) was the developers' own layout catalog.
- **For the 02:35 story state** (`AlienForest_C/100110010000`, 15 files, 750 layouts), the boss is 13 rooms from the start in 91 layouts, 16 in 186, 19 in 336 and 21 in 137 [files].
  - CS's layout 26 has 16 rooms to the boss, 2,124 m.
  - The shortest walk is `x20` layout 31 (seed 2366290561, signed -1928676735): 13 rooms, 1,709 m.
- **The catalog of all shipped layouts** [files, 21 Dec 2026]: 327,172 layouts decoded with no failures, in under 6 minutes (`layouts.ts catalog`, one process per generator).
  - The catalog and its summary are local, in `.claude/tmp/2026-12-21-layouts/` (`catalog-shipped.tsv`, `summary-shipped/`).
  - Min / median / max per layout. Boss rooms count along used doors from the start room:

  | Generator | Layouts | Rooms | Rooms to boss | Walked m to boss | Health pickups | Max-HP pickups |
  |---|---:|---|---|---|---|---|
  | AlienForest | 89,559 | 14 / 64 / 81 | 3 / 15 / 29 | 407 / 2,024 / 3,907 | 0 / 13 / 27 | 0 / 5 / 12 |
  | Swamp | 68,100 | 15 / 41 / 41 | 11 / 11 / 12 | 1,189 / 1,579 / 2,020 | 1 / 12 / 29 | 0 / 9 / 9 |
  | CrimsonDesert_TE | 40,000 | 22 / 38 / 43 | 16 / 17 / 19 (linked) | 1,719 / 2,196 / 2,991 | 2 / 19 / 33 | 0 / 10 / 22 |
  | IceComplex | 39,200 | 21 / 38 / 41 | no boss room; three keys, out and back: 46 / 46 / 58 | | 1 / 28 / 43 | 0 / 11 / 11 |
  | Citadel | 32,800 | 14 / 38 / 43 | 6 / 10 / 11 (linked) | 1,018 / 2,048 / 3,587 | 1 / 17 / 29 | 0 / 11 / 12 |
  | UnderwaterRuins | 29,600 | 14 / 42 / 48 | 12 / 13 / 14 | 2,452 / 3,151 / 3,951 | 4 / 19 / 33 | 0 / 11 / 12 |
  | TimelessTower_Phase1 | 9,306 | 13 / 27 / 27 | 10 / 21 / 21 | 1,060 / 2,060 / 2,336 | 0 | 0 |
  | TimelessTower_Phase2 | 6,606 | 6 / 27 / 27 | 1 | 1,741 | 0 | 0 |
  | TimelessTower_Phase3 | 12,000 | 27 / 27 / 28 | 1 | 1,741 | 0 | 0 |

  - The 600 layouts per generator without a boss are the `Challenge` files.
  - **Three biomes come in pieces that no door connects** [files; every one of the first 3,000 layouts of each has the same shape]. The catalog links them by room type (an inference, untested in game). Each link counts as one room and no walked distance:
    - **CrimsonDesert:** the start area ends in a `Teleport` room (`CD_Teleporter_01`). A separate area starts in a `TeleportEnd` room (`CD_Teleporter_End_01`) and has its own `Teleport` room (`CD_Teleporter_03`). The `Boss` room (`CD_BossRoom_03`) stands alone. Linked: start-area teleporter to the TeleportEnd area, that area's teleporter to the boss.
    - **Citadel:** one area holds the start, five `EagleNest` rooms and the `PreBoss` room. The `JudgeBoss` room (`CI_Boss_00`) stands alone. Linked: PreBoss to boss.
    - **IceComplex:** no boss room. The `BiomeExit` sits next to the start. Each layout has three `BiomeKey` rooms (`IC_Key_Mainpath_00`): two end branches of the start area, and one ends a separate area. Linked: the `EagleNest` rooms of the two areas (`IC_EaglesNestOut_00`, `IC_EaglesNest_Ascending_00`). "Out and back" is twice the sum of the rooms to each key, a rough estimate.
  - Swamp layouts also have `BiomeKey` rooms; out and back is 60 rooms in every layout.
  - **First visits** (route rules from the user, 21 Dec 2026; the catalog's `route_hops`, `route_m` and `route_via` columns):
    - **Citadel, CitadelFirstplay unset (folder `0`, 200 layouts).** The tower is activated at the end of the climb. A teleporter at the top brings you down to the start of the bridge, where four drones wait.
      - The catalog takes the climb's end to be the main-path room farthest from the start, outside the central tower, e.g. `CI_Climb_Mainpath_04`.
      - It takes the bridge start to be the room the tower base hangs from (`CI_Connector_00`). Both rooms are inferred.
      - Route: **14 rooms** in all 200 layouts, 2,775 / 3,163 / 3,757 m.
      - Later visits (folder `1`, 32,000 layouts) go straight to the boss: 8 / 10 / 11 rooms. The tower stays active after the first visit (user, 21 Dec 2026).
    - **UnderwaterRuins, EyeOfTruthIntro unset (folders `00` and `10`).** The Delphic Visor first, in `UR_EyeOfTruthPlatform_00`, which is in every layout:
      - folder `00`: 16 / 16 / 20 rooms, against 14 straight to the boss;
      - folder `10`: 14 / 15 / 19, against 12 / 13 / 13;
      - with the visor known (folder `11`): 12 / 13 / 13.
  - **TimelessTower (Tower of Sisyphus)** [reported by the user, 21 Dec 2026]:
    - it creates random rooms on entry;
    - its boss has special interactions in phases 1 to 3, because of the story ending and the Find Release mechanic;
    - that content is tied to the save file and the player's seed, which makes it hard to reach in tower co-op (the "tower co-op bug"). A tower co-op mod tried to fix this.

    So the catalog's Tower numbers (in phases 2 and 3 the boss counts one room from the start) don't describe a run.
  - **The save holds no tower seed** [files, `schema.json`]. `TouristSaveGame.TimeslessTowerData` (sic) holds only `BestRoom`, `BestPhase`, `BestScore` and `UsedLeaderboardIndex`, which are stats; never edit them.
  - **Three tower-related mods, read 21 Dec 2026.** The user downloaded them; they were read, not run. Their files are in `.claude/tmp/2026-12-21-tower-coop-mod/`. All three are UE4SS Lua scripts, and none touches the save, the layouts or story flags [files: their `main.lua`].
    - **Timeless Tower Multiplayer** ([Nexus 60](https://www.nexusmods.com/returnal/mods/60), by yakuzadeso, v1.01) adds keys:
      - **F5:** the co-op client jumps to the host.
      - **F11:** a jump to a fixed point, (-27373, -5935, -93000), or the same point with Z = 107144. It picks by the sign of the camera's height, the host's camera in co-op.
      - **F12:** a jump to another fixed point near the start, (-9961, -1279, -95226), or the same point with Z = 104775.

      It doesn't fix the story-dependent tower content; it only gets players to the Tower entrance.
      - That works in every layout: the Tower entrance room `AF_TimelessTower_00` sits at the same offset from `AF_Start_03` in all 14 Overgrown Ruins layouts sampled across story states, (-292, -79, +70) m [files].
      - So the F11 point is about 27 m from that room's origin, inside it.
      - Its two heights are the two biome bins: `BiomeBinIndex` 1 goes with `StartRoomTransform` (0, 0, +100000), and an absent index (0) with (0, 0, -100000) [files: the 02:32 and 02:35 suspend files].
    - **Teleport key** ([Nexus 47](https://www.nexusmods.com/returnal/mods/47)): F1 calls the cheat manager's `Teleport()`, the engine cheat that moves you to where the camera points. It needs the cheat manager constructed, as `CheatManagerEnablerMod` does. From the console it did nothing under the floor of `Hospital_Env_Proto` (E06), where nothing was in view to land on.
    - **Custom Tethering Settings** ([Nexus 48](https://www.nexusmods.com/returnal/mods/48)) edits `/Game/Gameplay/Player/Data/DA_PlayerTetheringSettings` while playing:
      - The defaults are a trigger at 13,000 horizontal / 10,000 vertical and a warning at 10,000 / 7,500 (UE units, 1 = 1 cm).
      - F2 halves them, F3 sets them to 9,999,999 (no tether), and F4 sets them to 1 (the client is pulled to the host).
- **For the save editor and PS5:** choosing a layout through the save works on PC for a cycle suspended in its start room. CS changed the seed within a file, and CF changed the file and seed. CL hung because its seed was not in the generated file. Not checked on PS5.

## 6b. Exploration checklist

What the paks hold that we can reach with the console, and what has been visited. ✓ visited, ✗ crashed, ☐ not yet. Map commands are `open /Game/Maps/<path>`. `viewmode unlit` stays on until you relaunch, so re-enter it after each launch.

**Nightmare** (`Nightmare/`):
- ✓ `NM_Theia_00` (boss)
- ✓ `NM_Start` (first ending)
- ✓ `NM_Theia_Cine` (the bridge ending with the astronaut and Theia)
- ✓ `NM_Start_Cine` (the Tower of Sisyphus ending, then a playable area)
- ✓ `NM_Start_BootLayer` (dark, endless fall: no floor)

**Debug_Minimal** (`DebugMinimal/`):
- ✓ `DM_Start_01`
- ✓ `DM_Corridor_01` (crashed once; loads on retry)
- ✓ `DM_Corridor_02` (a large corridor)
- ✓ `DM_Start_01_BootLayer_00` (endless fall; possibly half a house to the right)
- ✓ `DM_Start_01_BootLayer_01_Transient` (a very square, minimal map)
- ✓ `DM_Start_01_NeverLod` (a teleporter pad, then a fall)
- ✓ `DM_Corridor_01_NeverLod` (loads; a different prop, not made out)
- ✓ `DM_Corridor_02_NeverLod` (something at the top, then a fall)

**Test and dev maps:**
- ✓ `PS5Tests/PS5_TestLevel1_HT/PS5_TestLevel1_HT`
- ✓ `PrototypeCD/WindTest_MN`
- ✓ `Social/Social_Empty_Sandbox`
- ✓ `Benchmark/AF_Benchmark_Boot`
- ✓ `Benchmark/AF_Vista_06_Benchmark` (the benchmark scene: you can fly but not pass through objects)
- ✓ `Benchmark/AF_Benchmark_Themes` (fall through the map, poor lighting)
- skipped: the other benchmark maps (`AF_Benchmark_Audio`, `_Camera`, `_Houdini`, `_Lighting`, `_NeverLOD`, `_SetDressing`, `_VFX`, `AF_WorldAtmosphere_Benchmark`). They are layers of the shipped PC benchmark scene you already saw, not cut content.
- ✓ `Generators/OfflineLevelGen/OfflineLevelGen_Standalone_Nightmare`: generates a new Nightmare layout, writes it into the game folder, then closes the game
- ☐ the other layout-generation tool maps: `OfflineLevelGen_Standalone`, plus `_AF`, `_CD`, `_CI`, `_IC`, `_SW`, `_TTp1`, `_TTp2`, `_TTp3`, `_UR`. Each would probably write new layouts for its biome into the game folder, which normal runs might then use [untested].
- ☐ `Global/AF_PostProcess_dev`
- ☐ `Global/LightingReference/AF_LightingReference_Postprocess`, `CI_…`, `UR_…`
- ☐ `AlienForest/SpecialLevelBlocker`, `AlienForest/AF_RunTimeLandscape`

**Hospital prototypes.** The `Hospital/` maps are Tower of Sisyphus story. These have prototype or unusual names. Judging by size, they are not copies of the shipped hospital [files: pak listing]:
- `Hospital_Proto` (208 KB map, 480 KB data) is a full map of its own, larger than the shipped `Hospital_Master` (81 KB, 150 KB).
- `Hospital_Env_Proto` holds 3.9 MB of data, about six times the shipped `Hospital_Env_Main` (0.6 MB), which suggests a different, earlier environment.
- `Hospital_Empty` has its own baked lighting (`Hospital_Empty_BuiltData`, 1.1 MB).

- ✓ `Hospital/Hospital_Proto` (fall through the map)
- ✓ `Hospital_Env_Proto` (you spawn just under the floor; many props)
- skipped: `Hospital_Lighting_Proto` (an 8 KB lighting layer)
- skipped: `Hospital_Props_Proto` (a 41 KB props layer; layers on their own have meant a fall every time)
- ✓ `Hospital_Empty` (a very small square room; the bed can be used)
- ✓ `Hospital_Env_TheiaRoom` (fall through the map)

**Cut items and weapons through the console.** `SpawnActor <full path>_C` worked for the Nightmare Mode artefact:
- ✗ `BP_ColArt_NightmareMode`: spawned, then crashed
- ☐ `BP_ColArt_EasyMode`, `BP_ColArt_HardMode` (`/Game/Gameplay/Collectibles/Artefacts/Unique/`)
- ☐ the weapon pickup `BP_ColWpn_MarksmanRifle_WithTraits`. It is a cut weapon per Ben Lincoln, and unlike the shipped weapons it has no `_Improved` or `_Shop` variants [files].
- ☐ the melee pickups `BP_ColWpn_PlasmaBlade` and `BP_ColWpn_PlasmaKatana` (`/Game/Gameplay/Collectibles/Weapons/`)
- ☐ the cut consumables `BP_ColCon_ClarityBuffHealing`, `_ClarityBuffDMG`, `_ClarityBuffDEF`, `_ClarityBuffLoot`, `_ClarityBomb`, `_ClaritySpawnParasite`, `_ClarityStaggerBlast`, `_DMGHeals`, `_DoubleHeal`, `_KeysToMoney`, `_RabbitHole` (`/Game/Gameplay/Collectibles/Consumables/`)

**Cheat features not tried yet:**
- ☐ `ToggleFirstPersonCharacter` (first-person mode)
- ☐ `SetLoadout <n>` (the loadouts, including Nightmare and TimelessTower_Trailer)
- ☐ `PlayMedia <name>` (for example `SleepClips_Theia`)
- ☐ `StartCinematic <name>`
- ☐ `BeginTimelessTower`
- ☐ `ToggleDebugInputKeys`, then the F-key debug bindings
- ☐ `ToggleDebugInfo`
- ☐ `DumpCheats`

**Config routes:**
- ☐ demo and kiosk mode (E02/E03)
- ☐ `Tourist.BetaBuild=1`
- ☐ `HMQ.LevelGenOverlayVisible=1`

**Save routes:**
- ☐ C01–C04

## 7. Reproduce

Scripts in `scripts/` use the editor's library read-only. Bundle each with esbuild, under Node 24:

```bash
node_modules/.bin/esbuild research/cut-content/scripts/paks.ts --bundle --platform=node --format=esm --outfile=.claude/tmp/cut-content/paks.mjs
```

- **`paks.ts`**
  - `which SUBSTRING…`: pak, method, size and full path of matching entries.
  - `extract OUTDIR SUBSTRING…`: writes the stored and zlib entries.
  - It opens the paks read-only through a small file-backed Blob. Node's `openAsBlob` reports sizes modulo 2^32 and misreads the 7.4 GB `pakchunk0`.
- **`functions.ts OUT.json DLL…`:** every reflected class's UFunctions with flags and parameters, plus each class's config file name. Exec functions are the console commands.
- **`cvars.ts DLL…`:** CVar names, flags, int/bool defaults and help text, from the registration calls.
- **`levers.ts SAVE_DIR…`:** the biome-selecting fields of a slot, with identity fields skipped.
- **`make-experiment.ts ID BASELINE_DIR OUT_DIR`:** builds C01–C05, as in section 3.
- **`dll_strings.py FILE…`:** ASCII and UTF-16 strings, with offsets (`python3 -I`).

Extracted configs, the Nightmare layout, string dumps, the function dump and the CVar list from this run are in `.claude/tmp/2026-12-20-cut-content/`. That folder is git-ignored and is not part of the repo.

## Sources

- Ben Lincoln, [Returnal (cut content and code names)](https://www.beneaththewaves.net/Projects/Returnal.html) and [Returnal unpacker](https://www.beneaththewaves.net/Software/Returnal_Unpacker.html)
- UE4SS: [Returnal custom game config](https://github.com/UE4SS-RE/RE-UE4SS/tree/main/assets/CustomGameConfigs/Returnal), [bundled mods](https://github.com/UE4SS-RE/RE-UE4SS/tree/main/assets/Mods), [issue #1189 (Wine/Proton DLL loading)](https://github.com/UE4SS-RE/RE-UE4SS/issues/1189), [docs](https://docs.ue4ss.com)
- framedsc, [Universal Unreal Engine Unlocker guide](https://framedsc.github.io/GeneralGuides/universal_ue4_consoleunlocker.htm)
- Nexus Mods, Returnal mods [47](https://www.nexusmods.com/returnal/mods/47) and [61](https://www.nexusmods.com/returnal/mods/61) (not read: the site refused automated access)
