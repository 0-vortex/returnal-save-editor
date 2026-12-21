# A new game on a chosen layout (Returnal PC, 21 Dec 2026)

**Answer: yes.** A brand-new save can be started on a chosen shipped layout through its suspend file. The test used a fresh save whose first cycle is suspended in the prologue and set `LayoutPath` and `LayoutSeed` to another first-cycle layout. The game resumed on that layout. Confirmed in game by the user on 21 Dec 2026, with three checks in what the game itself wrote.

Labels as in [`../cut-content/README.md`](../cut-content/README.md): **[files]** checked in the game's or the save's files, **[untested]** a guess. "New game" here means a brand-new save (the user's choice), not a new cycle in a save with story progress.

## Starting point

- **The pinned baseline, `saves/baseline`, is a brand-new save** [files]:
  - `GameplayFlags` holds only `MalignantKeyMigrated`, `AFLongIntroMedia` and `AFLongIntroCinematic`, and `BiomesEntered` is `[NoBiome]`;
  - its first cycle is suspended (`bSuspendAndResumeDataValid = 1`) after the intro, with rooms 0 and 4 explored;
  - its layout is `AlienForest_C/000000000000/x1x/4030845130-50.biolayout` layout 22 (seed 1790812122): 67 rooms, the boss 27 rooms away, 3,369 m.
- **What a fresh save can get** [files: shipped-layout catalog]:
  - The folder `000000000000` is the story state with none of the twelve Overgrown Ruins flags set (folder rule in [`../cut-content/README.md`](../cut-content/README.md), section 6a++).
  - It has three files (`x0x`, `x1x`, `x2x`) of 50 layouts each, 150 in all, all starting in `AF_Start_03`.
  - The boss is 21 rooms from the start in 20 of them, 24 in 37, 27 in 65 and 29 in 28.
- **The prologue is the same in both layouts** [files]. Rooms 0–14 of the two layouts below have the same indices, names and positions relative to the start room (within the 1 m rounding of the decoder's output). That block runs from `AF_Start_03` through `AF_Introduction_Pistol`, `AF_Brute_01` and `AF_Introduction_AltFire`. The layouts first differ at room 15, so a spot saved in the prologue stays valid.

## The change

- **Target** [files]: `AlienForest_C/000000000000/x2x/2055692206-50.biolayout` layout 19 (seed 1011824799). It has 66 rooms, 16 health and 4 max-HP pickups, and the boss is 21 rooms (2,611 m) away, the shortest walk of the 150. Its room 15 is `AF_Mainpath_18`; the baseline's is `AF_Mainpath_05`.
- **One choice, two fields:** `SuspendAndResumeData.BiomeTransitionData.LayoutPath` and `LayoutSeed` in `SaveProfile.susres.sav`, built with `make-experiment.ts CF` (the CF experiment, see [`../cut-content/README.md`](../cut-content/README.md) section 3) [files]:
  - The bytes that changed lie inside those two values only.
  - The room data is unchanged.
  - `SaveProfile.sav` and `SaveProfile.susresvalid.sav` are byte-identical to the baseline.
- **Installed 21 Dec 2026, 21:55,** with the game closed and Steam in offline mode. The live save was backed up first and restored after the run.
  - Alongside it went [`LayoutCheck/`](LayoutCheck/Scripts/main.lua), a UE4SS mod with one console command, `biome_cache`. It is BiomeSwitchMod's handler alone, and it registers no hooks or keys.
  - BiomeSwitchMod itself stays off while TheiaFight is on, because both would handle a death.

## Result

The user launched the game. **The cycle resumed normally.** In the console they typed `biome_cache`, then used Suspend Cycle and quit. The game wrote the slot at 21:59, with the cycle marked resumable.

1. **The game's own report.** `ULevelGenCache::GetLastLoadStatus()`, through `biome_cache`, printed `last layout load: AlienForest_C/000000000000/x2x/1011824799`: the chosen file and seed. It is also in `UE4SS.log` at 19:58:46 UTC; the log runs in UTC under Wine, and local time is UTC+2.
2. **The fields the game kept** [files]. The suspend file written at 21:59 holds:
   - `LayoutPath` `…/000000000000/x2x/2055692206-50.biolayout` and `LayoutSeed` 1011824799;
   - in the validity file, only `bSuspendAndResumeDataValid = 1` and `SusResSaveVersion = 1`, with no `ResumeFailureCount`.
3. **The room data was rebuilt for the new layout** [files: `roomlist.ts`].
   - The installed file named layout 22's 67 rooms. The file the game wrote names exactly layout 19's 66 rooms, by index and name; room 15 is `AF_Mainpath_18`.
   - The player was in room 4 (`AF_Tiny_03`), one of the shared prologue rooms. `ExploredRooms` went from `[0, 4]` to `[4]`.

The game changed only its own `Stats` in the profile: play time and one counter. The story flags stayed the same three. The profile has no Overgrown Ruins template decks (`AFLevelGenTemplates0–2`, see [`../rooms/README.md`](../rooms/README.md)), either before the run or after it.

**So:** a new game can be put on any of the 150 first-cycle layouts without playing. Edit a fresh save whose first cycle is suspended in the prologue, and set `LayoutPath` and `LayoutSeed` together to one shipped layout of folder `000000000000`. Layout 0's seed is the file id, and layout k's seed is the file's table entry k-1 (`layouts.ts seed FILE SEED` checks a pair). This matches CS and CF, which moved progressed saves suspended in the start room.

## Not tested

- Starting a new game from the title menu on a chosen layout, without a save edit. `HMQ.LevelGenCacheForcedSeed` might do it [untested].
- Playing the first cycle on past the prologue. The user resumed and suspended again without reaching room 15, where the two layouts first differ.
- A fresh save suspended outside the shared prologue rooms 0–14.
- PS5.

## Files

Kept locally in `.claude/tmp/2026-12-21-layout-newgame/`, which is git-ignored:
- `ng-install/`: the three installed files, with `CHANGE.txt` and `SHA256SUMS`;
- `SaveGames-after-test-20261221-2159/`: what the game wrote after the run;
- `UE4SS-test-20261221.log`: the run's log;
- `show-x1x-22.txt`, `show-x2x-19.txt`, `rel-*.tsv`, `rl-*.tsv`: the two layouts and the room lists compared;
- `SaveGames-live-*`: backups of the live save. The 21:55 one was restored after the test, and `LayoutCheck` was removed from the game folder.

## Reproduce

Build the test slot from the baseline. The script refuses to write into an existing folder or a Steam folder:

```bash
node_modules/.bin/esbuild research/cut-content/scripts/make-experiment.ts --bundle --platform=node --format=esm --outfile=.claude/tmp/2026-12-21-layout-newgame/make-experiment.mjs
```

```bash
node .claude/tmp/2026-12-21-layout-newgame/make-experiment.mjs CF saves/baseline .claude/tmp/2026-12-21-layout-newgame/ng-install "../../Content/LevelGen/Default__BP_AngenLevelGen_AlienForest_C/000000000000/x2x/2055692206-50.biolayout" 1011824799
```

For `biome_cache`, copy `research/layout-newgame/LayoutCheck/` into `Returnal/Binaries/Win64/ue4ss/Mods/` while the game is closed.

After the run, list the rooms the suspend file names, and compare them with `layouts.ts show FILE 19`. The shipped `.biolayout` files are Oodle-compressed in `pakchunk0`, so `show` needs the unpacked copy from the asset session.

```bash
node_modules/.bin/esbuild research/layout-newgame/roomlist.ts --bundle --platform=node --format=esm --outfile=.claude/tmp/2026-12-21-layout-newgame/roomlist.mjs
```

```bash
node .claude/tmp/2026-12-21-layout-newgame/roomlist.mjs .claude/tmp/2026-12-21-layout-newgame/SaveGames-after-test-20261221-2159/SaveProfile.susres.sav
```
