# A new game on a chosen layout (Returnal PC, 21 Dec 2026)

**Answer: yes.** A brand-new game can be put on a chosen layout in three ways, all confirmed in game by the user on 21 Dec 2026 and checked in what the game itself wrote:

| Test | How | Result |
|---|---|---|
| A | Save edit: a fresh save, suspended in the prologue, set to another shipped first-cycle layout | Works |
| B | Save edit: the same fresh save set to a layout the game never shipped (made by its offline generator), with that layout's seed | Works (PC: the file must be in `Content/LevelGen`) |
| C | No save edit: `HMQ.LevelGenCacheForcedSeed <seed>` in the console at the title, then New Game | Works. The seed picks both the file and the layout (two runs out of two). |
| D1 | Save edit into another biome: a fresh save set to Crimson Wastes (`BiomeConfig`, `LayoutPath`, `LayoutSeed`) | The chosen layout loads, but the start is broken: on top of the start room, no Suspend Cycle, and the cycle is dropped |
| D2 | The biome doors' own call: New Game, forced seed, then `EnterBiome_Async(BC_CrimsonDesert)` | Works: the chosen desert layout, the player in its start room, Suspend Cycle normal |
| F | Launch option `-BootBiome=CrimsonDesert` on the game's own fresh profile, no suspended cycle, no save edit | Works: the cycle started in Crimson Wastes on a random first-visit layout. Only End Cycle was offered, not Suspend |
| F2 | F plus `HMQ.LevelGenCacheForcedSeed` set at startup in `Engine.ini` | Works: Crimson Wastes on exactly the forced layout |
| F3 | F2's recipe for each of the other five biomes, one launch each | Works: all five landed on exactly the forced layout, so six of six biomes |
| G | The remaining boot options (Nightmare, Debug_Minimal, `-TTBoot`, unknown names) on the fresh profile | Mixed: see G; none gives a playable start beyond F's six biomes |
| H | Launch option `-saveddirsuffix=RETest`, no save edit | Works: the game used its own `Saved_RETest/` folder (profile and config) and left the live save byte-identical |
| I | The developer boot menu: the BootMenu mod on an idle boot screen (`-BootBiome=CrimsonCity`), in H's folder | Works: "Developer Boot Menu" and its "Debug Start Menu" show and take mouse clicks. Their buttons weren't tested one by one |
| J | The developer menus' buttons, one per launch (the six core runs of the test sheet), in H's folder | The Swamp button matches `-BootBiome=Swamp`; the Timeless Tower button loads Tower phase 1. Two map buttons load their maps in a single-room mode without a biome, each writing its own starter kit into the profile; Ice Complex crashes the game |
| E2 | Act 2 start at launch, no suspended cycle | The user's naturally progressed late-game profile started in Echoing Ruins. Two **artificial** profiles (fresh save + `ActComplete01`, then + `FirstPlay`) started in Overgrown Ruins. They show only what the game does with those files, not how Act 2 starts in normal play (unconfirmed variables; see E2) |

The save edits (A, B, D1, E2) are what the editor and a PS5 save could use; C and D2 need code in the game (the UE4SS console on PC).

**Every save edit here is a state that normal play doesn't produce.** A result shows what the game does with that exact file, and anything normal play would have written along the way is an unconfirmed variable. A, B and D1 change one choice in the game's own fresh save. E2's runs 1 and 3 add story flags out of their natural order (see the caveat there).

**Careful with forced seeds** (RE-083: read in the game's code, untested, found after these tests):
- When `HMQ.LevelGenCacheForcedSeed` names a seed that isn't in the save's story-state folder, the game runs a fallback. It removes that biome's story flags from the profile, sets the biome's fallback flags (only Overgrown Ruins has any: `FirstPlay`, `ChaserIntro`) and searches again.
- A seed left set when the next biome loads is also such a miss.
- The runs here used seeds from the right folders on test saves, and the live save was backed up and restored.
- For a profile that matters, set `HMQ.LevelGenFlagFallback 0` together with the seed, so a miss only fails the load (also untested), and use a copy in a `-saveddirsuffix` folder (H).

Labels as in [`../cut-content/README.md`](../cut-content/README.md): **[files]** checked in the game's or the save's files, **[untested]** a guess. "New game" means a brand-new save (the user's choice), not a new cycle in a save with story progress.

## Starting point

- **The pinned baseline, `saves/baseline`, is a brand-new save** [files]:
  - `GameplayFlags` holds only `MalignantKeyMigrated`, `AFLongIntroMedia` and `AFLongIntroCinematic`, and `BiomesEntered` is `[NoBiome]`;
  - its first cycle is suspended (`bSuspendAndResumeDataValid = 1`) after the intro, with rooms 0 and 4 explored and the player in room 4;
  - its layout is `AlienForest_C/000000000000/x1x/4030845130-50.biolayout` layout 22 (seed 1790812122): 67 rooms, the boss 27 rooms away, 3,369 m.
- **What a fresh save can get** [files: shipped-layout catalog]:
  - The folder `000000000000` is the story state with none of the twelve Overgrown Ruins flags set (folder rule in [`../cut-content/README.md`](../cut-content/README.md), section 6a++).
  - It has three files (`x0x`, `x1x`, `x2x`) of 50 layouts each, 150 in all, all starting in `AF_Start_03`.
  - The boss is 21 rooms from the start in 20 of them, 24 in 37, 27 in 65 and 29 in 28.
- **The prologue is the same in all the fresh-save layouts compared** (two shipped, three generated) [files]. Rooms 0–14, from `AF_Start_03` through `AF_Introduction_Pistol`, `AF_Brute_01` and `AF_Introduction_AltFire`, have the same indices, names and positions relative to the start room, within the decoder's 1 m rounding. The layouts first differ at room 15, so a spot saved in the prologue stays valid.
- **The game was set up as the other sessions left it:** UE4SS with TheiaFight on and BiomeSwitchMod off, the Theia patch pak installed, and the main session's low graphics settings in `Engine.ini`. Steam was in offline mode throughout. The user's live save was backed up before each install and restored at the end.
- **`LayoutCheck`** was installed for the runs. It now lives in its own repo, `returnal-mods` (`LayoutCheck/`, version 1.0.0, commit ef82064), with the same commands; the only change is that the load line names the version. It is a UE4SS mod with three of BiomeSwitchMod's console commands, unchanged: `biome_cache`, `biome_info` and `biome_enter`. It has no hooks and no keys; BiomeSwitchMod itself stays off while TheiaFight is on, because both would handle a death.

## A. Another shipped layout, by save edit

- **Change** [files]: in the baseline's `SaveProfile.susres.sav`, `BiomeTransitionData.LayoutPath` and `LayoutSeed` together, one choice of layout, built with `make-experiment.ts CF`. The target is `000000000000/x2x/2055692206-50.biolayout` layout 19 (seed 1011824799):
  - 66 rooms, 16 health and 4 max-HP pickups;
  - the boss 21 rooms (2,611 m) away, the shortest walk of the 150;
  - room 15 is `AF_Mainpath_18`, where the baseline has `AF_Mainpath_05`.

  The bytes that changed lie inside those two values. The room data is unchanged, and `SaveProfile.sav` and `SaveProfile.susresvalid.sav` are byte-identical to the baseline.
- **Result, 21:58:** the cycle resumed normally (user).
  - `biome_cache` printed `AlienForest_C/000000000000/x2x/1011824799` (`UE4SS.log`, 19:58:46 UTC; the log runs in UTC under Wine, local time is UTC+2).
  - After Suspend Cycle (21:59) the game kept both fields, with `bSuspendAndResumeDataValid = 1` and no `ResumeFailureCount` [files].
  - The suspend file's per-room data names exactly layout 19's 66 rooms by index and name; the installed file had named layout 22's 67 [files: `roomlist.ts`]. The player was in room 4 (`AF_Tiny_03`), and `ExploredRooms` went from `[0, 4]` to `[4]`.
  - In the profile the game changed only its own `Stats`. The story flags stayed the same three, and the profile has no Overgrown Ruins template decks (`AFLevelGenTemplates0–2`, see [`../rooms/README.md`](../rooms/README.md)), either before or after.

## B. A layout the game never shipped, by save edit

- **The layout** [files]: `000000000000/x1x/2114882231-1.biolayout`, one layout made by the game's own offline generator in E06am ([`../cut-content/README.md`](../cut-content/README.md) section 4). It isn't in the paks. It has the same prologue, 68 rooms, the boss 24 rooms away, and room 15 `AF_Mainpath_16`.
- **Change:** the baseline with `LayoutPath` set to that file and `LayoutSeed` to 2114882231. That is layout 0's seed, which equals the file id. The file was put at `Returnal/Content/LevelGen/Default__BP_AngenLevelGen_AlienForest_C/000000000000/x1x/`.
- **Result, 22:18:** the cycle resumed normally (user).
  - `biome_cache` printed `AlienForest_C/000000000000/x1x/2114882231` (20:18:22 UTC).
  - After Suspend Cycle the game kept both fields, with the cycle still resumable. The per-room data names exactly the generated layout's 68 rooms, and room 15 is `AF_Mainpath_16` [files].
  - The profile changed only in `Stats`.
- **So** the game reads a loose `.biolayout` from `Content/LevelGen` when `LayoutPath` names it. A generated layout plays when the seed is the file's own. This also makes the likeliest cause of CL's endless loading its seed, which wasn't in its file [untested]. The file was removed after the test.

## C. New Game with a forced seed, no save edit

- **Setup:** the save folder emptied (only `steam_autocloud.vdf` left), no loose layout files.
- **Run 1, 22:21–22:24:**
  - At the title, `biome_cache` printed an empty status: no layout loaded yet.
  - The user set `HMQ.LevelGenCacheForcedSeed 1011824799` (x2x layout 19) and started New Game.
  - After the intro, `biome_cache` printed `AlienForest_C/000000000000/x2x/1011824799` (20:23:30 UTC).
  - Suspend Cycle at the crash site gave a new profile with only the three intro flags, and a suspend file with `x2x/2055692206-50` and seed 1011824799. Its room list is exactly layout 19's 66 rooms, and the player is in room 0 [files].
- **Run 2, 22:40:**
  - The user set `HMQ.LevelGenCacheForcedSeed 913796526`, `x0x` layout 27 (70 rooms, the boss 21 rooms and 2,670 m away), and started New Game.
  - `biome_cache` printed `AlienForest_C/000000000000/x0x/913796526` (20:41:53 UTC).
  - This run went on to D2, so no suspend file was taken for this part.
- **So** the setting forces the layout and makes the game choose the file that holds the seed. Each run would land on its exact layout by chance once in 150. That fits `ULevelGenCache::ChooseLockSeedFilename`.
- Typed in the console at the title, it applies to the first layout load of the New Game.

## D. A new game in another biome

**What the biome doors do** [files: `Gameplay/Blueprints/` in pakchunk1_s2, read through the asset session's dumps]:
- **The working doors:** `BP_BiomeEnterTrigger`, once the player can trigger it, calls one function: `BiomeTransitionManager.EnterBiome_Async(NextBiomeConfig, BiomeTransitionType, TransitionId)`. Each placed door sets those values.
  - The door itself writes no flags.
  - The native transition does the rest: it picks the layout and moves the player to the start room ([`../cut-content/fmodel-findings.md`](../cut-content/fmodel-findings.md) §2c).
- **The older trigger:** `BP_BiomeTrigger` calls `BPC_BiomeTransition.ExecuteTransition`, which prints "BPC_BiomeTransition.ExecuteTransition is deprecated!".
  - Its `SetPersistentFlags` sets `UnlockedCitadel`, `UnlockedCrimsonDesert`, `UnlockedUnderwaterRuins` or `UnlockedIceComplex` for the target. There is no case for Echoing Ruins or Overgrown Ruins.
  - The trigger carries `BPC_SelfDestructIfBiomeTransitionSystemV2`, and the game runs transition system 2 (`biome_info`). So it is gone in this build.
- **The act switch** is not in the doors. It is the failed-escape interactable after Nemesis and the restart-biome code; see section E.

**Target for both runs** [files]: `CrimsonDesert_TE_C/000/xx0/1389721195-100.biolayout` layout 81 (seed 2513707001, signed -1781260295). These are the CB experiment's values.
- Folder `000` is the desert's story state without `DesertIntro`, `TankIntro` or `CDCave`, true of a fresh save. It has two files, 200 layouts.
- Layout 81: 35 rooms, the start room `CD_Start_02` at index 21, and the boss 19 rooms (linked) and 2,219 m away.

**D1, save edit, 22:31–22:38.** The base is run 1's new save, with the player in room 0. Three fields change: `BiomeConfig` to `BC_CrimsonDesert`, plus `LayoutPath` and `LayoutSeed`.
- `biome_cache` printed `CrimsonDesert_TE_C/000/xx0/2513707001` (20:36:33 UTC): the chosen layout.
- **User:** "on top of the desert start", the lighting looked broken, and Suspend Cycle was not possible.
- **What the game wrote** [files]:
  - The validity file lost `bSuspendAndResumeDataValid`, so the cycle would not resume again.
  - The profile gained `ParasiteIntro`, `AF_Complete`, `AstronautFigurineUnlocked`, `FirstTimeSecondPlay`, `MistIntroduced`, `A1_CD_000_ArrivalDesertB` and `A1_CD_001_ArrivalVista`.
  - The Rabbit's Paw artefact and the BreakShot and BeamGun alt-fires were unlocked, and the `CD_Master` activity started. `BiomesEntered` did not change.
- The cycle's own `PersistenceBiomeData[0].Biome` still said AlienForest, as installed. That may be why the start broke [untested].

**D2, the door's call, 22:40–22:43,** in the same New Game as run 2:
- **Steps:** the user set `HMQ.LevelGenCacheForcedSeed 2513707001` and ran `biome_enter BC_CrimsonDesert`. That is `EnterBiome_Async(BC_CrimsonDesert, Teleport, None)`, the call a door makes, with the type the developers' MegaDebug menu uses.
- **The game's reports:** `EnterBiome_Async` returned Success (20:42:23 UTC). `biome_cache` printed `CrimsonDesert_TE_C/000/xx0/2513707001` (20:42:45). `biome_info` showed boot mode FastBoot, transition system 2, and the current biome CrimsonDesert in state 2.
- **After Suspend Cycle (22:43)** the suspend file holds [files]:
  - `BC_CrimsonDesert`, `…/000/xx0/1389721195-100` and seed -1781260295, with `bSuspendAndResumeDataValid = 1`;
  - `PersistenceBiomeData[0].Biome` CrimsonDesert, bin 1, and `StartRoomTransform` (-80000, 0, 100000);
  - the player in room 21 (`CD_Start_02`, the start room), with the safe location 0.04 m above the start transform's height;
  - per-room data naming exactly layout 81's 35 rooms.
- **The profile** gained `BiomesEntered` AlienForest and `BiomesCompleted` AlienForest. It also got the same flags and unlocks as D1, except `A1_CD_001_ArrivalVista`.

**Lighting:** the user could not judge it in either run, because of the low graphics settings now in `Engine.ini`. So D1's "broken lighting" may be partly those settings.

**So:** starting a new game in another biome works properly through the door's call, and the forced seed picks the layout there too. By save edit it loads the chosen layout, but in a broken start that the game drops. Both ways, entering the desert made the game write the progress of someone who walked in from Overgrown Ruins.

## E. Where the game decides the Act 2 start

The user's lead: a switch inside biome 3 after killing Nemesis, which plays like the Helios switcher between biomes 1 and 4. All of the following was read from the unpacked assets and the Returnal DLL [files].

**Status, 22 Dec 2026: the restart-biome reading below is unconfirmed.** E2's runs 1 and 3 seem to contradict it, but they used artificial profiles, so they settle nothing either way. The code question has moved to the reverse-engineering session, and this session no longer reads the game's code. The asset findings (the switch, the cinematic, the Helios switcher) are as read; none has been tested in game.

**The switch after Nemesis:**
- `Maps/Citadel/Boss/CI_PreBoss_00.umap`, the pre-boss room, places `BP_Interactable_FailedEscape`, an instance of `/Game/Gameplay/BP_Interactable`.
  - Its `Triggerable` is the placed cinematic `BP_Cinematic_FailedEscape_4`, and its trigger box is 250 × 100 × 200.
  - It is the only Citadel map that names the failed escape: all 280 Citadel maps were searched, in pakchunk2_s5 and pakchunk2_s4.
- The room's level script runs the boss: the pre-boss cinematic unless the cycle flag `JudgeKilled` is set, the battle manager, then `BP_Cinematic_CIPostBoss` and the voice line `A1_CI_A040_JudgeBossDead`.

**What the cinematic does** (`/Game/Cinematics/BP_Cinematic_FailedEscape`; its `PersistentFlag` is `ActComplete01`):
1. At its start, it sets the game-instance flag `ActStart02`.
2. It plays the failed-escape movie (`DA_MediaFailedEscape`) and ASTRA's notices "DISTRESS SIGNAL AKNOWLEDGED." and "EVAC CONFIRMED. STAY IN PLACE.".
3. It sets the persistent story flag **`SwampMode`**, and writes the `Act1Complete` achievement if `ActComplete01` is set.
4. It sets `RestartGameContinueCycle` and calls **`TouristGameInstance.RestartGame(true, 2, BC_Swamp)`** ("Restarting game after Failed Escape").

Act 2 → 3 follows the same pattern in `BP_Cinematic_XaosEscape` (`PersistentFlag` `ActComplete02`): it sets `SwampMode`, `ActStart03` and `EndGameTransitionScreen`, then calls `RestartGame(true, 2, BC_Swamp)`.

**How later cycles pick their start biome (a reading, unconfirmed):** `UBiomeManager::GetRestartBiome()` in the Returnal DLL is the only code that reads the name `SwampMode`.
- If the biome manager holds a restart biome set during the session (`SetRestartBiome`), it returns that one. `ATouristGameMode::GetRestartBiome` clears it after use, except for the Tower.
- Otherwise, as read, it decides from three persistent flags:

  | `ActComplete01` | `ActComplete02` | Start biome |
  |---|---|---|
  | not set | (any) | Overgrown Ruins |
  | set | not set | **Echoing Ruins (Act 2)** |
  | set | set | Echoing Ruins if `SwampMode` is set, otherwise Overgrown Ruins |
- The save has no restart-biome field (`schema.json`), so after a relaunch these flags decide.

**The Helios switcher:**
- `/Game/Gameplay/Story/Ship/BP_ShipTimeTravel` is placed in both ship interiors (`AF_ShipInterior_01_BootLayer`, `SW_ShipInterior_01_BootLayer`).
- It is a first-person ship interactable (`BP_FP-Interactable_Ship`, from `BP_InteractOneOff`).
- It toggles `SwampMode`, sets `RestartGameContinueCycle`, and calls `RestartGame(true, 0, None)`.
- By the table above (unconfirmed), the toggle only changes the start biome once both act flags are set. The code calls Overgrown Ruins and Echoing Ruins "time-travel counterparts" (`UBiomeManager::GetTimetravelCounterpartBiome`, `m_timetravelCounterpartBiomes`; the pairs were not decoded).

## E2. Act 2 start by save edit: in-game runs (22 Dec 2026)

Each run used a profile with no suspend files, so the game started a new cycle at launch. The profiles were built with [`flag-experiment.ts`](flag-experiment.ts), which adds flags to `GameplayFlags`, checks that the file parses back byte for byte, and writes only `SaveProfile.sav`. Each was installed with the game closed and Steam offline, and the user's live save was restored after each run. "Suspend Cycle" here is the menu's Suspend (suspend and resume); the menu also has End Cycle, and both quit the game (user).

**Caveat: runs 1 and 3 used artificial states with unconfirmed variables.**
- In normal play the first cycle runs in a special prologue biome until the first death. Reaching and killing Nemesis writes a great deal along with the failed-escape cinematic (user, 22 Dec 2026). Speedrunners skip things but still progress through that flow.
- A fresh profile with one or two act flags added has none of that. So these runs only show what the game does with these exact files, not how it reaches Act 2.
- Only run 2 used a profile the game itself produced.
- These runs were first presented to the user as tests of the game's Act 2 logic, without this caveat. It was added after the user pointed it out.

| Run | Profile | Start (`biome_info`, `biome_cache`, the suspend file) |
|---|---|---|
| 1 | baseline + `ActComplete01` | **Overgrown Ruins**: AlienForest, `AlienForest_C/000000000000/x0x/4162166773`, `BC_AlienForest` |
| 2 | the user's own late-game profile (`ActComplete01`, `ActComplete02`, `ActComplete03`, `SwampMode`, every biome completed), with its suspended cycle moved aside | **Echoing Ruins**: Swamp, `Swamp_C/1/500/1951848233`, `BC_Swamp` |
| 3 | baseline + `ActComplete01` + `FirstPlay` | **Overgrown Ruins**: AlienForest, `AlienForest_C/100100000000/x2x/4225378899`, `BC_AlienForest` |

- **Run 1** (12:40–12:43). The user first reported Echoing Ruins, then corrected it: it was Overgrown Ruins (misread).
  - The suspend file lists the 70 rooms of `x0x/1868047099-50` (seed -132800523), starting in `AF_Start_03` [files].
  - In the profile the game kept `ActComplete01` and added only `Stats` and the deck `AFLevelGenTemplates1` `["Tower","Hex"]`.
- **Run 2** (16:21–16:25). The suspend file holds `BC_Swamp` and `Swamp_C/1/500/252751691-800`, and the cycle's own biome is Swamp. The profile's flags did not change [files].
  - So a launch with no suspended cycle does start a later-act save in Echoing Ruins.
- **Run 3** (16:29–16:33). The game played the first-death wake-up at the ship instead of the prologue.
  - It added `ChaserIntro`, `A1_AF_095_FirstDeath`, `ShipStart`, `ShipIntroDateTime`, the tutorials `MultiplayerTutorial` and `ship_tutorial`, the `PistolMaster` activity, and the deck `AFLevelGenTemplates1` `["Hex","Flat"]` [files].
- **Withdrawn, not run:** the run 3 profile plus `SwampMode` (`.claude/tmp/2026-12-21-layout-newgame/a2c-install/`) is the same kind of artificial state.

**So far:** a naturally progressed late-game profile with no suspended cycle starts the next launch in Echoing Ruins (run 2). Runs 1 and 3 don't show how Act 2 starts in normal play. An Act 2 start for the editor would have to come from a profile that natural play wrote around the Nemesis kill, or from a full list of what the kill and the cinematic write, not from single flags.

## F. Boot straight into a biome with a launch option (22 Dec 2026)

The reverse-engineering session proposed this (record RE-012 in [`../reverse-engineering/README.md`](../reverse-engineering/README.md)), and the user ran it.
- **State:** the pinned baseline's `SaveProfile.sav` alone, with no suspend files. That is the game's own fresh profile without its suspended cycle; there was no save edit.
- **The one change:** the user added ` -BootBiome=CrimsonDesert` to the Steam launch options, after `-fullscreen`.
- **Setup:** the user's live save was backed up first and restored after the run. Steam was offline.

**Result, 18:29–18:32** [files unless marked]:
- **The argument reached the game:** `notproton-run.log` has `launch_args=…/Launcher.exe -fullscreen -BootBiome=CrimsonDesert`.
- **The game's report:** `biome_info` gave current biome 4 (CrimsonDesert), state 2, and target CrimsonDesert. `biome_cache` gave `CrimsonDesert_TE_C/000/xx1/1361538744`, layout 74 of the first-visit file `431388891-100` (35 rooms, the boss 19 rooms and 2,818 m away). The layout was not forced, so the game picked it.
- **What the game wrote into the profile:** the same desert-entry state as D1 and D2.
  - Flags: `A1_CD_000_ArrivalDesertB`, `ParasiteIntro`, `AF_Complete`, `AstronautFigurineUnlocked`, `FirstTimeSecondPlay`, `MistIntroduced`.
  - Unlocks: the Rabbit's Paw, BreakShot and BeamGun.
  - Also the `CD_Master` activity and the deck `CDLevelGenTemplates2` `["Ascend 1"]`.
- **User:** Suspend Cycle was not offered, only End Cycle. Accordingly the game wrote a suspend file with no data and no validity file.
- **Not reported:** whether the boot screens were skipped, the landing spot and the lighting.

**F2, the same with a forced seed, 18:45–18:47.** The same state and launch option as F. The one change: two lines appended to the user `Engine.ini`, after the main session's `[SystemSettings]` block, which was untouched. The file was backed up first.

```ini
[ConsoleVariables]
HMQ.LevelGenCacheForcedSeed=2513707001
```

The seed is Crimson Wastes first-visit layout 81 (file `xx0`); F's unforced boot had given `xx1` layout 74.
- **The argument reached the game:** `notproton-run.log` has `-BootBiome=CrimsonDesert` for this launch [files].
- **The game's report:** `biome_info` gave CrimsonDesert, state 2. `biome_cache` gave **`CrimsonDesert_TE_C/000/xx0/2513707001`**, exactly the forced layout [files].
- **The profile:** the same desert-entry flags as F [files].
- **Cleanup:** the game rewrote `Engine.ini` on exit and kept the two lines. Afterwards the file was put back to its pre-test content, once a comparison showed that only those lines differed.

**So:** on PC, with no save edit and no mod, a launch option plus one startup setting starts a new game in a chosen biome on a chosen layout. That fits reproducible races. Not tested here:
- whether a seed set in `Engine.ini` also forces later loads in the session, such as the next biome or a restart;
- how it behaves when it doesn't fit the folder the game picks.

The cycle can't be suspended, so a run started this way has to be played in one go. Remove the setting before normal play.

**F3, the same for every biome, 19:17–19:37.** Five launches, each from the pristine fresh profile with `-BootBiome=<biome>` and the `Engine.ini` seed line. Each seed is from that biome's first-visit folder in the catalog. `series.sh` reset the profile and the seed line before each run. The user left each run with the console `quit`, because the cycle can't be suspended in these starts.

| Run | `-BootBiome=` | Forced seed | `biome_cache` (game's report) | Result |
|---|---|---|---|---|
| F2 | `CrimsonDesert` | `2513707001`: Crimson Wastes `000/xx0` layout 81 | `CrimsonDesert_TE_C/000/xx0/2513707001` | **Hit** |
| 1 | `Swamp` | `1848330459`: Echoing Ruins `0/x01` layout 36 | `Swamp_C/0/x01/1848330459` | **Hit** |
| 2 | `Citadel` | `1139245447`: Derelict Citadel `0` layout 3 | `Citadel_C/0/1139245447` | **Hit** |
| 3 | `IceComplex` | `1499394565`: Fractured Wastes `0/00` layout 0 | `IceComplex_C/0/00/1499394565` | **Hit** |
| 4 | `UnderwaterRuins` | `118583376`: Abyssal Scar `00/x` layout 107 | `UnderwaterRuins_C/00/x/118583376` | **Hit** |
| 5 | `AlienForest` | `1011824799`: Overgrown Ruins `000000000000/x2x` layout 19 | `AlienForest_C/000000000000/x2x/1011824799` | **Hit** |

For each run, `notproton-run.log` shows the launch option, and `biome_info` named the same biome [files].

**What each boot wrote into the fresh profile** (flags added; the boot's own writes, not hand edits) [files]:
- **Crimson Wastes:** `A1_CD_000_ArrivalDesertB`, `ParasiteIntro`, `AF_Complete`, `AstronautFigurineUnlocked`, `FirstTimeSecondPlay`, `MistIntroduced`, plus the Rabbit's Paw, BreakShot and BeamGun.
- **Echoing Ruins:** `ActComplete01`, `SwampMode`, `HouseKeyFound`, `HouseComplete01`–`03`, `A2_SW_000_WakeUp`. It was also the only boot that wrote a full suspend file and a validity file. These flags are the game's own Act 2 start state for this boot. Whether a natural playthrough has the same is not checked (E2).
- **Derelict Citadel:** `CD_Complete`.
- **Fractured Wastes:** `SwampMode`.
- **Abyssal Scar:** `SwampMode`, `A1_UR_101_URVista`.
- **Overgrown Ruins:** no flags.

**So:** a launch option and one startup setting start a new game in any of the six biomes on a chosen first-visit layout, with no save edit and no mod. Not tested: seeds from later story folders, the Tower, and whether the setting also forces the layout after the next biome transition or a restart.

## G. The remaining boot options (22 Dec 2026, 20:05–20:36)

The reverse-engineering session proposed these (record RE-014 in [`../reverse-engineering/README.md`](../reverse-engineering/README.md)). The user chose the order and three options.
- **State:** each run used the fresh baseline profile alone and one launch option, with no save edit, Steam offline, and LayoutCheck for the readouts. `rounds.sh` reset the profile before each run and checked first that the slot held only the previous run's files.
- **Leaving:** the user left each run with the console `quit`, or closed the game.
- **Every run:** wrote an empty suspend file and no validity file.
- **Not reported unless stated:** whether the boot screens showed and whether Suspend was offered.

| Run | Launch option | `biome_info` | `biome_cache` | Profile gained [files] | Notes |
|---|---|---|---|---|---|
| 1 | `-BootBiome=TimelessTower` | – | – | – | **Unclear.** The user ran it on their own, before the rounds and without LayoutCheck, with the rooms session's R10 test save in the slot (not the fresh profile). `notproton-run.log` shows the option; that slot afterwards held `TTHospitalOpen`, `TTFirstRestartCinematic` and the deck `TTLevelGenTemplates1` `["Arena"]`, which can't be attributed to the boot alone |
| 2 | `-BootBiome=Nightmare`, Theia pak moved out for this run | 10 (Nightmare), state 2 | `Nightmare_C/2273789153`, the shipped one-room layout | no flags (`BecomeTheAstronautCinematic` not set); `NM_Start` recorded as explored | The user quit before the cinematic. The pak was put back afterwards, hash-checked |
| 3a | `-BootBiome=Debug_Minimal` | – | – | none | **Crash at boot**: `EXCEPTION_ACCESS_VIOLATION reading address 0x00000028`, not the predicted "Offline LevelGen" fatal error. Report and minidump kept |
| 3b | 3a plus `HMQ.LevelGenCacheEnabled=0` in `Engine.ini` | 12 (Debug_Minimal), state 2 | `Loading Generator` | none | Endless loading screen; the console worked; no crash. The line was removed right after |
| 4 | `-TTBoot=1` | 14 (TimelessTower_Open), state 2 | `TimelessTower_Phase2_C/00/x1x/1006554195` | `TTSkipToP2`, `TT_300_PhaseThreeA`; deck `TTLevelGenTemplates1` | User: no weapon, and the tower couldn't be entered |
| 5 | `-TTBoot=2` | 14 (TimelessTower_Open), state 2 | `TimelessTower_Phase3_C/00/001/1862378516` | `TTSkipToP3`, `TT_290_PhaseTwoA`; decks `TTLevelGenTemplates0`–`2` | – |
| 6a | `-BootBiome=Nope` | 1 (AlienForest), state 2 | `AlienForest_C/000000000000/x2x/1359283699` (not forced) | no flags; decks `AFLevelGenTemplates1`, `TTLevelGenTemplates1` | An ordinary fresh-save start |
| 6b | `-BootBiome=CrimsonCity` | 0 (NoBiome), state 0 | (empty) | none | Nothing loaded |

**So:**
- `-TTBoot=1` and `-TTBoot=2` load Tower phase 2 and phase 3 layouts and write their skip flags, but from a fresh profile the Tower can't be entered.
- Nightmare boots into its one-room layout.
- Debug_Minimal crashes with the layout cache on, and with it off the live generator never finishes.
- An unknown name gives a normal start; a biome with no config loads nothing.

After the rounds, `Engine.ini` and the Theia pak are as before and LayoutCheck is removed. The save slot is left for the user to choose: `boot-rounds/live` is the rooms session's R10 leftover, and the user's own save is the 18:22 state in `saves/live-2026-12-22-1822/`.

## H. A separate save folder from a launch option (22 Dec 2026, 23:14)

The reverse-engineering session proposed this (RE-019 in [`../reverse-engineering/README.md`](../reverse-engineering/README.md)): the engine reads `-saveddirsuffix=<name>` from the command line and uses `Saved_<name>/` instead of `Saved/`.
- **State:** the user's own save in the slot (the 18:22 state, also in `saves/live-2026-12-22-1822/`), Steam offline, launch options `-fullscreen -saveddirsuffix=RETest` (`notproton-run.log`). This session wrote nothing. The user went no further than the first screen, then quit.
- **What the game wrote [files]:** a new folder `…/AppData/Local/Returnal/Steam/Saved_RETest/` with its own `Config/WindowsNoEditor/` (a full set of default ini files), `SaveGames/` (a new `SaveProfile.sav` and an empty `SaveProfile.susres.sav`), an empty `Logs/`, `ImGui/` and a shader cache.
- **The live save [files]:** the three `SaveProfile` files and `steam_autocloud.vdf` in `Saved/SaveGames/` had the same SHA-256 before and after. Steam rewrote `steam_autocloud.vdf` at launch with the same content. Nothing else under `Saved/` changed, checked again after I.
- **The user:** with this folder the game opened the first-run settings wizard, as for a save never started.
- **So:** works. With `-saveddirsuffix=<name>` the game keeps a separate profile and config in `Saved_<name>/` and leaves the live save alone, so a test can run there instead of swapping saves in and out of the shared slot. The folder starts with default settings: the performance settings in the live `Engine.ini` don't apply there unless copied in.

## I. The developer boot menu (22 Dec 2026, 23:16–23:27)

The reverse-engineering session wrote a mod for this (RE-059; [`../reverse-engineering/mods/BootMenu/`](../reverse-engineering/mods/BootMenu/) 0.1.0). The boot screen holds a developer menu that the retail build never shows. The mod calls the screen's own event `DevShowMenu`, with no hooks and no writes of its own.
- **State:** BootMenu 0.1.0 and LayoutCheck in `ue4ss/Mods/`, Steam offline, and H's folder (`-saveddirsuffix=RETest`), so the live save stayed out of it. No save edit.
- **First launch:** the launch line had only `-saveddirsuffix=RETest`, without `-BootBiome`. The settings wizard covered the screen. `bootmenu_info` found the boot screen (`Launching = false`, boot menu state 0, `None`) and `bootmenu` logged `DevShowMenu called`, but the user couldn't see whether anything appeared.
- **Second launch:** `-fullscreen -BootBiome=CrimsonCity -saveddirsuffix=RETest`. The boot screen stayed idle (`Launching = false`), as in G run 6b. `bootmenu` showed a panel titled "Developer Boot Menu" ([screenshot](bootmenu/developer-boot-menu.webp)):
  - START GAME;
  - Alien Forest, Crimson Desert, Citadel, Swamp, Ice Complex, Underwater Ruins, and Timeless Tower with Phase 2 and Phase 3;
  - a "Disable OLG" checkbox;
  - Debug Start Menu, Debug Biome, Nightmare, Benchmark and Resume.
- **Debug Start Menu** ([screenshot](bootmenu/debug-start-menu.webp)):
  - columns: Act 1 (Alien Forest, Crimson Desert, Citadel), Act 2 (Swamp, Ice Complex, Underwater), a third (Fog Boss, Citadel Boss, Reaper Boss, Guardian Prototype, Theia Prototype, Musician Boss) and a fourth (House 1 to 6); the performance overlay hides the last headers;
  - buttons: Reset Save Game, Start from Clipboard, VFX Test Level, VFX Showcase 2, Crimson Desert Combat, Citadel Time Travel, Alienforest Combat Testing, Collectibles Testing, Social Sandbox, Join Game (with an address field holding `127.0.0.1`), Multiplayer test, Settings, Player Abilities Test, Weapon Showcase, April Demo, Play Single Room (with two drop-downs), Mural Test, CD Demo and Credits.
- **Input:** the mouse works; the user clicked through both menus. Keyboard and gamepad weren't tried.
- **Resume:** shown, although the reverse-engineering session expected it hidden without suspend data. At that point the folder held H's empty suspend file and no validity file.
- **The clicks:** the user pressed several buttons and the game ended up "fully messed up" (their words). Which buttons, and what each did, isn't recorded. At 21:26:44 UTC `bootmenu` found a new boot screen object (the first one was gone) and showed the menu again.
- **What the game wrote by the end [files]:** `SaveProfile.sav` with only `MalignantKeyMigrated` among the flags, the settings wizard marked done and `Stats.PlayTimeSeconds` 1 (2,992 bytes, against 8,901 after H); an empty suspend file; a validity file with only `SusResSaveVersion`. The live save and everything else under `Saved/` are unchanged.
- **So:** works. The mod shows the game's own developer boot menu on an idle boot screen, and the mouse can use it. Its buttons weren't tested one by one.
- **Read in code since the test (RE-070 and RE-059, not tested in game):**
  - The Debug Start Menu is `WBP_MainMenu`.
  - **Reset Save Game resets and stores the save at once, without asking.** It would wipe whatever profile the game is using, so open these menus only with `-saveddirsuffix`. The 2,992-byte profile fits it, but which button the user pressed isn't recorded.
  - The House buttons set and clear `HouseComplete01`–`06`, and CD Demo sets `CDDemo`. Most of the menu's maps don't ship.
  - Disable OLG, when ticked, sends `HMQ.LevelGenCacheEnabled 0` (the setting G run 3b used) before each start button.
  - The code hides Resume unless `bSuspendAndResumeDataValid` is set, so the Resume seen here is unexplained.

Afterwards both mods were removed from `ue4ss/Mods/`, after checking they were identical to their sources. `Saved_RETest/` is kept as a test folder.

## J. The developer menus, button by button (23 Dec 2026, 00:40–01:10)

The reverse-engineering session read every button in code (RE-075, [`../reverse-engineering/developer-menus.md`](../reverse-engineering/developer-menus.md)). The runs follow [`bootmenu/test-sheet.md`](bootmenu/test-sheet.md); the user ran its six core runs and chose to stop there.
- **State:**
  - every run used H's folder `Saved_RETest`, starting from the same base profile: reset, settings wizard done, only `MalignantKeyMigrated`;
  - the user's `Engine.ini` and `GameUserSettings.ini` were copied into that folder;
  - launch options `-fullscreen -BootBiome=CrimsonCity -saveddirsuffix=RETest`, Steam offline;
  - mods BootMenu 0.1.0 and LayoutCheck. Runs 1–5 used the copy that used to be in this folder; run 6 used 1.0.0 from `returnal-mods`.
  - `devmenu.sh` put the base profile back before each run and checked the live save each time; the live save never changed.
- **Every run is a developer path, not normal play.**

| Run | Menu → button | Calls (RE-075) | Readouts [files] | Profile gained [files] | Notes |
|---|---|---|---|---|---|
| 1 | Boot menu → Swamp | `DebugBootBiome(2)`, the same as `-BootBiome=Swamp` | biome 2 (Swamp), state 2, boot mode 2 `FastBoot`; `Swamp_C/0/x11/3668802828` | `SwampMode`, `HouseKeyFound`, `HouseComplete01`–`03`, `ActComplete01`, `A2_SW_000_WakeUp`. A valid suspended cycle, written on arrival: `BC_Swamp`, `x11/2937889094-50`, seed 3668802828 | The same seven flags as F3's `-BootBiome=Swamp`. RE-075 reads that the button doesn't write `A2_SW_000_WakeUp`, so something after the start does. The user left with `quit`, after the suspended cycle was written |
| 2 | Boot menu → Timeless Tower | `DebugTTBiome(BC_TimelessTower_p1)` | biome 13 (TimelessTower), state 2, `FastBoot`; `TimelessTower_Phase1_C/00/x0x/645814981` | No flags; the deck `TTLevelGenTemplates1` `["Pylons","Arena"]`; no suspended cycle | Tower phase 1, which no earlier test reached (RE-014) |
| 3 | Debug Start Menu → Reaper Boss | `OpenLevel` on `CD_BossRoom_03`, as a listen server | biome 0 (NoBiome), state 0, boot mode 0 `SingleRoomPIE`; no layout | 16 flags (`FirstPlay`, `BladeIntro`, `GunIntro`, `PistolIntro`, `MistIntroduced`, `AltFireIntroduced`, `HouseKeyFound`, `ParasiteIntro`, `ChaserIntro`, `MistGatePassed`, `FirstTimeSecondPlay`, `CitadelGateVO`, `LockOnEnabled`, `CombatEnabled`, `StartWithWeaponProficiency`, `AltFireUnlocked`); abilities; alt-fire Grenade and `BP_Player_GooGun_WithTraits_C` traits; Clarity 2 | RE-075 reads no flag writes in the button, so the map or the single-room mode writes them (not read) |
| 4 | Debug Start Menu → Theia Prototype | `OpenLevel` on `NM_Theia_00`, as a listen server | as run 3 | Run 3's 16 flags plus 29 more, 45 in all: `UnlockedCitadel`, `CitadelFirstplay`, seven enemy introductions, 17 artefact and parasite discoveries, 3 consumables. Also alt-fire Lightning and `BP_Player_CrystalGun_WithTraits_C` traits, Clarity 3, and `AchievementsCompletion` `GainClarity` 1 | Steam's own stats file for the game didn't change (last written 20 Dec) |
| 5 | Debug Start Menu → Ice Complex | `OpenLevel` on `Shelter_IceComplex_AngenContent`, as a listen server | none: **the game crashed** about two seconds into the load | No flags | `EXCEPTION_ACCESS_VIOLATION reading address 0x000000f0`, stack offsets `0x369699`, `0x368bc8`, `0x33cd6a`, `0x35d216` in the game DLL (Core `0x20f67`). Report and minidump kept |
| 6 | Debug Start Menu → Settings, then House 1 | Settings shows `WBP_DebugSettingsMenu`; House 1 runs `SetupHouseFlags(1)` and opens `AF_House_01` with `HouseIndex=1` | as run 3 | `A1_AF_135_HouseA`; the base had no `HouseComplete` flags to clear | The Settings panel ([screenshot](bootmenu/debug-settings.webp)) holds:<br>- rumble, three volumes, voice language, OK, Apply, Cancel, Trigger Test VO;<br>- Aim Assist (Medium) with its own Apply;<br>- under Testing: Capture Mode, Hide God Mode, Optimized Player Mesh Collisions (on), Camera Probe uses Aim Channel, Sticky Ledges;<br>- Focus Aim override; Use Aim Profile Override (on), Show Debug Aim Input; Climber Mode;<br>- a Levelgen box, "level generator random seed (must be non-zero)", which RE-075 reads as most likely doing nothing |

- **The user's observations:** after run 3 the user answered "yes/no". Two pairs of questions were open at that point: run 2's "a weapon? into the tower?" and run 3's "a weapon? a boss or enemies?". Which pair it answers isn't recorded, so it isn't used here. Beyond that the user reported "done" for each run, and "something broke" for run 5.
- **So:**
  - The boot menu's biome buttons do what the launch options do, as read in code; run 1 checked this against F3.
  - The Timeless Tower button loads Tower phase 1.
  - The Debug Start Menu's map buttons open their maps in a single-room mode (boot mode 0), without entering a biome.
  - Two of the three maps tried loaded, and each wrote a different starter kit into the profile: flags, abilities and a weapon's traits. Ice Complex crashes the game on load.
  - The remaining buttons and the debug settings are read in code in [`developer-menus.md`](../reverse-engineering/developer-menus.md). It lists the few checks the code can't settle, which run only when the user says so.
- **Read in code since the runs (RE-075):** the flags of runs 3 and 4 come from the boss, not from the button.
  - In boot mode 0 every boss applies its own player loadout through the cheat manager. That clears **every gameplay flag** of the profile, then sets the loadout's flags and the eight tutorial flags, gives a random weapon from its list, items and a random Clarity of 1 to 5.
  - The counts fit. Reaper's loadout gives 12 flags plus 4 tutorial flags = 16. Theia's gives 21 + 4, plus 17 discoveries and 3 collected flags for the items it hands out = 45.
  - [files] `MalignantKeyMigrated`, first in the base profile's list, is last after both runs. That is what a cleared and rebuilt list would show.
  - The runs had UE4SS's CheatManagerEnabler on: its log line appears as each map loads. Without a cheat manager the loadout is most likely skipped (hypothesis).
  - **On a real profile these two buttons would wipe the story flags.**
  - Run 5's crash, read from the report's stack: the old persistent map has a layout generator, which reads the current biome's data from the biome manager. With no biome entered that pointer is null, and the read lands on address `0xf0`, the address in the report. Debug_Minimal fails the same way (G run 3a). The boss and house maps have no generator, which is why they loaded.

Afterwards both mods were removed. `Saved_RETest` keeps run 6's profile and the user's copied settings. Its own default settings are kept in `.claude/tmp/2026-12-21-layout-newgame/devmenu/config-before/`.

## Not tested

- PS5.
- Playing any of these cycles past the start area.
- `HMQ.LevelGenCacheForcedSeed` with a seed from another story state's folder.
- D1 with `PersistenceBiomeData[0].Biome` changed too.
- Section E's asset findings in game: the failed-escape switch and the Helios switcher.
- How Act 2 starts in normal play, and any save edit that reproduces it (E2). The runs so far used artificial profiles.
- `-BootBiome` with another spelling (such as `EBiome::CrimsonDesert`).
- A profile and an `Engine.ini` seed line in `Saved_<name>/`, with `-BootBiome` (H).
- Keyboard or gamepad on the developer menus (I). The menus' other buttons and the debug settings (J) are read in code in `developer-menus.md`; what the code can't settle runs only when the user says so.

## Files

Kept locally in `.claude/tmp/2026-12-21-layout-newgame/`, which is git-ignored:
- `ng-install/`, `n2-install/`, `n4-install/`: the slots installed for A, B and D1, each with `CHANGE.txt` and `SHA256SUMS`;
- `SaveGames-after-test-20261221-2159/` (A), `SaveGames-after-n2-…` (B), `SaveGames-after-n5-…` (C, run 1), `SaveGames-n4-2237/` and `SaveGames-after-n4-…` (D1), `SaveGames-after-door-…` (D2): what the game wrote;
- `UE4SS-*.log`: the runs' logs;
- `show-*.txt`, `rel-*.tsv`, `rl-*.tsv`, `*.pairs`: the layouts and room lists compared;
- `SaveGames-live-*`: backups of the live save. The 22:16 one, which equals the 21:55 state, was restored at the end, hash-checked.
- For E2:
  - `a2-install/`, `a2b-install/` and `a2c-install/`: the profiles for runs 1 and 3 and the unrun `SwampMode` variant;
  - `SaveGames-after-a2-…`, `SaveGames-after-launch-…` and `SaveGames-after-a2b-…`: what the game wrote in runs 1, 2 and 3;
  - `SaveGames-moved-out-*`: the suspend files set aside for each run;
  - `UE4SS-a2.log`, `UE4SS-launch.log` and `UE4SS-a2b.log`: the logs;
  - `SaveGames-live-20261222-123805/` and `…-162913/`: the user's live save (the 11:43 state), restored after each run, hash-checked.
- For F: `SaveGames-after-bootbiome-…` (what the game wrote), `UE4SS-bootbiome.log` and `notproton-run-bootbiome.log`. The live save (the 18:22 state) is in `SaveGames-live-20261222-182710/` and was restored, hash-checked.
- For F2: `SaveGames-after-bootseed-…`, `UE4SS-bootseed.log`, `notproton-run-bootseed.log`, and `Engine.ini.before-bootseed-…` / `Engine.ini.after-bootseed`. The live save is in `SaveGames-live-20261222-184515/`; it and `Engine.ini` were restored, hash-checked.
- For G: `boot-rounds/`, with one folder per run (save files, UE4SS.log, notproton-run.log, Engine.ini after the run; for 3a also `crash/`), plus `pak.SHA256` and `Engine.ini.before-rounds`. `boot-rounds/live` is the R10 leftover found in the slot, not the user's save. Made by `rounds.sh`.
- For F3: `series/`, with the live save (`live/`), `Engine.ini.before-series` and one folder per run (save files, UE4SS.log, notproton-run.log, Engine.ini after the run), made by `series.sh`. Everything was restored by `series.sh finish`, hash-checked.

- For H and I:
  - `saveddir-test/`: the listings of `…/Returnal/Steam/` and the `Saved/SaveGames` hashes before and after H, a list and a copy of `Saved_RETest` after H, and `notproton-run.log`;
  - `bootmenu-test/`: both screenshots (also in `bootmenu/` here), `UE4SS.log`, `notproton-run.log`, and copies of `Saved_RETest` during and after I (`Saved_RETest-now/`, `Saved_RETest-final/`).

- For J: `devmenu/`, made by `devmenu.sh`. It holds:
  - `base/` (the base profile), `config-before/` (`Saved_RETest`'s own settings) and `live-SaveGames.SHA256`;
  - one folder per run, with the save files, `UE4SS.log` and `notproton-run.log`; run 5's also has `crash/`.

For section E, `.claude/tmp/2026-12-21-act2/` holds:
- `unpacked/`: the packages, unpacked with u4pakreturnal 1.1 in CrossOver by `unpack.sh`, which reads the paks and writes only there;
- `dump/`: their dumps from the asset session's `uasset.mjs --bytecode`;
- `swampmode-refs.txt`: the one code reference to `SwampMode`.

At the end the game folder is as found: no `Content/LevelGen`, `LayoutCheck` and `BootMenu` removed, BiomeSwitchMod off, TheiaFight on. Outside it, H's `Saved_RETest/` is kept as a test folder.

## Reproduce

Build a test slot (A shown; B uses the generated file's path and seed 2114882231; D1 uses `CB` with config, path and seed). The script refuses to write into an existing folder or a Steam folder:

```bash
node_modules/.bin/esbuild research/cut-content/scripts/make-experiment.ts --bundle --platform=node --format=esm --outfile=.claude/tmp/2026-12-21-layout-newgame/make-experiment.mjs
```

```bash
node .claude/tmp/2026-12-21-layout-newgame/make-experiment.mjs CF saves/baseline .claude/tmp/2026-12-21-layout-newgame/ng-install "../../Content/LevelGen/Default__BP_AngenLevelGen_AlienForest_C/000000000000/x2x/2055692206-50.biolayout" 1011824799
```

For the console commands, copy `LayoutCheck/` from the `returnal-mods` repo (1.0.0) into `Returnal/Binaries/Win64/ue4ss/Mods/` while the game is closed. C and D2 are typed in the console: `HMQ.LevelGenCacheForcedSeed <seed>` at the title, then `biome_cache`, `biome_enter BC_CrimsonDesert` and `biome_info`.

After a run, list the rooms the suspend file names and compare them with `layouts.ts show FILE INDEX`. The shipped `.biolayout` files are Oodle-compressed in `pakchunk0`, so `show` needs the unpacked copy from the asset session.

```bash
node_modules/.bin/esbuild research/layout-newgame/roomlist.ts --bundle --platform=node --format=esm --outfile=.claude/tmp/2026-12-21-layout-newgame/roomlist.mjs
```

```bash
node .claude/tmp/2026-12-21-layout-newgame/roomlist.mjs .claude/tmp/2026-12-21-layout-newgame/SaveGames-after-test-20261221-2159/SaveProfile.susres.sav
```
