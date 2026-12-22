# Oodle assets: what they say (cut content questions 1–6)

This file answers the six open questions of the cut-content research (see [README.md](README.md)) from the game's Oodle-compressed assets. It was read on 21 Dec 2026, from the Steam install the README describes (UE 4.25, build of 25 Apr 2023).

Labels, as in the README:
- **[files]** read in the game's own files on this Mac (decoded assets, raw data, DLL disassembly);
- **[reported]** seen by you in game, or someone else's finding, with a link;
- **[untested]** a guess or a command to try. Nothing here is confirmed until you see it in game.

## How the assets were read

- **Unpacker:** [u4pakreturnal 1.1](https://www.beneaththewaves.net/Software/Returnal_Unpacker.html), Ben Lincoln's Returnal fork of rust-u4pak with Ooz built in. You ran it in a CrossOver 26.3 bottle (`Tools`, Windows 10 64-bit). FModel was not tried: its current release needs the .NET 10 Desktop Runtime and WPF, and no report of it running under Wine was found [reported: [FModel wiki](https://github.com/4sval/FModel/wiki/Installing-FModel)].
- **Call form:** `/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine --bottle Tools "$HOME/Downloads/u4pakreturnal-1.1/u4pakreturnal.exe" unpack -t 1 -o OUTDIR PAK PATH...`. Give the exe as the first argument, not with `--cx-app`: that option searches the bottle's C: drive. CrossOver converts the Mac paths. The `PATH...` filter matches folders relative to each pak's mount point, case-sensitive [files].
- **pakchunk0 quirk** [files]: `pakchunk0` lists its compression methods as `Zlib, Oodle`; the other 18 paks list only `Oodle`. u4pakreturnal treats method 1 as Oodle and 2 as zlib, so on `pakchunk0` it fails with "corrupt deflate stream" and leaves empty files. The workaround was a small new pak:
  - the 34 entries needed from `pakchunk0` (`RawData/`, `AssetRegistry.bin`, the English `Game.locres`, `Config/`);
  - the bytes copied unchanged, only the method index rewritten;
  - our own reader reads it back, and its stored and zlib files match the originals byte for byte.
- **Check:** every unpacked file's size matches the pak index (2,947 files, 776 MB) [files].
- **Decoding:** a TypeScript reader written for this, covering the package header, imports and exports, tagged properties, the UStruct/UFunction/UClass data and Kismet bytecode.
  - All 17,295 exports decode: 15,675 are consumed exactly. The other 1,620 end in class-specific binary data (meshes, textures, build data), left as hex.
  - `BP_CheatManager` decodes completely, bytecode included.
- **C++ side:** exec thunks found through the DLL's `StaticRegisterNatives` tables and disassembled with Xcode's `objdump`. Imports resolved through the import table [files].
- **Local only:** the unpacked files, decoded text and scripts (`uasset.ts`, `minipak.ts`, `natives.py`, `locres.py`, `unpack-rest.sh`) are in `.claude/tmp/2026-12-21-fmodel/`. That folder is git-ignored, so none of it is in the repo.

## 1. Meta modifiers: real names of the difficulty artefacts

**Where the names live** [files]:
- `Returnal/Content/RawData/MetaMods.csv` is a string table (`Key,SourceString,Comment`, namespace `MetaMods`), not the list of modifiers. Its keys look like `Artefacts.BP_ColArt_EasyMode.Name`.
- The modifiers themselves are defined in `Returnal/Content/RawData/Artefacts.json`, with sections `Curses` (1,732 entries), `MetaMods` (232) and `Parasites` (1,340).
- The game reads both at run time: the Returnal DLL contains `Artefacts.json` and `RawData/MetaMods.csv`, and `DefaultGame.ini` stages `RawData` as UFS.
- `BP_CheatManager.GiveMetaMod` and the MegaDebug MetaModifiers page both list names with `GetAllMetaModifiersOfType` and pass them to `MetaModifierOwnerComponent.SpawnMetaModifier` [files].
- `SpawnPlayerMetaModifier(MetaModifierName: Name)` checks that your pawn is a `PlayerCharacter` and passes the name on [files].
  - The callee has the shape of a generated RPC thunk (`FindFunctionChecked` + `ProcessEvent`).
  - `MetaModifierOwnerComponent`'s by-name spawn functions are `SpawnMetaModifier(CodeName)` and the server RPC `Server_SpawnMetaModifier(CodeName, …)`.
  - So the cheat most likely spawns by the same "code name", the `Artefacts.json` key [untested].
- `GiveMetaMod` sets the `Discovery_<Name>` flag itself before calling `SpawnMetaModifier`. That suggests the spawn function does not set it, so `SpawnPlayerMetaModifier` probably doesn't write that flag [untested].

**The three difficulty modifiers** [files]:

| Name for the console | In-game name (`MetaMods.csv`) | Definition (`Artefacts.json`) |
|---|---|---|
| `BP_ColArt_EasyMode` | Easy Mode Artifact: "Revives once on death and boosts protection by 30% while held. Takes up extra inventory space." | `ExtraLives` 1, `ExtraLifeHealth` 3, `DamageReceivedModifierPercent` −30, `ArtefactSlotCount` 10, tag `ExtraLifeMetaMod`, icon `T_Icon_Artifact_HeliosWatch` |
| `BP_ColArt_HardMode` | Hard Mode Artifact: "Enemies emit a damage shape on death." | `EnemyKillBulletEvent`: `BP_ExpandingDamageShape` with type `BP_DST_Generic`; tag `ThingDestructionDisabled`; `TargetPlayer` true |
| `BP_ColArt_NightmareMode` | Nightmare Mode Artifact: "Enemies emit a more dangerous damage shape on death." | `EnemyKillBulletEvent`: type `…/BP_DST_Generic.BP_DST_Generic2`, an object that does not exist (the package holds only `BP_DST_Generic_C`, and no `BP_DST_Generic2` is in any pak) |

- None of the three is in `RawData/Loot.json` (177 entries), so no chest, shop or drop can produce them [files].
- **Commands to try** [untested], during a run in a biome rather than in Helios:
  - `SpawnPlayerMetaModifier BP_ColArt_EasyMode`
  - `SpawnPlayerMetaModifier BP_ColArt_HardMode`
  - `SpawnPlayerMetaModifier BP_ColArt_NightmareMode`
  - The names you tried, `EasyMode`, `HardMode` and `NightmareMode`, are not keys, which fits "nothing happened".
- **The Nightmare crash** [untested]: the bad damage-shape class may explain the crash after the Nightmare artefact was spawned (E06u). Expect a crash as soon as an enemy dies with that modifier active.
- **Saves:** whether the C++ `SpawnPlayerMetaModifier` writes to the save is unknown. The Blueprint route `GiveMetaMod` does write: it sets a `Discovery_<Name>` persistent flag and calls `UpdateThingStatsByName` (stats) [files]. Test on a copy of the save.

**Other modifiers that nothing hands out** [files]: artefacts with a definition and a `BP_ColArt_*` asset but no `Loot.json` entry. Some may still be granted another way, which is not checked [untested].

| Name | In-game name | Effect |
|---|---|---|
| `BP_ColArt_ClaritySaver` | Ether Saver | All Ether costs −1 |
| `BP_ColArt_DOTBlade` | Slowkill-Blade | Melee hits apply damage over time (8 s) |
| `BP_ColArt_MoreAdrenMelee` | Adreno-Blade | Melee kills raise Adrenaline faster |
| `BP_ColArt_StaggerSponge` | Stagger Sponge | Staggering hostiles repairs Integrity |
| `BP_ColArt_PocketUp1`, `PocketUp2` | Xeno-tech Prism | +1 permanent consumable slot (`StatUpgrade`) |

Consumables no loot table drops [files]:
- `BP_ColCon_ClarityBomb`, shown as "CLARITY BOMB NAME";
- `ClarityStaggerBlast`, "STAGGER BLAST NAME";
- `ClaritySpawnParasite`, "Ether Bug Name";
- `ClarityBuffDEF`, `ClarityBuffDMG`, `ClarityBuffHealing` and `ClarityBuffLoot` (Ether Protection, Attack, Repair and Salvage boosters);
- `DropClarity` (Ether Creation Canister).

The English `Game.locres` has the same strings, so the first three would show their placeholder names in game.

## 2. Biome configs: BC_Nightmare, BC_DebugMinimal, BC_AlienForest

All three are `BiomeConfig_MainGame` (`Returnal/Content/Gameplay/Biomes/`, pakchunk1_s2) [files]:

| | `BC_AlienForest` | `BC_Nightmare` | `BC_DebugMinimal` |
|---|---|---|---|
| Description | "MainGame AlienForest" | "Nightmare" | "DebugMinimal" |
| Biome | `EBiome::AlienForest` | `EBiome::Nightmare` | `EBiome::Debug_Minimal` |
| Boot layers | `AF_Start_03_BootLayer`, `_Audio`, `_NeverLOD`, `ShipInterior/AF_ShipInterior_01_BootLayer`, `AF_ShipInterior_01_Lighting_BootLayer` | `Maps/Nightmare/NM_Start_BootLayer` | `Maps/DebugMinimal/DM_Start_01_BootLayer_00` |
| Transient boot layers | `AF_Start_03_BootLayer_Transient` | none | `DM_Start_01_BootLayer_01_Transient` |
| Global sublevels | `Global/AF_WorldAtmosphere`, `AlienForest/AF_Sky`, `AlienForest/AF_RunTimeLandscape` | `Global/AF_WorldAtmosphere` | none |
| Level generator | `BP_AngenLevelGen_AlienForest_C` | `BP_AngenLevelGen_Nightmare_C` | `BP_AngenLevelGen_Debug_Minimal_C` |
| Level-gen info table | `OfflineLevelGen/AlienForestLevelGenInfo` | `OfflineLevelGen/NightmareLevelGenInfo`: one row, `EndCinematics` (1 map, no challenge mode) | none |
| `MissingLayoutFallbackFlags` | `FirstPlay`, `ChaserIntro` | none | none |

The configs name no start room; the generators pick it [files]:
- **`BP_AngenLevelGen_Nightmare`:**
  - Its whole Blueprint calls `InitializeGlobalRules('Nightmare')`, then `AddStart`.
  - `AddStart` takes one room of type `Start` with tag `Nightmare` and places it at the origin.
  - Two descriptors match: `META_NM_Start` (map `NM_Start` plus sublevel `NM_Start_BootLayer`) and `META_NM_Start_Cine` (map `NM_Start_Cine`). The shipped pre-built layout holds `META_NM_Start`.
  - `META_NM_Theia_00` and `META_NM_Theia_Cine` have room type `Theia`, which no generator adds. **The Theia room cannot be reached through the biome system in this build.**
- **`BP_AngenLevelGen_Debug_Minimal`:**
  - A full generator, apparently copied from a main biome. It has "Custom Forest Rules", hazards, collectables, secret and cavern bonuses, enemy spawning, and a `SingleRoomSpawner` that checks a `SingleRoomToSpawn` string.
  - Its start room descriptor is `META_DM_Start_01` (room type `Start`, theme `Debug_Minimal`, environment `DA_EnvironmentAlwaysRaining`, sublevels `DM_Start_01_BootLayer_00` and `_01_Transient`, plus `DM_Start_01_NeverLod`).

**Why `StartGameTransitionScreen Switch BC_Nightmare` hangs, and `… BC_DebugMinimal` does nothing** [files: disassembly of the cheat, `UGameTransitionScreenComponent` and `BPC_GameTransitionScreen`]:

How a transition runs:
- **The cheat:** it loads `/Game/Gameplay/Biomes/` + your text and keeps it only if it is a `BiomeConfig`. It then takes the game state's `GameTransitionScreenComponent` and calls its start function with mode and config.
- **The start function:**
  - It **ignores the call while another transition is active**, that is, when the state is anything but 0 (idle) or 4 (finished).
  - Otherwise it stores mode and config, sets the state to 1 (Begin) and activates the component.
- **The states:**
  - **1 → 2 (Begin → Ready):** only when the loading-screen flag goes from true to false. The only setter is the Blueprint function `SetLoadingScreenState`.
  - **2 → 3 (Ready → End):** on the component's tick, once no intro movie is playing.
  - **At End:** the biome load (`UBiomeManager` → transition manager, with config, type and id) starts **only if a biome transition was registered**. `RegisterBiomeTransition(Type, Id)` sets the registered flag, type and id; it and `TriggerBiomeTransition()` are called only from Blueprints.
  - **3 → 4 (End → Finish):** when the ready field is not "not ready" and a lock counter is 0.
- **The Blueprint `BPC_GameTransitionScreen`:** it ends the loading screen only after two things: `BiomeManager.OnBiomeStateChanged` reports the transition manager's target biome in state 2, and the player's room is ready (`IsPlayerRoomReady`, polled every frame). Then it calls `SetLoadingScreenState(false)`, fades and finishes.
- **The console commands:**
  - `SetGameTransitionScreenReady 0/1` sets the ready field;
  - `LockGameTransitionScreen` adds 1 to the lock counter, `UnlockGameTransitionScreen` subtracts 1;
  - their only callers are those cheats.
- **The normal path:** a Blueprint-callable `StartGameTransitionScreen` exists too (thunk at `0x180792b70`) and leads to the same start function. `BPC_BiomeTransition` calls it after `RegisterBiomeTransition` and `EnterBiome_Async` (below).

What that means [untested]:
- **Nightmare:** the cheat starts the screen but registers no biome transition. No biome load starts, so `OnBiomeStateChanged` never comes and the loading screen waits forever.
  - This fits E06f: `SetGameTransitionScreenReady` and `UnlockGameTransitionScreen` act on the C++ gates, not on the Blueprint's wait.
  - `UnlockGameTransitionScreen` without a matching `Lock` drives the counter below 0, which would block the finish even after a load.
- **Debug_Minimal:** "nothing happened" matches the start being ignored because a transition was already active: the Nightmare one, or the boot or resume transition right after launch.
- **Test:** after a fresh launch, in Helios, make `StartGameTransitionScreen Switch BC_DebugMinimal` the first transition command. If it then shows the same endless loading screen as Nightmare, both cases are the same missing registration.
- The earlier guesses in this file, a missing `LevelGenInfoTable` and the layout cache, are superseded.

**How the game itself switches biomes** [files: `Gameplay/Blueprints/`, pakchunk1_s2]:
- **In the world:** `BP_BiomeTrigger` calls `BPC_BiomeTransition.ExecuteTransition(NextBiome, None, 0, 'None')`. With `BiomeManager.BiomeTransitionSystem_Version` 2, `ExecuteTransition` runs these in order:
  - `GameTransitionScreen.RegisterBiomeTransition(Type, Id)`, when the component's `GameTransitionScreen` is set;
  - `BiomeManager.GetBiomeTransitionManager().EnterBiome_Async(Config, Type, Id)`;
  - the story flags for the target (`SetPersistentFlags`);
  - `StartGameTransitionScreen(self, Switch or Restart, Config)`.
  - `BP_BiomeEnterTrigger` calls `EnterBiome_Async(NextBiomeConfig, BiomeTransitionType, TransitionId)` directly.
- **The developers' switch, the MegaDebug biome list:**
  - It calls `EnterBiome_Async(<config>, 2, 'None')` directly, with no transition screen. `EBiomeTransitionType` is `WalkInDirect` = 0, `WalkInPortal` = 1, `Teleport` = 2.
  - The list maps AlienForest, Swamp, Citadel, CrimsonDesert, UnderwaterRuins, IceComplex and **Nightmare** to their `BC_*` configs.
  - CrimsonCity, CitadelPast, ExcavationSite, AF_AprilDemo, **Debug_Minimal** and the Tower have no config there; the Tower has a separate list (`BC_TimelessTower_p1`–`p3`).
  - In a non-fast-boot mode it prints "Ignoring biome switch, not in fast boot mode."
- **Why the console can't do this:**
  - `EnterBiome_Async(BiomeConfig, BiomeTransitionType, BiomeTransitionId)` on `BiomeTransitionManager` is BlueprintCallable, not a console command.
  - The engine's `ke` / `KISMETEVENT` command, which can call such functions by name, appears to be compiled out: the Engine DLL has no `KISMETEVENT` string.
- **The remaining route** [untested]: call it from a UE4SS Lua mod. Take the `BiomeManager`, call `GetBiomeTransitionManager()`, then `EnterBiome_Async(/Game/Gameplay/Biomes/BC_Nightmare.BC_Nightmare, 2, None)`. That is the developers' Nightmare switch.
- **Boot modes:** the MegaDebug menu and `BPC_BiomeTransition` only switch in boot mode `FastBoot`. `EBootMode` is `SingleRoomPIE` = 0, `Shelter` = 1, `FastBoot` = 2. In the other modes they print "Ignoring biome switch, not in fast boot mode." / "… ignored in non-fast-boot mode."
- **A test mod**, local only, in `.claude/tmp/2026-12-21-fmodel/ue4ss/BiomeSwitchMod/` [untested]. It adds three UE4SS console commands:
  - `biome_info`: boot mode, transition-system version, current and target biome;
  - `biome_enter <BC_Name> [type] [id]`: the MegaDebug call, `EnterBiome_Async` with `Teleport` and `None`;
  - `biome_enter_full <BC_Name> [type] [mode]`: the in-world sequence, `RegisterBiomeTransition`, `EnterBiome_Async`, then `TouristGameplayStatics.StartGameTransitionScreen`, without the story-flag write.
  - It warns, but still runs, when the boot mode is not FastBoot.
- **First run, 21 Dec 2026, in Helios** [reported; UE4SS.log]:
  - `biome_info`: boot mode 2 (FastBoot), `BiomeTransitionSystem_Version` 2, current biome AlienForest (state 2), transition target AlienForest. The shipping game boots in FastBoot, so the developers' gate is open.
  - `biome_enter BC_Nightmare`: `EnterBiome_Async(/Game/Gameplay/Biomes/BC_Nightmare.BC_Nightmare, Teleport, None)` returned 0 (Success).
  - The biome changed. The cutscene that played was the one after the Ophion kill. You then found yourself in the story state after the first Nemesis kill, with low health.

**What the Nightmare biome is: the stage for the endings** [files]:
- `NightmareLevelGenInfo` has one generation pattern, `EndCinematics`. The generator places one start room, `NM_Start` or `NM_Start_Cine`.
- `NM_Start`'s level script:
  - if the persistent flag `TTCine10Active` is set, it runs `OpenLevel('NM_Start_Cine')`, whose script starts `BP_Cinematic_DLC_2` (the Tower of Sisyphus ending, E06x);
  - otherwise, when loaded by the biome system, it waits for biome state 2 and the player, prints "NM_Start ready", calls `DisableTGGI()` and starts `BP_Cinematic_BecomeTheAstronaut` (`Cine_07`, the cutscene after the Ophion kill).
- So the biome is not a level to play. The game sends you there to play an ending.
- What follows the cutscene (here, the post-Nemesis story state with low health) comes from the cinematic and story logic [untested]. Those sequences write story flags (README §6a), so restore the save backup after testing.

**Theia from the biome:** `EnterBiome_Async(BC_Nightmare)` cannot reach Theia.
- The Nightmare generator only places a `Start` room, and `META_NM_Theia_00` has room type `Theia`.
- Routes [untested]:
  - `open /Game/Maps/Nightmare/NM_Theia_00` (E06e+, without the biome's boot layers);
  - a custom Nightmare layout whose only room is `META_NM_Theia_00`.
- Layout files (`LevelGen/…/*.biolayout`) are a 24-byte header (version 1, layout id, room count, 16, compressed size) plus a zlib-compressed `/Script/Tourist.LevelGenMap`. It holds the rooms (descriptor path and theme), doors, locators with transforms and spawn actor classes, and the map bounds [files].
- **The layout format, decoded:**
  - The header is `int32` version 1, `uint32` layout id (= the file name's first number), `int32` room count, `int32` 16, `int32` rest size, then `uint8` 2, big-endian `uint32` uncompressed and compressed sizes, then zlib data.
  - The payload is a self-describing tree. Counts are zigzag varints: a struct with 3 fields is `06`, with 4 fields `08`. Struct fields are name strings followed by values.
  - Rooms are stored natively: descriptor path, 4×4 room matrix, two `int32`s, theme string, `int32`.
  - Doors and locators are objects in a trailing table (`/Script/Tourist.LevelGenRoomDoor`, `…LevelGenRoomLocator`) [files].
- **Theia fits the Nightmare layout unchanged** [files]:
  - `META_NM_Theia_00` and `META_NM_Start` have the same 84 geometry triangles (bounds (−33269, −71927, 7128) to (14224, −27996, 36655)) and the same door transform.
  - The layout's room translation (9522.8, 49961.8, −7127.6) and map bounds (±23746, ±21965, 0…29527) only recentre those bounds.
  - So the door, the door-blocker locator and the bounds fit the Theia room as they are. Only the room path differs.
- **How the game picks a layout** [files: `ULevelGenCache` exports and strings]:
  - It lists `*.biolayout` in the generator's folder (`LevelGen/`, file names `%u-%u.biolayout`).
  - It picks a file with `ChooseEvenChanceFilename`, `ChooseLockSeedFilename` or `ChooseForceIdenticalFilename`. `HMQ.LevelGenCacheForcedSeed` ("If non-zero, override random seed with this exact seed when loading a biome layout") forces the seed.
  - `ULevelGenCache.GetLastLoadStatus()` reports the last load, and `LoadSpecificLayout(Destination, LevelGenActor, LayoutPath, Seed)` loads a given file. Both are Blueprint-callable statics.
  - The Nightmare folder ships exactly one layout, `2273789153-1.biolayout`.
- **The Theia build, local only** (`.claude/tmp/2026-12-21-fmodel/theia-pak/`, made by `scripts/theia_layout.py`):
  - `2273789153-1.biolayout` is the shipped layout with the room path replaced (`META_NM_Start` → `META_NM_Theia_00`); everything else is byte-identical once decompressed.
  - `zz_ReturnalTheiaLayout_P.pak` is a v9 patch pak with that file at `Returnal/Content/LevelGen/Default__BP_AngenLevelGen_Nightmare_C/2273789153-1.biolayout`, stored uncompressed. The paks are unsigned, and a `_P` pak takes priority over `pakchunk0`, so it replaces the only Nightmare layout [engine].
  - The project's pak reader reads it back, and the entry equals the built file.
- **Test** [untested]:
  - Put the pak in `Content/Paks/` and launch. In Helios, run `biome_enter BC_Nightmare`, then `biome_cache` (added to the mod) to see which layout loaded.
  - Expected: the Nightmare biome with the Theia arena as its only room, so no `NM_Start` and no ending cutscene.
  - To undo, delete the pak. While it is installed, the game's real endings would load Theia instead of the bridge, so keep it in only for tests.
- **First run, 21 Dec 2026** [reported; UE4SS.log]:
  - `biome_enter BC_Nightmare` → Success; `biome_cache` → `Nightmare_C/2273789153`, so the cache loaded the patched layout.
  - You saw an empty sky, then fell next to a big black cube.
  - Restarting the cycle sent you to biome 1, and the saved cycle afterwards misbehaved. Restore the save backup before retrying.
- **Where things sit in the map files** [files]:
  - Boot layer `NM_Start_BootLayer`: the Teleport biome anchor is at (−8756, −42524, 8030), inside a closed 150 m box (`Floor_Start` at z 7823, four `Wall`s, `Ceiling` at z 17769).
  - `NM_Start`'s PlayerStart is at (−8199, −42442, 8119).
  - `NM_Theia_00`'s PlayerStart is at (−8587, −45189, 10738), and Theia's teleport point at (−7705, −41988, 8051).
  - So in map coordinates the arena overlaps the box. The fall points to an offset between the room instance and the spawn at run time, which the files don't settle [untested]. The black cube is likely the box or the unlit arena.
- **Retry tools** added to the mod [untested]:
  - `theia_info` prints the live positions of the player, every PlayerStart, the biome anchor and the Theia actors;
  - `theia_tp` teleports the player to the Theia room's PlayerStart (or its teleport point, or the chair) at its real runtime position.
- **Installed 21 Dec 2026, 11:15** (cut-content session, which now owns the Theia work; the game was closed): the updated `Scripts/main.lua` replaced the installed one in `ue4ss/Mods/BiomeSwitchMod/`. The previous mod folder is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1115/`. `zz_ReturnalTheiaLayout_P.pak` was already in `Content/Paks/`; the saves were not touched.
- **Retry steps:** launch with Steam offline and wait for `[BiomeSwitch] loaded: … theia_info, theia_tp` in `UE4SS.log`. In Helios run `viewmode unlit`, then `biome_enter BC_Nightmare`. Once the sky appears, run `theia_info`, then `theia_tp`.
- **Retry, 21 Dec 2026 (user; `UE4SS.log`): `theia_tp` did nothing.** It printed "no Theia actors loaded: the NM_Theia_00 room is not in the world".
  - `biome_enter BC_Nightmare` → Success.
  - `theia_info` eight seconds later: the player at (2012, -1014, 96891); the Boot map's PlayerStart at (0, 0, 44350); the Nightmare biome anchor (`NM_Start_BootLayer`) at (-8756, -42524, -91970); no `BP_TheiaBoss`, `BP_TheiaBoss_TeleportLocation` or `BP_TheiaChair`.
  - **Reading** [files and log]:
    - The biome loaded at the anchor's map position minus 100,000 in Z, while the player stayed about 1.9 km above it.
    - `biome_enter` calls `EnterBiome_Async` without the transition screen, so nothing moved the player.
    - Level-gen rooms stream around the player: `HMQ.LevelGenStreaming_Debug_Distance` 14,000, heuristic 2. So the Theia room never streamed in.
    - The anchor lies inside the Theia room's bounds (the same bounds as `NM_Start`, z 7,128 to 36,655 map-local).
  - **Next step, no install:** in the same session, `BugItGo -8756 -42524 -91800` (the engine cheat that moves the player to X Y Z; it is in this build). That puts the player 1.7 m above the anchor, inside the room's bounds. Then `theia_info`, then `theia_tp`.
- **`BugItGo`, 21 Dec 2026 (user; `UE4SS.log`): no effect.** The next `theia_info` had the player at (2012, -1014, -418840): the same X and Y and 516,000 units lower.
  - So the player had been falling since the switch. The ground they stood on unloaded with the old biome.
  - `BugItGo` joins the engine cheats that do nothing here (`Ghost`, `Teleport`, `Slomo`). Still no Theia actors.
- **Next, no install:** `TeleportToActor BP_BiomeAnchorActor_2`, the game's own cheat (`UHMQCheatManager::TeleportToActor(FString ActorName)`, Exec) [files].
  - `UTouristCheatManager` derives from `UHMQCheatManager`: the Returnal module calls its constructor.
  - The anchor's object name comes from `theia_info`'s full name.
  - If it doesn't move the player, the alternative is a mod command doing the same with UE4SS's `K2_TeleportTo`. That needs an install with the game closed.
- **`TeleportToActor BP_BiomeAnchorActor_2`, 21 Dec 2026 (user; `UE4SS.log`): it moved the player.** `theia_info` had them at (-8756, -42524, -92025), 0.55 m below the anchor and on the box floor, inside the Theia room's bounds.
  - Still no Theia actors, so the room is not streaming even with the player inside it.
  - The first run's empty sky points the same way: the game may not have created a room for Theia at all [untested].
- **Next, no install:** `HMQSetStreamLevelInstanceLoaded NM_Theia_00 1` and `HMQSetStreamLevelInstanceVisible NM_Theia_00 1` (game cheats, `UHMQCheatManager`), then `theia_info`.
- **Prepared, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod/` adds two commands; Lua blocks balance.
  - `theia_rooms` prints whether `META_NM_Theia_00` is in memory, every `LevelGenRoomStreamingActor` with its `RoomIndex`, the `NM_` streaming levels, and the level-gen actor's `AllRoomInfos`.
  - `theia_preload` loads `META_NM_Theia_00` into memory.
- **After `HMQSetStreamLevelInstanceLoaded/Visible NM_Theia_00 1`, 21 Dec 2026 (user: nothing visible; `UE4SS.log`):**
  - `theia_info` now finds the Theia level instance `/Game/Maps/Nightmare/NM_Theia_00_LevelInstance_0_b0`, with `PlayerStart_3`, `BP_TheiaBoss_TeleportLocation_2`, `BP_Theia_2` and the chair.
  - All of them report (0, 0, 0). So the level is loaded but not shown in the world; actors of a hidden streamed level have no world transform yet.
  - `theia_tp` then moved the player to (0, 0, 150), empty space, and they fell.
  - Whether the cheat or the time spent in the room loaded it is not settled.
- **How the cheat works** [files: disassembly of Returnal-HMQGame]:
  - `UHMQLevelBlueprintLibrary::HMQSetStreamLevelInstanceVisibleByName` takes the first streaming level that `HMQGetStreamingLevelInstance` finds by that name, and calls `ULevelStreaming::SetShouldBeVisible`.
  - The level-gen streamer decides room visibility too, and may hide the room again [untested].
- **Next, no install:**
  1. `TeleportToActor BP_BiomeAnchorActor_2`, back on the box floor.
  2. `HMQ.LevelGenStreaming_Debug_NeverHideRooms 1` (flags 0: "Level gen streaming never hide rooms").
  3. `HMQSetStreamLevelInstanceVisible NM_Theia_00 1`.
  4. `theia_info`. Run `theia_tp` only once the Theia actors report real positions, not (0, 0, 0).
- **Result, 21 Dec 2026 (`UE4SS.log`):** after the fall, `TeleportToActor`, `NeverHideRooms 1` and the visible command, `theia_info` found no Theia actors again. The level instance had unloaded, most likely while the player fell away from the room. Rooms unload when the player is far [untested].
- **Next, no install**, repeating the step that loaded it, with unloading and hiding off:
  1. `HMQ.LevelGenStreaming_Debug_NeverUnloadRooms 1`. `NeverHideRooms` is already 1.
  2. Standing at the anchor: `HMQSetStreamLevelInstanceLoaded NM_Theia_00 1`.
  3. Wait about 5 s, then `HMQSetStreamLevelInstanceVisible NM_Theia_00 1`.
  4. Wait about 5 s, then `theia_info`. `theia_tp` only with real positions.
- If that fails: the mod route. A `theia_show` command would set loaded and visible on the `NM_Theia_00` streaming level directly and print its state and `LevelTransform`, and `theia_tp` would refuse (0, 0, 0). That needs an install with the game closed.
- **Result, 21 Dec 2026 (`UE4SS.log`):** `HMQSetStreamLevelInstanceLoaded NM_Theia_00 1` loaded the level instance again; the Theia actors came back.
  - `HMQSetStreamLevelInstanceVisible NM_Theia_00 1` did not show it, even with `NeverHideRooms` and `NeverUnloadRooms` on; the actors still report (0, 0, 0).
  - So loading works from the console; showing does not.
- **Prepared for install, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod/Scripts/main.lua`, the installed script plus:
  - `theia_levels` prints, for every `NM_` streaming level, its package, `IsLevelLoaded`, `IsLevelVisible`, `bShouldBeVisible` and `LevelTransform`, then every `LevelGenRoomStreamingActor` with its `RoomIndex`. Read-only.
  - `theia_show` calls `SetShouldBeLoaded(true)` and `SetShouldBeVisible(true)` on the `NM_Theia_00` streaming level and prints the state before and after.
  - `theia_tp` now refuses a target at (0, 0, 0), so it can't drop the player into empty space.

  Lua blocks balance. No file or save writes.
- **Installed 21 Dec 2026, 11:47**, with the game process gone: the prepared `main.lua` replaced the installed one. The previous mod folder is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1147/`.
  - Retry: `viewmode unlit`, `biome_enter BC_Nightmare`, `TeleportToActor BP_BiomeAnchorActor_2`, `HMQ.LevelGenStreaming_Debug_NeverUnloadRooms 1`, `HMQ.LevelGenStreaming_Debug_NeverHideRooms 1`, `HMQSetStreamLevelInstanceLoaded NM_Theia_00 1`. Wait a few seconds, then `theia_levels`, `theia_show`, `theia_info`, `theia_tp`.
- **Retry result, 21 Dec 2026 (`UE4SS.log`, 09:51 UTC):**
  - This time the biome went into the upper bin: the anchor is at (-8756, -42524, 108030).
  - `theia_levels` lists 54 `LevelGenRoomStreamingActor`s with `RoomIndex` 1–53, left over from the Overgrown Ruins layout, plus one with `RoomIndex` 0, the Nightmare room.
  - The room's streaming level (`/Game/Maps/Nightmare/NM_Theia_00`) has `LevelTransform` (9523, 49962, -7128). That is the layout's room translation with no bin offset, so the room sits about 1 km from the anchor and the player.
  - It reports loaded false and visible false. `theia_show` set `bShouldBeVisible` true, but it stayed unloaded. Two more `LevelStreamingDynamic`s inside the Theia instance stay unloaded too.
  - `theia_tp` refused, as designed, since the Theia actors still report (0, 0, 0).
  - **Reading** [files, untested]: the anchor box is the arrival point while a biome loads. The game then moves the player into the start room: `UBiomeTransitionManager::EnterBiomeWithBin_Async` has `bTeleportPlayerToStartRoom`. `biome_enter` (`EnterBiome_Async`) never does that step, so the room, about 1 km away, never streams in around the player.
  - That is the biome route. The user chose the `open` route (§2b) for the fight.

### 2b. Theia lit through `open` (cut-content session, 21 Dec 2026)

**The user's report:** `open /Game/Maps/Nightmare/NM_Theia_00` gives a working fight (enemies spawn, the boss fights), but without the biome's lighting.

**What the biome adds** [files]:
- `BC_Nightmare` (`BiomeConfig_MainGame`) has:
  - `BootLayers` = [`/Game/Maps/Nightmare/NM_Start_BootLayer`, start visible];
  - `GlobalSublevels` = [`/Game/Maps/Global/AF_WorldAtmosphere`, start visible];
  - its level generator and level-gen table. Nothing else.
- `NM_Theia_00` itself has two `PointLightComponent`s and one `SpotLightComponent`. It has no directional light, sky light, fog or post-process volume, and `NM_Start_BootLayer` has no lights. So the arena's main light comes from the global sublevel, which `open` never loads.
- In code, `UBiomeBootEnvironment::Create(TransitionManager, Config, FTransform, …)` builds a biome's environment. Its methods `HideGlobalSublevels`, `InheritGlobalSublevels`, `CanInheritGlobalSublevels`, `GetAllLevelStreamings` show it streams the boot layers and global sublevels as level instances.
- The biome route has a call that also moves the player: `UBiomeTransitionManager::EnterBiomeWithBin_Async(Config, Type, BinIndex, StartRoomTransform, bTeleportPlayerToStartRoom, TransitionId, BootEnvironmentId)`. `biome_enter` uses `EnterBiome_Async`, which does not.

**Prepared, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod-light/Scripts/main.lua`, the installed script plus:
- `theia_light [level]` loads `AF_WorldAtmosphere`, or the level given, into the current world with `ULevelStreamingDynamic::LoadLevelInstance` at the origin, where `open` puts the arena.
- `theia_open` runs `open /Game/Maps/Nightmare/NM_Theia_00`. A `PlayerController:ClientRestart` hook then loads the atmosphere 3 s after the new pawn spawns, so the fight is one command.

No file or save writes. Lua blocks balance.

- **Installed 21 Dec 2026, 11:55**, with the game closed. The previous mod folder is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1155/`.
  - Test: launch with Steam offline, wait for `[BiomeSwitch] loaded: … theia_light, theia_open`, run `theia_open`.
  - If the arena is still dark, `UE4SS.log` shows the `LoadLevelInstance` line. `theia_light` retries by hand.
- **First run, 21 Dec 2026 (`UE4SS.log`): `theia_open` failed before opening the map.** The error was `attempt to call a TrivialObject value (method 'ConsoleCommand')`: `APlayerController::ConsoleCommand` is not reflected, so Lua can't call it. My bug.
  - Its flag was already set, so the hook still loads the atmosphere after the next pawn restart.
  - **Next, no install:** type `open /Game/Maps/Nightmare/NM_Theia_00`. If it is still dark a few seconds after you spawn, run `theia_light`.
  - **Fix prepared, not installed:** `theia_open` now uses `UKismetSystemLibrary::ExecuteConsoleCommand`, a BlueprintCallable static, on its default object (`.claude/tmp/2026-12-21-theia/BiomeSwitchMod-light/`).
- **Confirmed in game, 21 Dec 2026:** `open /Game/Maps/Nightmare/NM_Theia_00` plus the Nightmare biome's atmosphere level gives a lit, playable Theia fight. The user: "it worked as expected".
  - `UE4SS.log` (10:15:20 UTC): `LoadLevelInstance(/Game/Maps/Global/AF_WorldAtmosphere) -> ok=true`, an instance inside the `NM_Theia_00` world.
  - It needs only the `open` command and `theia_light` (or the armed hook). The Theia layout pak and the save are not involved.
  - The Theia layout pak stays installed: the user wants it kept for later.
- **Standalone mod, written 21 Dec 2026, not installed:** `.claude/tmp/2026-12-21-theia/TheiaFight/` (`enabled.txt`, `Scripts/main.lua`).
  - F7 runs `open /Game/Maps/Nightmare/NM_Theia_00` through `KismetSystemLibrary::ExecuteConsoleCommand`.
  - After the new pawn's `ClientRestart`, it loads `AF_WorldAtmosphere` with `LevelStreamingDynamic::LoadLevelInstance` at the origin.
  - No console, cheats, unlit view or ini edits. F7 is unbound in the installed mods.
  - Not yet known: whether it works without the console and cheat-manager mods, and what should happen after Theia is beaten.

### 2c. Why the Theia room never became the start room, and the fix (cut-content session, 21 Dec 2026)

**From the code** [files: disassembly of Returnal-Returnal-Win64-Shipping.dll]:
- `UBiomeTransitionManager::EnterBiome_Async(Config, Type, Id)` (what `biome_enter` calls) is a wrapper. It calls the `EnterBiomeWithBin_Async` implementation with bin -1, a default transform, boot environment -1 and **`bTeleportPlayerToStartRoom = true`**.
- `ULevelGenCache::LoadLevelGen_Internal` chooses the start room:
  - If a start-room name is already set, it uses that. Otherwise it takes the first room whose `ULevelGenRoomInfo::RoomName` contains `"Start"` (`FString::Find`, ignoring case).
  - It then calls `ULevelGenMap::RebaseStartRoom(Name, Location, Rotation)`. That looks the room up by `RoomName` (case-insensitive compare) and moves the map so the room sits at the biome's start transform.
- `META_NM_Start` has `RoomName = "NM_Start"`; `META_NM_Theia_00` has `RoomName = "NM_Theia_00"`. With the Theia layout, no start room is found, so:
  - the map is not moved: the room's `LevelTransform` stayed at the raw layout offset (9523, 49962, -7128), about 1 km from the bin's anchor;
  - and the player is not teleported.

  That is what the earlier runs showed.

**Fix, built and checked, not installed** (`scripts/theia_pak.py`; output in `.claude/tmp/2026-12-21-theia/pak-v2/`):
- A new `zz_ReturnalTheiaLayout_P.pak` with three stored entries:
  - the same Theia layout as the installed pak;
  - `Returnal/Content/Maps/Metadata/META_NM_Theia_00.uasset`, unchanged;
  - its `.uexp`, with `RoomName` changed to `"Theia_Start"`. That is the same length (11 bytes differ), so the package's sizes and offsets stay valid. `StreamInfo` (`BaseFileName`, `LongPackageName`) is untouched.
- The project's pak reader reads all three back byte-identical to their sources. The shipped `META_NM_Theia_00` files have the same paths and sizes, so the `_P` pak overrides them.
- **Test once installed:** in Helios, `biome_enter BC_Nightmare`, nothing else.
  - Expected: the game itself rebases the map at the start transform and teleports the player into the Theia arena, inside the Nightmare biome with its atmosphere. No ending cutscene, since `NM_Start`'s script is not in the layout.
- **Installed 21 Dec 2026, 12:38**, with the game closed. The previous pak, the layout only, is in `.claude/tmp/2026-12-21-theia/zz_ReturnalTheiaLayout_P.pak.before-1238`. Nothing else changed.
- **First test, 21 Dec 2026 (user; `UE4SS.log` 10:43 UTC):** `biome_enter BC_Nightmare` → Success. The player ended on the biome anchor platform, (-8756, -42524, -92025), and `theia_info` found no Theia actors.
  - *Corrected by the user:* the move to the platform came from running it inside a suspended cycle, not from the rename.
  - From Helios, `biome_enter` also puts the player on the platform, without the rain and without anything else.
- **Read-outs from Helios, 21 Dec 2026 (`UE4SS.log` 10:51 UTC): the rename works.**
  - `biome_cache` → `Nightmare_C/2273789153`, the Theia layout.
  - `theia_levels`: the room level `/Game/Maps/Nightmare/NM_Theia_00` now has `LevelTransform` (0, 0, -100000), the biome's start position. With the old pak it was (9523, 49962, -7128).
  - So the game took the renamed room as the start room and rebased the map onto the platform the player stands on. `NM_Start_BootLayer` is loaded and visible at the same place.
  - The room level itself stays unloaded: loaded false, visible false, `bShouldBeVisible` false.
  - Restarting the cycle inside Nightmare loops forever; the way out is closing the game (user).
- **Why it may still not load** [files, untested]: `biome_enter` is the debug menu's shortcut, `EnterBiome_Async` with no loading screen.
  - In the game's own switch, the loading screen waits until the new biome is loaded and the player's room is ready (§2).
  - Before the rename there was no start room, which fits the earlier endless Nightmare loading screen.
  - `biome_enter_full` runs that switch (register the transition, `EnterBiome_Async`, `StartGameTransitionScreen`) without the story flags.
- **Next test, no install:** fresh launch, in Helios `biome_enter_full BC_Nightmare`.
- **Result, 21 Dec 2026 (user): endless loading screen.** `UE4SS.log` shows the three calls with no errors; the game writes no log of its own.
  - `BPC_GameTransitionScreen` only clears through `BP_ReadyTransition` (`TeleportPlayerToSuspendLocation`, `SetLoadingScreenState(false)`, `FinishTransition`). That native ready never comes, which fits a start room that never loads.
- **What the developers used to put a player in a room** [files: `WBP_MegaDebug` TeleportToRoom]:
  - `UTouristHelperLibrary::GetCurrentBiomeMap(WorldContext)`, then `ULevelGenMapIngame::GetRoomTeleportLocation(RoomIndex, out Location, out Rotation)`, then `TeleportPlayers(Location + (0, 0, 200), Rotation)`.
  - Rooms have `GetRoomStreamingActorByIndex`, `IsLoaded`, `IsShown`, `GetVisibleCount` and `Show(Context, Reason)`; the player's `LevelGenStreamingFocus` has `IsAddedToStreamer` and `AddToStreamer`. All BlueprintCallable.
- **Prepared, not installed:** `theia_go` in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod-go/`.
  - It does that TeleportToRoom for room 0, logging the room's state, the streaming focus and the teleport point.
  - After 5 s it logs again. If the room is still not shown, it calls the room's own `Show()` and logs once more.
  - Lua blocks balance. Moves the player only.
- **Installed 21 Dec 2026, 13:02**, with the game closed. The previous mod folder is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1302/`.
  - Test: fresh launch, in Helios `biome_enter BC_Nightmare`, on the platform `theia_go`.
- **Result, 21 Dec 2026 (`UE4SS.log`):** `theia_go` stopped at "no current biome map". The game never made Nightmare the current biome.
  - In code, the switch that makes a biome current (it shows the global sublevels, shuts the old level gen down, inherits global sublevels, then calls `UBiomeManager::EnterBiome`) runs only from callbacks after the destination boot environment has loaded and become visible.
- **The user's reading, 21 Dec 2026, which sets the direction:**
  - The Nightmare biome is the ending stage. Going there puts the player in first person, as the cinematic maps suggest; it is not a fight biome.
  - The fight appeared when the end-game sequence's triggers had run: `open` of the Nightmare maps plays the ending and credits, then spawns the player in the dome with the models loaded and the fight working. `theia_light` added the missing lighting.
  - So the biome route can't give the fight, which was predictable. The renamed-room pak stays installed, as the user asked.
  - The open route is the base. What is left there is the unskippable ending and credits before every fight.
- **Open route, what the Theia map holds itself** [files: `NM_Theia_00.umap`, decoded]:
  - Its persistent level has two `LevelStreamingDynamic` sublevels: `/Game/Maps/Global/AF_PostProcess_dev` and `/Game/Maps/Global/AF_WorldAtmosphere`. Neither loads when the map is opened directly.
  - `theia_light` loads the second one. The post-process level is the other missing piece of the intended look [untested].
  - The level script `NM_Theia_00_C` (`HMQLevelScriptActor`) has no script of its own, so the ending and credits are not started by the map.
- **Where the ending and credits come from: not found yet** [files]:
  - The loading-screen component (`BPC_GameTransitionScreen`) only picks biome intro and resume movies (`SelectForestIntroMedia`, `SelectSwampIntroMedia`, `SelectTTIntroMedia`, `SelectResumeMedia`).
  - The credits are a `UCreditsBase` widget (`ECreditsType` Base, DLC, PCBASE) with their own music events (`MX_Play_Credits_*Ending`). The decoded assets never reference it.
  - Per the asset session, the ending cinematic is started by `NM_Start`'s room script.
- **How the working fight was reached is not settled.**
  - The user's report: opening plays the ending and credits, then spawns them in the dome with the fight working.
  - Whether `NM_Start` was opened first is not known. A question I asked read like a test choice, and the user's answer was not a report.
- **What the fight itself depends on** [files: decoded Theia Blueprints]:
  - `BP_TheiaBoss` BeginPlay only sets up weapons (`BPL_Boss_Helper.SetupWeapons`), animation requests and its visual actor.
  - `BP_TheiaController` on possess starts its behaviour tree from the boss settings and sets its lives from `HealthPerPhase`.
  - The wave spawner `BP_TheiaEnemySpawner` is a `RoomOverseer`.
  - None of them reads a story flag, the save or the ending state. So the files give no reason the fight needs `NM_Start` first [untested].
- **Decisive test, no install:** fresh launch, then from Helios `open /Game/Maps/Nightmare/NM_Theia_00` and `theia_light`, without `NM_Start`.
  - If the fight starts, the ending and credits are skipped just by leaving `NM_Start` out.
  - If not, what differs (first person, no weapon, no boss) shows what `NM_Start` sets up.
- **Confirmed in game, 21 Dec 2026 (user): the direct route works.** A fresh launch, then from Helios `open /Game/Maps/Nightmare/NM_Theia_00` and `theia_light`, without `NM_Start`, gives the lit Theia fight: "it worked, fought a bit". So the ending and credits are skipped by leaving `NM_Start` out.
  - The user saw a cut potion in the arena this time.
  - Consumables the user found in the arena and called new (user's screenshots, 21 Dec 2026):
    - **Ether Protection Booster**: "Consumes 4 Ether. +50% Protection increased for 10secs." This replaces the earlier guess of Ether for health.
    - **Clarity Bomb**: the pickup shows the placeholder texts `CLARITY BOMB NAME` and `CLARITY BOMB DESC`, so it has no game text.
    - The ground pickups in the same shots are Alt-Fire Coolant (`AST-AC-025`, "Instantly resets Alt-Fire Cooldown.") and Interference Sphere (`AST-AC-024`, "Disables all turrets within area.").
  - **Open problem: dying doesn't end the run.** The player lies dead on the floor while the enemies keep attacking. The cycle-end flow does not run in a directly opened map [untested why].
- **How death normally ends a run** [files: `BP_GameState` decoded; Returnal-Returnal-Win64-Shipping.dll disassembly]:
  - `ATouristPlayerController::HandlePlayerDeath` calls `ATouristGameState::ResetCycle`. Its Blueprint side only clears Tower flags and counters and releases the transition lock.
  - The game-over screen comes from `BP_GameState`'s `OnCurrentGameStateChanged`. On state 3 it pushes `WBP_GameOver`, unless `CinematicManagerComponent.IsCinematicRunning()` is true; then it waits for that cinematic's `OnCinematicComplete`.
  - The screen's dismissal calls `ATouristPlayerController::OnDismissGameOver(RestartGame)`.
  - The pieces are BlueprintCallable: `TouristGameState.TriggerGameOver()`, `TouristPlayerController.OnDismissGameOver(bool)`, `TouristGameInstance.RestartGame(ManualRestart, ForceBiome, ForceBiomeConfig)`.
  - Why the opened arena never reaches game over (state not set, or a cinematic counted as running) is not settled.
- **Prepared, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod-death/`. It adds a hook on `TouristPlayerController:HandlePlayerDeath`, active only while the world is `NM_Theia_00`:
  - 3 s after death: `TriggerGameOver()`.
  - 5 s later, if no `WBP_GameOver` is up: `OnDismissGameOver(true)`.
  - `theia_end` runs the same by hand, in case the hook doesn't fire. Each step is logged. Lua blocks balance.
- **Installed 21 Dec 2026, 14:56**, with the game closed. The previous mod folder is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1456/`.
  - Test: from Helios, `open /Game/Maps/Nightmare/NM_Theia_00`, then `theia_light`, then die.
  - Expected: the game-over screen, or a restart about 8 s after death. If nothing happens, `theia_end`.
- **Result, 21 Dec 2026 (user; `UE4SS.log`): the hook never loaded.**
  - At start-up UE4SS logged `main.lua:517: Tried to register a hook ... but no UFunction with the specified name was found`. The script stopped there, so `theia_end` and the hook were never registered.
  - The game's own classes don't exist yet when UE4SS starts mods; engine functions such as `PlayerController:ClientRestart` do.
  - The game still reached game over: the user heard its audio. `WBP_GameOver` stayed hidden, which fits `BP_GameState` waiting on a running cinematic.
- **Fixed, prepared, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod-death2/`.
  - `theia_end` is registered first.
  - The `HandlePlayerDeath` hook is registered on the first pawn restart, inside `pcall`, so a failure is logged instead of stopping the script.
  - After death in `NM_Theia_00` it waits 4 s, logs `IsCinematicRunning`, and, if no game-over screen is visible, calls `OnDismissGameOver(true)`.
- **Installed 21 Dec 2026, 15:42**, with the game closed. The previous mod folder is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1542/`.
  - Check after launch: `UE4SS.log` has the `loaded` line, and after the first spawn `hook TouristPlayerController:HandlePlayerDeath: true`.
- **Result, 21 Dec 2026 (`UE4SS.log`):** the mod loaded and the hook registered.
  - At death it logged `cinematic running: false` and no game-over screen, then `OnDismissGameOver(true): true`. The same happened for `theia_end`.
  - Nothing followed: there was no `ClientRestart` line, which CheatManagerEnabler logs for every new pawn. The run did not restart.
- **Why the restart does nothing** [files: Returnal-Returnal-Win64-Shipping.dll and Returnal-HMQGame-Win64-Shipping.dll disassembly; `BP_GameMode` decoded]:
  - `OnDismissGameOver(true)` → `ServerOnDismissGameOver` → `UTouristGameInstance::RestartGame(false, None, null)` → `ATouristGameMode::RestartGame`.
  - `RestartGame` asks `UBiomeManager::GetAndCacheBootMode`, which reads the persistent level's name: the FastBoot prefix is mode 2, Shelter is mode 1, anything else is mode 0. Only mode 2 restarts through the biome system.
  - Any other mode calls `ATouristGameMode::ReloadLevel`. In the editor that uses `UGameplayStatics::OpenLevel`. In the packaged game it calls `UHMQLevelBlueprintLibrary::ServerOpenLevel` with the map's short name (`GetCurrentLevelName(..., true)`, i.e. `NM_Theia_00`), which calls `UWorld::ServerTravel`.
  - `BP_GameMode` has `bUseSeamlessTravel = true`. In UE 4.25, seamless travel checks `FPackageName::DoesPackageExist`, which fails for a short name [engine source, not seen in a log]. So the travel never starts.
  - The game state is set to Game by `BP_GameMode` BeginPlay (`NotifyGameStarting`). `ATouristGameState::OnPlayerDeath` handles a death only in that state, and it is what calls `TriggerGameOver`.
  - The game-over screen is pushed with `HMQScreenManager.PushScreenByClass(WBP_GameOver_C)` and then `MaybeChangeScreen()`. `MaybeChangeScreen` changes screens only when the current screen allows it. Which screen holds it in the arena is not known yet.
- **Prepared, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod-death3/`. It reloads the arena by its full path, the way the user types `open /Game/Maps/Nightmare/NM_Theia_00`, through `KismetSystemLibrary.ExecuteConsoleCommand`. The atmosphere reloads after the new pawn, through the existing hook.
  - When it runs: 6 s after death if no game-over screen is visible; after `OnDismissGameOver` if the screen does show; and with `theia_end` at once.
  - At death it also logs the game state, any `WBP_GameOver` and every `HMQScreenWidget` with its visibility.
  - `theia_open` uses the same call, replacing the broken `ConsoleCommand`. Lines 1–374 are unchanged from the installed copy.
- **Installed 21 Dec 2026, 16:02**, with the game closed. The previous mod folder (the 15:42 version) is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1602/`.
  - Check after launch: `UE4SS.log` shows both hooks `true` after the first spawn.
  - Test: `theia_open` (or `open` plus `theia_light`), then die. Expected: the arena reloads about 6 s after death, lit.
- **Result, 21 Dec 2026: `theia_open` crashed the game** (user; `UE4SS.log`; the crash report, copied to `.claude/tmp/2026-12-21-theia/crash-1605/`).
  - The last log line is `open /Game/Maps/Nightmare/NM_Theia_00: true`, so `ExecuteConsoleCommand` returned without an error.
  - Then came `EXCEPTION_ACCESS_VIOLATION reading address 0x31` in UE4SS.dll, with `rax = 0x29`. That is a virtual call through a stale object: 0x29 + 8 = 0x31.
  - My bug: the new `OpenArena` ran deferred, through `ExecuteInGameThread`, and still wrote to the console command's `Ar`. That output device exists only while the command runs. `theia_end` had the same bug. No other deferred code in the mod uses `Ar`; a script checks this.
- **Fixed, prepared, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod-death4/`. `OpenArena` logs only to `UE4SS.log`. `theia_open` and `theia_end` write to the console before deferring. 19 changed lines.
- **Installed 21 Dec 2026, 16:08**, with the game closed. The previous mod folder (the 16:02 version) is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1608/`.
  - Test: `theia_open`, then die. Expected: the arena opens lit, then reloads about 6 s after death.
- **Result, 21 Dec 2026, 16:13–16:19** (user; `UE4SS.log`; crash report copied to `.claude/tmp/2026-12-21-theia/crash-1619/`):
  - `theia_open` worked: the arena loaded and lit up 3 s after the pawn spawned.
  - **The game skips the game-over screen in the arena.** About 0.5 s after each death it calls `OnDismissGameOver` itself (the hook fired 0.47 s and 0.49 s after `HandlePlayerDeath`). That is why no game-over screen showed. The caller is a Blueprint that is not decoded; the native call in `OnRep_CurrentGameState` is only for LevelComplete.
  - First death: the hook reloaded the arena, and the new pawn arrived 2.2 s after `open`. **My bug:** the 6 s fallback then reloaded it again, so a second map came 5 s after the first, and both delayed atmosphere loads went into it.
  - The user saw the boss idle after the first reload and working after a "re-shuffle of the inventory". My reading, to confirm: that was the second reload, which resets the inventory.
  - Second death: the same reload crashed the game about 3 s into loading, with `LowLevelFatalError` "Could not find SuperStruct BP_DST_Generic_C to create BP_DST_FogBoss_C". This is the engine's package loader (CoreUObject). `BP_DST_FogBoss` is a damage-shape type of the FogBoss weapons that Theia uses.
  - The cause is not proven. The only difference I can see from the reload that worked is that the map being left held two atmosphere copies.
- **Prepared, not installed:** `.claude/tmp/2026-12-21-theia/BiomeSwitchMod-death5/`. It does one reload per death:
  - The reload happens 1.5 s after the game's own `OnDismissGameOver`.
  - A second request is ignored while a reload runs.
  - The 6 s fallback runs only if no reload started. A delayed atmosphere load that belongs to an older map is skipped.
  - `theia_end` forces a reload. The screen logging is removed. Lines 1–395 are unchanged.
- **Installed 21 Dec 2026, 16:30**, with the game closed. The previous mod folder (the 16:08 version) is in `.claude/tmp/2026-12-21-theia/BiomeSwitchMod.before-1630/`.
  - Test: `theia_open`, die several times. Expected: per death, one `open` line in `UE4SS.log`, then one atmosphere load.
- **Result, 21 Dec 2026, 16:32–16:36: works** (user: "keep respawning, boss fight start over again"; `UE4SS.log`).
  - `theia_open` opened the arena, and it lit up 3.1 s after the new pawn.
  - Two deaths. Each gave one `OnDismissGameOver` from the game (0.49 s after the death), one `open` 1.6 s later, a new pawn 2.0 s after that, and one atmosphere load. There was no crash.
- **Theia beaten, 21 Dec 2026, after 16:44** (user: "won the fight, after failing multiple times"). The user played without a mouse, on W, S, Shift and E only, and called it very hard.
  - Two more deaths before the win, at 16:41 and 16:44, each reloaded once.
  - The win itself left nothing in `UE4SS.log`: the mod does not watch the boss's death, and no new pawn followed.
  - After the win (user): you can run around, and Theia's body stays where she fell. The user was too far away to see more.
- **Nothing follows the win in this build** [files: `BT_TheiaBoss`, `BTT_TheiaBoss_ChangeState`, `BP_TheiaController`, `BP_TheiaBoss` decoded]:
  - The tree's "Zero Health" branch kills all bullets and all spawned enemies first.
  - With phases left, it teleports Theia, changes the state, and restores health and the health bar for the next phase.
  - After the last phase it sets the final state and runs a 1,000,000 s wait, so Theia stays in place for good.
  - `ChangeState` only writes the blackboard `State` and `BP_TheiaBoss.CurrentBossState`. Neither these Blueprints nor the arena's level script (`NM_Theia_00_C`, empty) end the level or move on.
  - The only post-fight content in the files is `NM_Theia_Cine`: the bridge ending with the astronaut and Theia, then the credits (E06v).
- **Post-win death, 21 Dec 2026, 17:05** (user; `UE4SS.log`): dying after killing Theia reloaded the arena once, and the fight started again. That reopen is the case that crashed on 20 Dec at 23:50, with the same SuperStruct error. In all, the arena reopened 8 times on 21 Dec and crashed once.
- **Package, prepared, not installed:** `returnal-mods/TheiaFight/` (moved from this repo).
  - `TheiaFight/` is a standalone UE4SS mod: F7 or the console command `theia` opens the arena; it loads the atmosphere and reloads the arena once per death. It contains only the parts proven above, plus the keybind, which is untested.
  - `README.md` is for players.
  - It needs no pak. On 20 Dec the fight worked through `open` before any pak existed (E06e+). The layout pak would also replace the real ending, so it must not ship.
- **Test install, 21 Dec 2026, with the game closed:**
  - `TheiaFight` was copied into `ue4ss/Mods/`, identical to the package.
  - `BiomeSwitchMod` was switched off by renaming its `enabled.txt` to `enabled.txt.off`, so only one mod reloads the arena. To switch it back on, rename the file back.
  - The layout pak stays installed.
  - Test: F7 from Helios, the `theia` command, one death, F7 inside the arena.
- **Result, 21 Dec 2026, 17:51–17:54: the package works** (user: "everything works from my perspective"; `UE4SS.log`):
  - TheiaFight loaded, and both game hooks registered.
  - F7 from Helios opened the arena, and it lit up 3.1 s after the pawn spawned.
  - F7 inside the arena and the `theia` command each restarted the fight: one `open`, a new pawn about 2 s later, then the atmosphere.
  - There was no crash.
  - Deaths at 17:57 and 17:59, after the first read of the log: each gave the game's `OnDismissGameOver` 0.5 s after the death, one `open` 1.6 s later, a new pawn about 2 s after that, and then the atmosphere. There was no crash. The user died more often than that and saw no issue.
- **The reload crash, so far** [files: crash dumps in `.claude/tmp/2026-12-21-theia/crash-1619/`; Returnal-CoreUObject and Returnal-Engine disassembly]:
  - Same-map reopens of the arena: 2 crashes (20 Dec 23:50 after killing Theia; 21 Dec 16:19) in about 13. Opening it from Helios: no crash in about 10.
  - The fatal is raised on the async loading thread (`s.AsyncLoadingThreadEnabled=True`) in CoreUObject at 0x180041661, source line 3114. While it serializes the export `BP_DST_FogBoss_C`, a class, the lookup of its super `BP_DST_Generic_C` (with "must be serialized") returns nothing. The same lookup holds the "Missing Dependency … still waiting for creation / serialization / has RF_NeedLoad" messages.
  - The game thread was in `UEngine::Browse` → `UEngine::LoadMap` → `LoadPackage` of the new map, waiting for the loader. So this is the map load itself, not a later gameplay load.
  - `LoadMap` calls `UEngine::TrimMemory`, which runs `CollectGarbage`, before `LoadPackage`. So the old arena's objects are collected first, unless they are still referenced or still loading.
  - Not found yet: why the parent class is not ready.
  - **Hypotheses.** (a) A load is started while the old arena is torn down, after `LoadMap`'s first `FlushAsyncLoading`, and is still in flight when the new arena's load needs the same classes. (b) The old arena's classes are not fully gone when the same map loads again.
  - Both fit the pattern: the crash happens when the arena reopens itself, and never when it is opened from Helios.
- **Transition maps** [files: `all.tsv`, the full pak listing]: the engine's `TransitionMap` (`/Game/Maps/Misc/DefaultTransition`) and `/Engine/Maps/Entry` are not in the game's paks. Seamless travel could not work here anyway.
  - The smallest maps are empty levels: `/Game/Maps/CrimsonDesert/MainPath/Teleporters/Test` and `/Game/Maps/Hospital/Hospital_Lighting_1`, each a 1,956-byte `.umap` plus a 687-byte `.uexp`.
- **Fix under test, prepared, not installed:** `.claude/tmp/2026-12-21-theia/TheiaFight-stress/`.
  - Reloads from inside the arena go through the empty `Test` map first: open it, wait until that world is up, wait 1 s, then open the arena. Opening the arena from elsewhere stays direct.
  - This addresses both hypotheses. The second `LoadMap` starts with `FlushAsyncLoading`, and by then the old arena was collected one full load earlier.
  - `theia_stress [count] [safe|direct] [seconds]` reloads the arena by itself and logs each reload. Planned runs: a `direct` baseline that should crash about once in ten, then a `safe` run.
- **Installed 21 Dec 2026, 19:12**, with the game closed, in place of the published 0.1.0 script. The backup is `.claude/tmp/2026-12-21-theia/TheiaFight.before-1912/`. BiomeSwitchMod stays off and the pak stays.
  - The user asked why not go back to Helios instead. Opening Helios's map directly is a bare map without the biome system, and the real Helios needs the game's boot and biome flow, which a directly opened map cannot restart into. The empty map only has to unload the arena, so it should be the quickest and least involved option. That is reasoning, not tested.
  - Runs: `theia_stress 20 direct`, then `theia_stress 30 safe`.
- **Result, 21 Dec 2026, 19:19 and 19:23: both runs crashed** with the same SuperStruct fatal, during the arena's `LoadMap` → `LoadPackage` (dumps in `.claude/tmp/2026-12-21-theia/crash-stress-*`).
  - The direct run crashed at about the 3rd or 4th reload (user).
  - The safe run went through the empty `Test` map every time and crashed on the 5th arena load of the session (`UE4SS.log`).
  - So the empty map does not help, which rules out both hypotheses above. The empty map also spawns a pawn.
  - All crash data so far: 4 crashes in about 21 arena loads that came from another map (the arena itself or `Test`). None in about 10 arena loads from Helios, though those were all the first load of a session.
- **Back to base** [files: Returnal-Returnal-Win64-Shipping.dll]:
  - `UBiomeManager`'s boot-mode prefixes are `Boot` (FastBoot), `Shelter_` and `FTEST_Shelter_`. So the normal game runs in the persistent level `/Game/Maps/System/Boot`, with Helios and the biomes streamed into it.
  - `UBenchmarkManager::ReturnToBoot` returns with `UGameplayStatics::OpenLevel("Boot")`.
  - `TouristGameInstance` has `GetBootMenuState`/`SetBootMenuState` (`EBootMenuState`: None, Inactive, Pending, Active). Whether the Boot map shows the menu again is untested.
- **Death to base, prepared, not installed** (the user's choice): `.claude/tmp/2026-12-21-theia/TheiaFight-base/`.
  - After a death in the arena, the game's own `OnDismissGameOver` call is followed 1.5 s later by `open /Game/Maps/System/Boot`; F7 then opens the arena from Helios.
  - `theia_stress [count] [base|direct] [seconds]` repeats arena → base → arena by itself. It opens the arena only once you have spawned in base, plus 8 s.
  - This tests whether arena loads from base avoid the crash.
- **Installed 21 Dec 2026, 19:37**, with the game closed. The previous script (the empty-map test build) is in `.claude/tmp/2026-12-21-theia/TheiaFight.before-1937/`. The published 0.1.0 script is in `TheiaFight.before-1912/`.
  - Test: F7 from Helios, then die. Note whether `Boot` lands in Helios or the main menu. Then `theia_stress 10 base`.
- **Result, 21 Dec 2026, 20:30–20:34: death to base works** (user; `UE4SS.log`).
  - After each death, the game's `OnDismissGameOver` came 0.5 s later, then `open /Game/Maps/System/Boot` 1.5 s after that.
  - The user saw no menu: "a new scene and cycle loads". So the death ended the cycle, and `Boot` started a new one.
  - F7 from base opened the arena again (the second arena load of the session) without a crash. Two arena loads, both from base; the stress run was not started.
  - The first pawn in base comes 0.4 s after `open Boot`. More pawn changes follow during the new cycle's scene (at +67, +73 and +82 s in the first round).
  - So the stress loop's "8 s after the first pawn" would open the arena during that scene. Prepared fix, not installed: `.claude/tmp/2026-12-21-theia/TheiaFight-base2/` waits until base has had no pawn change for 20 s.
  - F7 works anywhere in a run, inside or outside the Helios ship; it only opens the map.
- **Installed 21 Dec 2026, 20:37**, with the game closed: `TheiaFight-base2`. The previous script is in `.claude/tmp/2026-12-21-theia/TheiaFight.before-2037/`.
  - Test: F7, then `theia_stress 10 base` in the arena.
- **Result, 21 Dec 2026, 20:39–20:40: crash in the first round**, the same SuperStruct fatal during the arena's `LoadMap` (`UE4SS.log`; dump in `.claude/tmp/2026-12-21-theia/crash-base-*`).
  - `open Boot` came at 20:39:56, and the first pawn in base 0.3 s later. The next pawn change did not come within 20 s, so the loop opened the arena at 20:40:17, during the new cycle's scene. The crash followed about 4 s later.
  - The arena opened from base crashed when the new cycle was still starting. When the user waited about 90 s by hand, it worked.
  - All the crashing loads came soon after a map change or a fight, from a loop or a reload. The safe ones came from a settled base. This points to load activity overlapping the arena's load, but that is not proven.
- **Prepared:** `.claude/tmp/2026-12-21-theia/TheiaFight-base3/`. The stress loop opens the arena only once 90 s have passed since `open Boot` and there has been no pawn change for 20 s.
- **Installed 21 Dec 2026, 20:45**, with the game closed. The previous script is in `.claude/tmp/2026-12-21-theia/TheiaFight.before-2045/`.
  - Not run: the user stopped long tests so the other sessions can go on.
- **TheiaFight 0.2.0** (`returnal-mods/TheiaFight/` (moved from this repo); zip `.claude/tmp/2026-12-21-theia/release/TheiaFight-0.2.0.zip`). **Installed 21 Dec 2026, 20:56** with the game closed; the previous test build is in `.claude/tmp/2026-12-21-theia/TheiaFight.before-2056/`. The game folder now has TheiaFight 0.2.0 on, BiomeSwitchMod off (`enabled.txt.off`) and the layout pak in place:
  - A death in the arena goes to base (`open /Game/Maps/System/Boot`, 1.5 s after the game's `OnDismissGameOver`), and a new cycle starts.
  - F7 and `theia` do nothing inside the arena. The test code is removed.
  - Confirmed for this flow: death to base twice, and F7 from a settled base once, the session's second arena load. Not confirmed: how often the arena crashes when opened from base. It crashed once when opened 20 s after `Boot`.
  - The README tells players to wait until they have control in the new cycle before pressing F7.
  - Still open: the crash's root cause. The best lead is load activity overlapping the arena's own load.

## 3. BP_CheatManager: BPCheat names and the developer-save events

`Returnal/Content/Gameplay/Game/BP_CheatManager` (pakchunk1_s3) is the player controller's cheat class: `BP_PlayerController` sets `CheatClass = BP_CheatManager_C` [files].

**How `BPCheat <EventName>` works** [files: disassembly]: `UTouristCheatManager::BPCheat(FName)` calls `UObject::FindFunction(EventName)`. If the function exists and has no parameters (`NumParms == 0`), it runs it with `ProcessEvent`; otherwise it does nothing.

**The only parameterless Blueprint functions in `BP_CheatManager`** [files]:

| `BPCheat` name | What it does |
|---|---|
| `BP_TTDumpElevatorsInPlayerRoom` | Prints the Tower elevators in your room to the log (name, location, mode, state, main-path, enabled), or "No TTElevators found." Writes nothing. |
| `ReceiveInitCheatManager` | Re-runs the cheat manager's start-up: finds every `BPDA_PlayerLoadout_C` under `Gameplay/Player/AlwaysCook/Loadouts/` and loads them for `SetLoadout`. Writes nothing. |

Everything else in the class takes parameters, so `BPCheat` cannot call it: `BP_TTSetElevatorEnabledInPlayerRoom`, `BP_TTInteractWithElevatorInPlayerRoom`, `ReceivePlayMedia`, `SetLoadout`, `ApplyLoadout`, `GuessLoadout`, `DoConsoleCommand`, `GetPlayerLoadoutNames`, `GetLoadoutInfo`, `GiveMetaMod`, `GiveRandomConsumable`. `BPCheat` also finds the native parameterless functions of `TouristCheatManager` and `CheatManager`, which are console commands already [files].

**`SetDeveloperSaveGame` and `ClearDeveloperSaveGame`** [files: disassembly + the BP's defaults]:
- `BP_CheatManager` does **not** implement `ReceiveSetDeveloperSaveGame` or `ReceiveClearDeveloperSaveGame`. The C++ fires them on nothing.
- The C++ itself:
  - gets the game state;
  - for each entry of an FName array on the cheat manager, calls a game-state function, a different one in `Set…` and `Clear…`;
  - then walks the player character's ability-system entries and calls a function per ability.
  - The array's name and the called functions are not exported. That the array is `DeveloperFlags` (a property of this class, set in the Blueprint below), and that the functions set and clear persistent flags, comes from layout and naming [untested].
- `DeveloperFlags` in `BP_CheatManager` = `FirstPlay`, `SecondPlay`, `CombatEnabled`, `LockOnEnabled`, `AltFireIntroduced`, `AltFireUnlocked`, `PistolIntro`.
- So `SetDeveloperSaveGame` most likely writes these story flags into your save, and `ClearDeveloperSaveGame` removes them (bound to Alt+V and Ctrl+V in `DefaultInput.ini`). **Treat both as save-changing: avoid them, or use a copy.**

**`OpenDebugMenu`** [files: disassembly]:
- It gets the player controller's HUD and checks that it is a `TouristHUD`, then calls a HUD function whose body is a single `ret`. It is compiled out of the shipping build.
- `TouristHUD.ToggleDebugHUD`, which the debug widget uses to open and close itself, also lands on that empty `ret`.
- **That is why E06b showed an empty line and nothing else.** No console command opens the MegaDebug menu in this build.

**`SetLoadout` writes progress** [files], worth adding to the README's "Avoid" list:
- `SetLoadout <n>`, `SetLoadout -1` (key 9, MegaDebug "Guess Best") and `SetLastLoadout` ("Apply Last", default index 13) run `ApplyLoadout`.
- `ApplyLoadout` resets abilities, proficiency and max health, and removes artefacts, parasites and suit nodes.
- It sets `ModifyMoney` and `SetClarity`, and calls `Inventory.UnlockItem` for each `UnlockedItemClasses` entry.
- It sets `SetPersistentGameplayFlag` (discovery) for each `DiscoveredItemClasses` entry and `SaveGame.SetFlag` for each `GameplayFlags` entry, and clears all flags first when the loadout's `ClearAllGameplayFlags` is set.
- It adds artefacts, parasites, suit nodes and stat upgrades through `GiveMetaMod`, which sets discovery flags and updates stats.
- When the loadout's `Consumable` is true, it calls `GiveRandomConsumable` three times: a random `BP_ColCon_Base_C` subclass from `Gameplay/Collectibles/Consumables/`, spawned 2 m above you and auto-collected.
- `GuessLoadout` (used by `SetLoadout -1`) picks by `BiomeManager.GuessCurrentBiome` first:

  | Biome guess | Loadout |
  |---|---|
  | AlienForest | AlienForest |
  | Swamp | Swamp |
  | Citadel, CitadelPast | Citadel |
  | CrimsonDesert, CrimsonCity | CrimsonDesert |
  | UnderwaterRuins, ExcavationSite | Underwater |
  | IceComplex | IceComplex |
  | Nightmare | Nightmare |
  | NoBiome, AF_AprilDemo, Debug_Minimal, TimelessTower, TimelessTower_Open | none: falls through to the map name |

  On the map name it matches the prefixes `AF_`, `CD_`, `CI_`, `IC_`, `Swamp_`, `NM_` (Nightmare) and `UR_`. Otherwise it falls back to Alien Forest.
- **Keys** (`DefaultInput.ini` `DebugExecBindings`): 9 = `SetLoadout -1`, Ctrl+9 = `SetLastLoadout`, F10 = `ToggleDebugInputKeys`.

**The parent loadout's defaults**, `Gameplay/Player/Data/BPDA_PlayerLoadout` [files]:
- `ClearAllGameplayFlags` true, `SetAllTutorialFlagsDone` true, `Consumable` true, `DisableLockedTraits` true.
- Health and max health 100%, Ether (`MinClarity`/`MaxClarity`) 1–5.
- `WeaponClasses`: pistol, KineticRifle, BionicShotgun or PinPointer, one picked at random.
- `GameplayFlags` (12): `FirstPlay`, `BladeIntro`, `GunIntro`, `PistolIntro`, `MistIntroduced`, `AltfireIntroduced`, `HouseKeyFound`, `ParasiteIntro`, `ChaserIntro`, `MistGatePassed`, `FirstTimeSecondPlay`, `CitadelGateVO`.
- `ClearSavegame` true, but only the loadout's info text reads it; `ApplyLoadout` ignores it.
- Not set, so 0 or false: money, proficiency, the artefact, parasite, suit-node, stat-upgrade and key counts, `UnlockConsumableSlots`.

**What that means for each loadout** [files]:
- None of the 24 loadouts overrides `ClearAllGameplayFlags` or `SetAllTutorialFlagsDone`. **Every `SetLoadout` therefore calls `SaveGame.ClearAllFlags()`, wiping every story flag, then sets only the loadout's flags and marks all tutorials done.**
- Money is set to a random value between `MoneyMin` and `MoneyMax`: 0 when the loadout doesn't set them.
- These loadouts keep `Consumable` true and give three random consumables: `AlienForest_Boss`, `AlienForest_Boss_Baseline`, `Citadel`, `Citadel_Boss`, `CrimsonDesert`, `CrimsonDesert_Boss`, `IceComplex`, `IceComplex_Boss`, `Nightmare`, `Swamp_Boss`, `TimelessTower_Advanced_Phase2`, `_Phase3`, `Underwater`, `Underwater_Boss`.
- Example, `BPDA_PlayerLoadout_Citadel`:
  - Obolites 50–300, proficiency 370;
  - 6 artefacts, 2 parasites, 4 suit nodes and 5 stat upgrades, each through `GiveMetaMod`, which sets discovery flags and updates stats;
  - 1 key and three consumables;
  - 21 flags, including `UnlockedCitadel` and `CitadelFirstplay`.

## 4. MegaDebug: what each page does and how it was meant to open

**How it opens** [files]:
- The menu is the screen `UI/DebugUI/WBP_DebugUIBase`, which holds `WBP_MegaDebug`.
- Intended path: F6 (`DebugExecBindings`: `OnRelease OpenDebugMenu`) → `TouristCheatManager.OpenDebugMenu` → a `TouristHUD` function, which presumably pushed the screen [untested]. Inside the screen, F6 calls `TouristHUD.ToggleDebugHUD`, and holding `CloseMenuHoldKey` exits.
- Both HUD functions are empty in the shipping DLL (section 3), so neither the key nor the console can open it.
- The only remaining route would be creating `WBP_DebugUIBase_C` or `WBP_MegaDebug_C` directly, for example from a UE4SS Lua mod [untested].
- The separate ImGui menu (`HMQDebugMenuRenderComponent`, F7) is a different thing.

**The pages** (function and label names [files]):

| Page | What it does |
|---|---|
| `WBP_MegaDebug` (main, 85 functions) | Hub with tabs and toggles. Labels include "Demigod Mode", "Duo Demigod", "Debug Keys", "Enable/Disable Developer Save", "Auto-Save mode", a "save suspend data" button, "Reset save", "Give Ether", "Give Keys", "Give Obolites", "Drop Collectible", "Dungeon Seed", "Current Challenge Tier", "Teleport host/client to room", "Capture Mode", "Climber Mode", "Clear status Gameplay Effects", voice-chat toggles, and "(shift)1-9 = Spawn Enemies", "+ = Toggle 1-9 Spawn Elites". |
| `WBP_MegaDebugBiomeSetup` ("Biome Player Setup") | Picks a biome and builds a player for it through console commands: `ResetPlayerAbilities`, `ResetProficiency`, `ResetPlayerMaxHealth`, `GivePlayerAbility …`, `SetPlayerMaxHealth …`, `ModifyPlayerHealth …`, `ModifyProficiency …`, `SwitchPlayerWeapon …`, plus meta modifiers. `SetLoadout` calls its `DoSetup` and `ApplyNewSetup` (section 3). |
| `WBP_MegaDebugEntitlements` | Two checkboxes, "Pre-order" and "Digital Deluxe Edition". They run `Tourist.PreOrderOverride 0/1` and `Tourist.DigitalDeluxeEditionOverride 0/1`. **Neither CVar exists in any shipping binary** (checked as ASCII and UTF-16 in every DLL and EXE), so the page does nothing in this build. |
| `WBP_MegaDebugSwitchSuit` ("Player Suit") | Lists the `ESuitType` values and calls `TouristPlayerController.StartSwitchSuit(SuitType)`. That function is BlueprintCallable, not a console command. |
| `WBP_MegaDebugPlayerLoadout` ("Player Loadout") | Loadout list with "Apply" (`SetLoadout <n>`), "Guess Best" (`SetLoadout -1`) and "Apply Last" (`SetLastLoadout`). |
| `WBP_MegaDebugMetaModifiers` | Pick a type ("META MODIFIER TYPE") and an entry (from `GetAllMetaModifiersOfType`), then Add, Remove, Remove All or Random, for host or client. Calls `SpawnMetaModifier` and `SpawnRandomMetaModifier`. |
| `WBP_MegaDebugWeaponSpawner` ("Mega Weapon Spawner") | Choose weapon, alt-fire ("Allow Any Alt-Fire"), traits, stat blocks, tier 1–4, proficiency level and damage bonus; "Create & Equip" or "Spawn on Ground". |
| `WBP_MegaDebugInteractables` | "Spawn Interactable" from a list. |
| `WBP_MegaDebugTutorials` | "Create Tutorial", Show, Hide, End. |
| `WBP_MegaDebugAimAssist` | Aim-assist settings applied through a console command. |
| `WBP_DebugSettingsMenu` | Debug settings, for example capture mode (`tourist__toggle_capture_mode`), `showdebug`, `HMQDrawDebug.PlayerAimInput`, climber mode, sticky ledges, camera aim channel, a VO test. |

## 5. The Theia room

**What `NM_Theia_00` contains** [files]:
- `Returnal/Content/Maps/Nightmare/NM_Theia_00.umap` (pakchunk2_s6) imports no collectible or consumable class. Its gameplay imports are:
  - the boss kit: `BP_TheiaBoss`, `BP_TheiaChair` (a wheelchair: meshes `WheelL`, `WheelR`, `FrontL`, `FrontR`), `BP_TheiaEnemySpawner`, `DA_TheiaEnemyWaveList`, `BPDA_TheiaEnemyWave`, `BP_TheiaVisual`, and `LevelParts/BP_TheiaBoss_EmptyActor` ×4 (`Pos1`–`Pos4`), `_PortalRoot`, `_TeleportLocation`;
  - shared enemy and boss bases (`BP_EnemyBase`, `BP_BossBase`, `BP_BossLootComponent`, `BP_Boss_DeathSequence`), spawner spheres, `BP_AngenRoomDoor` and a light fader.
- The room borrows lighting data from the Abyssal Scar boss arena: `TGGIData/UR_CosmicPrison_00_TGGI`, `_surfels` and `HSM_BP_PolyCollision_2_01`. It also uses `Global/AF_PostProcess_dev` and `Global/AF_WorldAtmosphere`.
- The Theia Blueprints heal no one. The only health change is `BTT_TheiaBoss_KillAllEnemies`, which sets each enemy's health to −max.

**The "potion"** is `BP_ColCon_MeleeKillAdrenLevelUp`. You identified it in game by spawning it (README §6a, [reported]). What its files say [files]:
- **Title:** "Hyper Charge Vessel".
- **Description:** "Melee kills charge Tools & Dash cooldown is lowered. Duration: 15 seconds". Neither text has an entry in the English `Game.locres`, so the game shows these source strings, which is why they look unfinished. "Tools" is an old name for the alt-fire.
- **What it applies:** the item class `Gameplay/Consumables/BP_ConsumableMeleeKillAdrenLevelUp` (parent `BP_ConsumableSpawnMetaModifier`) returns the modifier `ConsumableMeleeKillAdrenLvlUp`.
  - Its HUD name in `MetaMods.csv` is the raw key `ConsumableMeleeKillAdrenLvlUp`; its description is "Melee kills level up Adrenaline".
  - Definition: each melee kill raises the Adrenaline level by 1, for 15 s.
  - Nothing in it heals or prevents death.
- **Adrenaline effects that could explain what you saw** [untested]: at level 5, `AdrenalineLevel5b` spawns `AdrenalineShield` (`bAbsorbAllDamage`, one activation). `AdrenalineLeech` and `AdrenalineLeech2` turn 2% and 15% of damage dealt into health. With every melee kill pushing the level up again, shields and leech could keep coming back.
- **Where it comes from:** the only `Loot.json` entry for it is the Tower of Sisyphus group `SocialGhostLoot`.
  - It is not placed in `NM_Theia_00`, and Theia's logic spawns no items.
  - Other ways it could have appeared [untested]:
    - `GiveRandomConsumable`, which `SetLoadout` / `SetLastLoadout` / key 9 / MegaDebug "Guess Best" run three times when the loadout's `Consumable` is set (section 3);
    - `SpawnCollectible` (key C with debug keys on).
  - The game's C++ never runs `SetLoadout` or `SetLastLoadout` on its own: the only direct caller of the code that fires the `SetLoadout` event is the `SetLastLoadout` console thunk [files].
- **You pressed 9 a few times in that session** [reported, 21 Dec 2026]. Key 9 is `SetLoadout -1` [files]. So the loadout most likely wrote the save, and the potion was most likely one of its three random consumables [untested]. Each press wipes the flags again [files], so the save keeps the last press's loadout, plus whatever maps and pickups set afterwards. Which loadout each press picked depends on the biome guess in the table in section 3. The Citadel flags in the diff point to the Citadel loadout [untested].
- **Debug keys:** key 9 working means the debug key bindings were active then. While they are, plain keys also run cheats, for example D = `DamageTouristPlayer 1`, E = `KillAllEnemies false`, Q = `ToggleGodMode`, C = `SpawnCollectible`, Z/X = `ModifySanity ∓15`, Alt+V = `SetDeveloperSaveGame`. F10 (`ToggleDebugInputKeys`) toggles the mode [files: `DefaultInput.ini`]. Whether every binding was live is untested.
- **How the save diff fits** [untested]: one `SetLoadout` with the Citadel loadout would produce what it shows.
  - It wipes every flag first, which matches the 27 early Act 1 flags removed.
  - It then sets 21 flags, including `UnlockedCitadel`, `CitadelFirstplay`, `MistGatePassed`, `CitadelGateVO` and `HouseKeyFound`, and marks all tutorials done.
  - It gives exactly three consumables: the save shows three collected, `MeleeKillAdrenLevelUp`, `ExplosiveJump` and `RabbitHole`.
  - `LockOnEnabled` and `CombatEnabled` are not in that loadout but are in `BP_CheatManager.DeveloperFlags` (`SetDeveloperSaveGame`, Alt+V).


**Other odd-looking consumable texts.**
- The English `Game.locres` resolves most odd-looking source texts to real names, so they are not placeholders in game. `Radiance.Name` becomes "Kinetic Field", `SmartBomb.Name` "Dismantler", `SummonSpike.Name` "Ground Surge", and the melee-kill healer `DashUpMeleeHeals` is "Kinetic Siphon" ("Melee kills repair Integrity. Dash Cooldown reduced. Duration: 15s.") [files].
- Consumables that do show placeholder text in game [files]:
  - "CLARITY BOMB NAME" (`BP_ColCon_ClarityBomb`), "STAGGER BLAST NAME" (`ClarityStaggerBlast`) and "Ether Bug Name" (`ClaritySpawnParasite`). No loot table drops these.
  - "KeysToMaxHP.Name" (`BP_ColCon_KeysToMoney`: "Each Iridic Key held is converted into 100 Obolites.").
  - "Hyper Charge Vessel" (`MeleeKillAdrenLevelUp`: melee kills raise the Adrenaline level, 15 s).
  - None of their definitions heals over time or prevents death.
- Healing over time in `Artefacts.json` [files]: `ShrineHeal` 0.4 per second for 3.5 s, `CurseHeal` 0.1 per second for 5 s, `Nanorepair` 0.06 per second, `LowHealthRegen` 0.02 per second. Full health is 3 units (`ApplyLoadout` multiplies max-health percentages by 3), and `BP_ConsumableHP_Large` heals 3.

**Theia and FogBoss** [files]:
- The Theia boss is built from the FogBoss kit:
  - `BP_TheiaBoss` preloads FogBoss effects (`FogBoss/Effects/BPEC_FogBoss_DamageTaken`, `_ShootPreparation`, `_ShootPreparation_Big`, `_LaserPreparation`, `_LaserHitEffect`, `FogBoss/Data/BP_FogBossEffectContainer`, `Effects/BPEC/Enemies/BPEC_FluidImpulse_FogBoss`);
  - its anim Blueprint `ABP_TheiaBoss` still logs "FogBoss received an invalid anim request";
  - the behaviour-tree task `BehaviorTree/Tasks/BTT_TheiaBoss_DmageShapeTest` spawns `BP_ExpandingDamageShape` with `DamageShapeType = BP_DST_FogBoss_C`.
- No FogBoss asset refers to Theia.
- `BP_DST_FogBoss_C`'s parent is `00_Shared/Weapons/DamageShapeTypes/BP_DST_Generic_C`.
- The crash on reopening the map ("Could not find SuperStruct BP_DST_Generic_C to create BP_DST_FogBoss_C") means `BP_DST_FogBoss` was being loaded while its parent class was not available. A load-order or garbage-collection problem from re-`open`ing the map after the fight is likely [untested].

## 6. The Nightmare and TimelessTower_Trailer loadouts

Both are in `Returnal/Content/Gameplay/Player/AlwaysCook/Loadouts/` (pakchunk1_s3) and derive from `Gameplay/Player/Data/BPDA_PlayerLoadout` [files]. Fields they don't set keep the parent's defaults (section 3).

**`BPDA_PlayerLoadout_Nightmare`:**
- Weapons: `PlayerWeapons/Pistol/BP_Player_Pistol_WithTraits`.
- Abilities: `GA_Melee` level 1.
- Gameplay flags: `FirstPlay`, `BladeIntro`, `GunIntro`, `PistolIntro`, `MistIntroduced`, `AltfireIntroduced`, `AltFireUnlocked`, `SunOrnamentFound01`, `SunOrnamentFound02`, `SunOrnamentFound03`.
- Nothing else is set. The sun-ornament flags fit the first ending, which `NM_Start` plays (E06h) [untested].
- Inherited from the parent: every story flag is wiped first, all tutorials are marked done, and three random consumables are given. Health and max health go to 100%, Ether to 1–5, Obolites to 0, proficiency to 0.

**`BPDA_PlayerLoadout_TimelessTower_Trailer`:**
- Weapons: the pistol with traits.
- Abilities: `GA_Melee`, `GA_HookShot`, `GA_GravitySuit`, `GA_EnvResistanceSuit`, `GA_EyeOfTruth`, all level 1.
- `Consumable` false, money 400 to 400, `DisableLockedTraits` false, `UnlockConsumableSlots` true.
- Gameplay flags: `FirstPlay`, `BladeIntro`, `GunIntro`, `PistolIntro`, `MistIntroduced`, `AltfireIntroduced`, `HouseKeyFound`, `ParasiteIntro`, `ChaserIntro`, `MistGatePassed`, `FirstTimeSecondPlay`, `CitadelGateVO`, `UR_FirstPlay`, `TeleporterIntroduced`, `SporeWizardIntroduced`, `UnlockedUnderwaterRuins`, `WaterStormerIntroduced`, `WaterTriangleIntroduced`, `WaterShockwaverIntroduced`, `WaterHulkIntroduced`, `A1_AF_040_Silphium`, `CD_BossKilled`, `TT_Trailer_Run`, `TTPersistentStage1`, `TTPersistentStage2`.
- Unlocked item classes: `Collectibles/Weapons/BP_ColWpn_CrystalGun_WithTraits`, `BionicShotgun`, `PinPointer`, `PylonLauncher`, `ShellCaster`, `RocketLauncher`, `DiscLauncher` (all `_WithTraits`).
- Discovered item classes: `BP_ColHP`, `BP_ColKey_Basic`, `BP_ColPro_Base`, `BP_ColHP_MaxHPUpSmall`, plus the same seven weapons.
- Applying it with `SetLoadout` wipes the story flags, then writes all of these flags, unlocks and discoveries into the save (section 3). It gives no consumables.

## Related to the suit goal

- **Entitlement overrides** [files]: the MegaDebug Entitlements page drives `Tourist.PreOrderOverride` and `Tourist.DigitalDeluxeEditionOverride`, which are absent from the shipping binaries. The `Game.ini` route (X01) stays the only offline lever found. `bPreorderEntitlement` also appears (UTF-16) in `Returnal-OnlineSubsystemSteam-Win64-Shipping.dll` and `Returnal-OnlineSubsystemEpic-Win64-Shipping.dll`, so the online subsystems may write that cache [untested].
- **Suit switch:**
  - `TouristPlayerController.StartSwitchSuit(ESuitType)` is what the SwitchSuit page calls; it is not a console command [files].
  - The engine's `ke` command, which calls functions by name, appears to be compiled out: there is no `KISMETEVENT` string in the Engine DLL. A UE4SS Lua mod could call `StartSwitchSuit` instead [untested]. Switching may write `PlayerSuitType` to the save.

## Still open, and what would answer it

| Question | What would answer it |
|---|---|
| Why the potion seemed to heal and prevent death | Using the item in a normal run and watching the Adrenaline level and its shield. The loadout also set health and max health to 100% each time 9 was pressed. |
| Which loadout each press of 9 applied | The full flag diff of README §6a against the loadout flag lists in sections 3 and 6. |
| Whether the missing biome-transition registration is the whole story for the Nightmare hang and the Debug_Minimal no-op | The fresh-launch Debug_Minimal test in section 2. |
| Whether the developers' switch reaches the Nightmare biome | `EnterBiome_Async(BC_Nightmare, Teleport, None)` from a UE4SS Lua mod (section 2). |
| Whether `SpawnPlayerMetaModifier` writes to the save | Probably not the discovery flag (section 1). A test on a copied save, comparing the files in the editor's Your save table, would settle it. |

To read more assets, unpack their folder with the call form at the top, into `unpacked/<pak>/`, and decode them with `uasset.mjs`.
