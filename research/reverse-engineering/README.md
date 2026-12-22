# Reverse engineering of Returnal PC

This folder holds every finding read out of the game itself: its binaries, reflection data, Blueprints, configs and assets. One session owns it. The other research folders ([`../cut-content`](../cut-content/README.md), [`../layout-newgame`](../layout-newgame/README.md), [`../rooms`](../rooms/README.md)) run the in-game tests and link here for how the game works.

The aim is to understand the game and use its own mechanisms (console variables, commands, functions as the game and its Blueprints call them), so that a run can be reproduced between sessions, machines and people with as little modification as possible.

**Build:** the Steam install of 16 Dec 2026, binaries built 25 Apr 2023. Addresses below are virtual addresses as `objdump` prints them (image base `0x180000000` for the DLLs, `0x140000000` for the exe). They are valid only for these files:

| File (`Returnal/Binaries/Win64/`) | SHA-256 |
|---|---|
| `Returnal-Returnal-Win64-Shipping.dll` | `269c8ef7c74b600cf9aeb542126c32064eed78b436dbfdd3c8d385ce1a5f8b45` |
| `Returnal-HMQGame-Win64-Shipping.dll` | `b860e96c107fab200b8ac1563cde3bc66d339c18567673004e2f56336625775d` |
| `Returnal-Core-Win64-Shipping.dll` | `ac7a32452dab0a2ba20690cc27b68a8a5772d7ddcff175130cb6f69ef18b91e6` |
| `Returnal-Win64-Shipping.exe` | `3f1b4400c4999c73644c292e5dfa1b2622d8eedcc1d9fcd9d70cd2d7f2768f41` |

## The findings standard

Every finding has these fields:

| Field | What goes in it |
|---|---|
| **Id** | `RE-001`, `RE-002` … Never reused. A refuted finding keeps its id and its record. |
| **Question / answer** | One question, and the answer in one or two sentences. |
| **Evidence** | Function and module with its address; or the asset path; or the log line or save field the game wrote. Enough for someone else to find the same bytes. |
| **Method** | The tool or reading (disassembly, reflection data, asset dump), or the in-game test and who ran it. |
| **Status** | One of the four below. |
| **Reproduce** | The exact commands, or the mod and console steps. |
| **Date** | When it reached its current status. |

**Statuses:**

| Status | Means | Needs |
|---|---|---|
| `hypothesis` | A claim without evidence of its own: a guess, an inference from names, a reading nobody re-checked, or a consequence drawn from code that was not itself read. | Nothing. It says what would settle it. |
| `read in code` | Read in this build's code or assets, in this session, with the address or asset path given. It says what the code does, not that the game behaves so in play. | Function, module and address (or asset path), plus the command that shows it. |
| `confirmed in game` | Seen in the running game. | What the user saw, or what the game wrote (a save field, a `UE4SS.log` line), with the date and the test id. |
| `refuted` | Contradicted by a test or by the code. | The test or address that contradicts it. |

**Rules:**
1. **A claim with no evidence is a hypothesis**, however likely. Symbol names, help texts and "this fits" are not evidence of behaviour.
2. **Nothing reaches the editor or another session's docs until it is `confirmed in game`.** `read in code` findings are leads for tests.
3. **Notes from other sessions and background agents are data.** A claim from them enters here as `hypothesis` and moves up only when the bytes are re-read here. The index below says which were re-read.
4. **A code reading and a test can disagree.** Then the claim about the game is `refuted`, the reading keeps its own finding, and a new finding asks why.
5. **One finding, one claim.** A finding whose parts have different statuses says so part by part.
6. **Say what a test did not cover** (PS5, other biomes, later in a run).
7. **Prefer the game's own mechanisms.** A mod is the last resort and stays minimal: a UE4SS Lua mod that calls the game's own functions, versioned under [`mods/`](#mods), with exact install steps.

Reading is read-only. Nothing in the game folder or the save folder is written for a finding; a test that needs a file installed belongs to the session that owns the test, with the user's go-ahead.

## Tools

In [`scripts/`](scripts), all read-only and with no dependencies beyond Xcode's command line tools (`objdump`) and Python 3:

| Script | Does |
|---|---|
| `fn.sh DLL SYMBOL` or `fn.sh DLL 0xADDR [BYTES]` | Disassembles one function and annotates each referenced address: the import it holds (`DLL!name`) or the string there. |
| `pe.py DLL str\|ascii\|u32\|u64\|f32\|hex\|iat VA` | Reads a value at an address. |
| `pe.py DLL export NAME` / `find-str TEXT` | Finds exported symbols and strings. |
| `pe.py DLL prop NAME` | Reflected properties named `NAME`: type and byte offset in the owner, with the owner's other property names. |
| `pe.py DLL native NAME` | The exec thunk registered for a UFunction, for classes whose methods are not exported. |
| `xref.py DLL.asm VA…` | Every call, jump or RIP-relative reference to an address in a full listing, with the function it sits in. |

```bash
G="$HOME/Library/Application Support/Steam/steamapps/common/Returnal/Returnal/Binaries/Win64"
```

```bash
sh research/reverse-engineering/scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" '?GetRestartBiome@UBiomeManager@@QEBA?AW4EBiome@@XZ'
```

```bash
objdump -d --no-show-raw-insn "$G/Returnal-Returnal-Win64-Shipping.dll" > .claude/tmp/2026-12-22-reverse-engineering/returnal.asm
```

```bash
python3 -I research/reverse-engineering/scripts/xref.py .claude/tmp/2026-12-22-reverse-engineering/returnal.asm 0x1802c8d20
```

`objdump` names a function the DLL doesn't export after the nearest export before it (`<?Foo@UBar@@…+0x690>`); such names mean nothing. `xref.py` guesses function starts from padding and alignment.

Tools that already existed and stay where they are:
- `../cut-content/scripts/functions.ts` (every reflected UFunction with flags and parameters) and `cvars.ts` (console variables with flags and help);
- `../cut-content/scripts/layouts.ts` (the `.biolayout` decoder);
- the asset reader `uasset.mjs` and its dumps in `.claude/tmp/2026-12-21-fmodel/` (git-ignored);
- `src/lib/game/pak.ts` (pak index).

**What cannot be read yet:** assets that are Oodle-compressed and not yet unpacked. Unpacking needs u4pakreturnal, a third-party Windows program that this session does not run without the user's say. `Maps/System/Boot`, `UI/BootMenu/WBP_BootMenu` and `Gameplay/Game/BP_GameInstance` are in that state and matter for RE-010.

## Index

New findings of this session (full records below):

| Id | Claim | Status |
|---|---|---|
| [RE-001](#re-001) | The layout inside a file is a uniform random index drawn from the C runtime's `rand()` at each biome load | read in code; "a new pick each run" confirmed in game (R06) |
| [RE-002](#re-002) | The file inside a variant folder is drawn weighted by its layout count, so every layout of the folder is equally likely | read in code; "a new pick each run" confirmed in game (R09); the weighting untested |
| [RE-003](#re-003) | `rand()` is seeded once per launch from the performance counter; `-FixedSeed` makes it `srand(0)` | read in code; which thread, and whether `-FixedSeed` repeats layouts: hypothesis |
| [RE-004](#re-004) | Three things pin a layout: the suspend file, `HMQ.LevelGenCacheForcedSeed`, `HMQ.ForceIdenticalLevelGen` | read in code; the first two confirmed in game (CS, CF, A, B; C, D2) |
| [RE-005](#re-005) | A forced seed skips the template decks and searches the whole story-state folder; it applies to every biome load while set | read in code; file search confirmed in game (C); the rest untested |
| [RE-006](#re-006) | Nothing in `SaveProfile.sav` feeds the file or layout draw | read in code; consistent with R06 |
| [RE-007](#re-007) | `UBiomeManager::GetRestartBiome` decides from `ActComplete01`, `ActComplete02` and `SwampMode` in the profile's `GameplayFlags` | read in code |
| [RE-008](#re-008) | In native code that rule is used only when a cycle restarts inside a session | read in code |
| [RE-009](#re-009) | Adding `ActComplete01` to a fresh save makes its next cycle start in Echoing Ruins | **refuted** in game (launch); the restart case untested |
| [RE-010](#re-010) | The start biome at launch is chosen by a Blueprint of the boot flow, not by native code | read in code (no native caller); the rule itself: open |

Earlier findings, indexed with their honest status. The source keeps the detail; "re-read" means this session read the bytes again.

| Id | Claim | Status | Source |
|---|---|---|---|
| RE-020 | UE4SS v4.0.0 gives the console and the cheat manager under notproton, with `GameEngineTick.lua` added and three hooks off | confirmed in game (E06a, 20 Dec) | cut-content §4 E06 |
| RE-021 | `open /Game/Maps/…` loads maps outside the biome system, without the biome's global sublevels | confirmed in game (E06e–E06ah, 20–21 Dec) | cut-content §4 |
| RE-022 | `r.ForceDebugViewModes=1` in the user `Engine.ini` allows `viewmode unlit` | confirmed in game (E06m) | cut-content §4 |
| RE-023 | `UTouristCheatManager` has 143 exec functions; `UHMQCheatManager` 18 | read in code (`functions.ts`); not re-read | cut-content §1.3 |
| RE-024 | The `StartGameTransitionScreen` cheat prepends `/Game/Gameplay/Biomes/` to its text | confirmed in game (the crash message, E06c) | cut-content §4 |
| RE-025 | That cheat only starts the loading screen: the screen enters a biome only if a Blueprint registered a biome transition | read in code, re-read (the screen component calls `EnterBiome_Async` at `0x1801a9e4c` and `0x1801aca43` only when its registered flag `+0x1a4` is set); fits E06d and E06f | fmodel §2 |
| RE-026 | "`BC_DebugMinimal` did nothing because a transition was already active" | hypothesis (the fresh-launch test was never run) | fmodel §2 |
| RE-027 | `OpenDebugMenu` and `TouristHUD.ToggleDebugHUD` are empty in this build, so no command opens MegaDebug | read in code, not re-read; fits E06b. "`OpenDebugMenu` probably opens the menu" (cut-content §1.3) is **refuted** | fmodel §3 |
| RE-028 | `BPCheat X` runs X only if it has no parameters | read in code; not re-read | fmodel §3 |
| RE-029 | Key 9 is `SetLoadout -1`; every `SetLoadout` clears all story flags, sets the loadout's flags and gives three random consumables | read in code (asset dumps), not re-read; fits one save diff and the user's report, no controlled test | fmodel §3, cut-content §6a |
| RE-030 | "F10 switched the debug keys on" | **refuted** in game (the U check, 21 Dec) | cut-content §6a |
| RE-031 | "The debug keys are live once UE4SS creates the cheat manager" | hypothesis | cut-content §6a |
| RE-032 | `SetDeveloperSaveGame` writes the seven `DeveloperFlags` into the save | hypothesis (the array's identity is inferred from layout and naming) | fmodel §3 |
| RE-033 | The CVar list with flags and defaults (`cvars.ts`) | read in code; four re-read here (RE-004). `HMQ.LevelGenCacheForcedSeed` confirmed in game; `HMQ.LevelGenOverlayVisible` showed nothing during a run (E06an); the others untested | cut-content §1.3, §6a++ |
| RE-034 | User `Engine.ini` `[ConsoleVariables]` lines apply non-cheat game CVars (E01–E03) | hypothesis (never run) | cut-content §4 |
| RE-035 | Offline, `IsDigitalDeluxeEdition()` returns `[Entitlement] bPreorderEntitlement` from `Game.ini` | read in code (`0x1802cdd20`), not re-read; the effect in game untested (X01) | cut-content §5 |
| RE-036 | The MegaDebug Entitlements CVars are in no shipping binary | read in code; not re-read | fmodel §4 |
| RE-037 | `BiomeTransitionManager.EnterBiome_Async(Config, Teleport, None)` from a UE4SS Lua mod switches biome | confirmed in game (`biome_enter`: Nightmare 21 Dec; Crimson Wastes D2) | fmodel §2, layout-newgame §D |
| RE-038 | `EnterBiome_Async` wraps `EnterBiomeWithBin_Async` with bin -1 and `bTeleportPlayerToStartRoom = true` | read in code, re-read (`0x1802b95a0` → `0x1802b9e80`) | fmodel §2c |
| RE-039 | The start room is the first room whose `RoomName` contains "Start"; `RebaseStartRoom` moves the map onto the start transform | read in code, re-read (`LoadLevelGen_Internal`, `"Start"` at `0x18035b155`, `RebaseStartRoom` at `0x18035b1ec`); confirmed in game by the renamed-room pak (`LevelTransform` moved, 21 Dec) | fmodel §2c |
| RE-040 | The Nightmare biome is the stage for the endings; no generator places the room type `Theia` | read in code (asset dumps), not re-read; fits the in-game runs | fmodel §2 |
| RE-041 | The Theia fight plays with `open …/NM_Theia_00` plus the level instance `AF_WorldAtmosphere` | confirmed in game (TheiaFight 0.2.0) | fmodel §2b, theia-fight |
| RE-042 | A death in a directly opened map does not restart because `ReloadLevel` travels by short name with seamless travel | `RestartGame` → `ReloadLevel` when the boot mode is not FastBoot: read in code, re-read (`0x180513ad0`). The seamless-travel cause: hypothesis (engine source, not seen in a log). The workaround `open /Game/Maps/System/Boot`: confirmed in game | fmodel §2c |
| RE-043 | The arena-reload crash ("Could not find SuperStruct BP_DST_Generic_C") | open. "A load in flight during teardown" and "old classes not collected": **refuted** by the empty-map run (21 Dec) | fmodel §2c |
| RE-044 | The offline layout generator still works: `OfflineLevelGen_Standalone*` maps write `.biolayout` files; `HMQ.OfflineLevelGenNumMaps` sets the amount | confirmed in game (E06ak–E06am) | cut-content §4 |
| RE-045 | The `.biolayout` format; layout 0's seed is the file id and layout k's is table entry k-1 | read in code (files): all 2,379 shipped files parse, 5 of 5 suspend files name that layout's rooms | cut-content §6a++, `layouts.ts` |
| RE-046 | A suspended cycle's `LayoutPath` + `LayoutSeed` choose the layout on resume | confirmed in game (CS, CF, A, B); the code path is RE-004 | cut-content §3, layout-newgame |
| RE-047 | The layout folder spells the story flags, in the reflected order of `<Biome>LevelGenInfo` | read in code (files), 3 of 3 saves; holds in every R-series run | cut-content §6a++ |
| RE-048 | The template decks in `SaveProfile.sav` choose the variant folder; a resume removes a template too | confirmed in game (R01–R04, R09; R02). The pop on every successful load is re-read: `PopAllTemplateSets` at `0x18035b1ff` | rooms |
| RE-049 | "The variant file is drawn with even odds" | **refuted** by the code (RE-002): even per layout, not per file | cut-content §6a++, rooms |
| RE-050 | A loose `.biolayout` under `Content/LevelGen` loads when `LayoutPath` names it | confirmed in game (B) | layout-newgame §B |
| RE-051 | CL hung because "the saved room state belongs to the old layout" | **refuted** (CS and CF rebuilt the room data). "Its seed was not in the file" is a hypothesis that the code supports: a failed `LoadSpecificLayout` skips `OnGenerationCompleted` (`0x1803599b8`) | cut-content §3 CL |
| RE-052 | "Normal runs may pick up loose generated files" | hypothesis; the file list is a disk listing of the folder (`0x1803451fe`), so it is plausible | cut-content §4 E06am |
| RE-053 | A room's sublevel variants follow its selector: biome mask, flags, weight | read in code (asset dumps), not re-read; "no hazards in `AF_Tiny_03` in Overgrown Ruins" and "a new pick each run" confirmed in game (R07, R08); the weights untested | rooms |
| RE-054 | `BP_BiomeEnterTrigger` only calls `EnterBiome_Async(NextBiomeConfig, Type, Id)`; `BP_BiomeTrigger` is deprecated | read in code (asset dumps); not re-read | layout-newgame §D |
| RE-055 | `BP_Cinematic_FailedEscape` sets `SwampMode` and calls `RestartGame(true, 2, BC_Swamp)`; `BP_ShipTimeTravel` toggles `SwampMode` and calls `RestartGame(true, 0, None)` | read in code (asset dumps), not re-read; untested | layout-newgame §E |
| RE-056 | A save edit into another biome (D1) loads the layout but starts broken | confirmed in game (D1) | layout-newgame §D |
| RE-057 | The engine cheats `Ghost`, `Fly`, `Teleport`, `BugItGo`, `Slomo` do nothing here; `TeleportToActor` works | confirmed in game (21 Dec); why: hypothesis | cut-content §4, fmodel §2 |
| RE-058 | The difficulty artefacts are `BP_ColArt_EasyMode`, `_HardMode`, `_NightmareMode`; NightmareMode names a damage shape that does not exist | read in code (raw data), not re-read; the console names untested; "this causes the E06u crash": hypothesis | fmodel §1 |

Not indexed: the inventory of cut biomes and maps (cut-content §1) and the rooms workbook. They list what the paks hold rather than claim how the game behaves.

## Findings

### RE-001

- **Question:** how does the game pick the layout inside a variant file? (rooms open question 2)
- **Answer:** at each biome load a small function draws an index into the file's seed table: `rand()` from the C runtime seeds a one-step `FRandomStream`, and the index is `floor(FRand × number of layouts)`. The draw is uniform, has no weights, and keeps no memory of earlier layouts.
- **Evidence** (`Returnal-Returnal-Win64-Shipping.dll`):
  - `ALevelGenBaseActor::KickoffGeneration` (`0x1803597b0`) calls `ULevelGenCache::LoadLevelGen(map, actor, params, LockToSeed = 0)` at `0x180359958` on the normal path.
  - `LoadLevelGen` (`0x18035a7b0`) calls `ChooseBiolayoutFile` (`0x18035a8e3`), then `LoadLevelGen_Internal` (`0x18035aa37`).
  - `LoadLevelGen_Internal` (`0x18035aa90`) hands `ReadBiolayoutLevelData` (`0x18035abe7`) a callback whose body is at `0x18033a2e0` (through the thunk `0x1803436c0`, loaded at `0x18035abb5`).
  - The callback, as read:

    ```
    forceIdentical = HMQ.ForceIdenticalLevelGen            // 0x180f4ea70
    s = IsChallengeModeActive() ? actor's stream seed       // actor+0x320
                                : rand()                    // 0x18033a33d, import 0x1808abb90
    if forceIdentical: return 0
    if LockToSeed:     return index of params.RandomSeed in the seed table, or -1
    if no layouts:     return 0
    s = s * 0x0BB38435 + 0x3619636B                         // FRandomStream::MutateSeed
    f = float(0x3F800000 | s >> 9) - 1.0                    // FRand, in [0, 1)
    return int(f * number of layouts)
    ```
  - After the load, `LoadLevelGen_Internal` stores the file path at actor`+0x340` and the layout's seed at actor`+0x350` (`0x18035b00b`, `0x18035b021`), sets the status text `"%s/%u"` that `biome_cache` prints, and calls `PopAllTemplateSets` (`0x18035b1ff`).
- **In game:** the same save gave layouts 18, 43, 34 and 43 of one 50-layout file (R04, R06, R07, rooms session, 22 Dec 2026). That confirms "a new pick each run". Four uniform draws from 50 repeat one about 11.6% of the time, so the repeat says nothing against uniform. Uniformity itself is not tested.
- **Method:** disassembly, this session. A stopped background agent's draft (`.claude/tmp/2026-12-22-layout-pick/findings.md`) made the same claims; each one above was re-read here before it went in.
- **Status:** read in code; "a new pick each run" confirmed in game.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x18033a2e0 0x140`, and the same for `0x1803597b0` (`0x340` bytes) and `0x18035aa90` (`0x820` bytes).
- **Not covered:** PS5 (its C library has its own `rand()`), and challenge mode in play.
- **Date:** 22 Dec 2026.

### RE-002

- **Question:** which file of a variant folder does a run get?
- **Answer:** `ChooseEvenChanceFilename` draws a file with a weight equal to the layout count in its name (`<id>-<count>.biolayout`). "Even chance" is per layout: every layout of the variant folder is equally likely. Files of equal size have equal odds.
- **Evidence:** `ULevelGenCache::ChooseEvenChanceFilename` (`0x180345430`):
  - per file it finds the last `-` (`0x18015a6a0` scans backwards) and takes `_wtoi` of the text after it (`0x1803454ea`); a count of 0 or less becomes the weight 10.0 (`0x1808e0204`);
  - it sums the weights, draws `R = FRand × sum` (`0x18034572a`), and walks the files: pick file i if `R ≤ weight[i]`, else subtract and go on (`0x180345790`).
  - Its stream is `FRandomStream(rand())`, made in `ChooseBiolayoutFile` at `0x180345214`; in challenge mode it is the actor's stream (`0x18034520b`).
- **In game:** three runs from one save gave both files of `Swamp_C/1/001` (R09). Both hold 800 layouts, so the test shows a new pick each run and cannot show the weighting.
- **Status:** read in code; the weighting is untested. It refutes "even odds per file" (RE-049) wherever a folder's files differ in size.
- **Would confirm it:** many runs in a variant folder with unequal files. The stopped agent's draft names Crimson Wastes `111/000` (4 files of 100 and 7 of 400); that count is not re-checked here.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" '?ChooseEvenChanceFilename@ULevelGenCache@@…'`, or by address `0x180345430 0x400`.
- **Date:** 22 Dec 2026.

### RE-003

- **Question:** what seeds the draw?
- **Answer:** the exe calls `srand` once at start-up with the low 32 bits of `QueryPerformanceCounter`. With `-Deterministic`, `-FixedSeed` or benchmarking it calls `srand(0)`.
- **Evidence:** `Returnal-Win64-Shipping.exe`, `0x14000de41`–`0x14000df05`: `FApp::bUseFixedSeed = Deterministic || bIsBenchmarking || FixedSeed`; if it is false, two `QueryPerformanceCounter` reads; then `srand(first)` (`0x14000defd`) and `FMath::SRandInit(second)`. Of the game's modules only this exe and `EOSSDK-Win64-Shipping.dll` import `srand`.
- **Status:** read in code.
- **Hypotheses, not read:**
  - The draw runs on the thread that `srand` seeded. The C runtime keeps `rand()` state per thread, and the generator's thread was not traced.
  - `-FixedSeed` does **not** make layouts repeat between launches. Every other `rand()` call on that thread before the biome load moves the state, and how many there are depends on timing. Untested.
- **For reproducible play:** do not rely on this. Use RE-004.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Win64-Shipping.exe" 0x14000ddf0 0x130`.
- **Date:** 22 Dec 2026.

### RE-004

- **Question:** what makes the game load one exact layout?
- **Answer:** three inputs, checked in this order by `KickoffGeneration` (`0x1803597b0`) when `HMQ.LevelGenCacheEnabled` is on:

  | Input | Code path | Status |
  |---|---|---|
  | The generator actor already holds a layout path (actor`+0x340`, with the seed at `+0x350`): the resume of a suspended cycle | `LoadSpecificLayout(map, actor, path, seed)` at `0x18035991e` | read in code; confirmed in game (CS, CF, A, B) |
  | `HMQ.LevelGenCacheForcedSeed` is not 0 | `LoadSpecificSeed(map, actor, params, seed)` at `0x1803599b3`, which sets `params.RandomSeed` and calls `LoadLevelGen` with `LockToSeed = 1` (`0x18035b573`) | read in code; confirmed in game (C run 1 and 2, D2) |
  | `HMQ.ForceIdenticalLevelGen` is on | the folder from `GetForceIdenticalFolderPath` (`0x1803450aa`) and index 0 of the chosen file (`0x18033a352`); which file was not read | read in code; untested |

- **Evidence for the CVars** (their registrations): `HMQ.LevelGenCacheForcedSeed` → `0x180f4ee50` (stub `0x18001c4b0`, a string read with `_wtoi64` and used as 32 bits); `HMQ.LevelGenCacheEnabled` → `0x180f4ee38` (default 1); `HMQ.ForceIdenticalLevelGen` → `0x180f4ea70` (default 0); `HMQ.LevelGenFlagFallback` → `0x180f4ea88` (default 1).
- **On failure:** if the normal load fails the game raises the fatal error "Offline LevelGen: %s" (`0x180359976`). If `LoadSpecificLayout` or `LoadSpecificSeed` fails it returns without `OnGenerationCompleted` (`0x1803599b8`): the load never finishes. That fits CL's endless loading; that CL failed for this reason is a hypothesis.
- **Not found:** where a resume copies the save's `LayoutPath` and `LayoutSeed` into the actor. The only native writer of `+0x340`/`+0x350` read so far is `LoadLevelGen_Internal`.
- **Reproduce in game** (the layout-newgame session's test C): with the UE4SS console, type `HMQ.LevelGenCacheForcedSeed <seed>` at the title, start a new game, then `biome_cache` (mod `../layout-newgame/LayoutCheck`) prints `<generator>/<folder>/<variant>/<seed>`.
- **Date:** 22 Dec 2026.

### RE-005

- **Question:** what else does a forced seed change?
- **Answer, part by part:**

  | Claim | Evidence | Status |
  |---|---|---|
  | With `LockToSeed` the template decks are not read: `PickTemplateIndex` runs only when it is 0 | `ChooseBiolayoutFile`: `testb %r13b` at `0x180344fe7` jumps to the loop at `0x18034501a`–`0x180345080` only when it is 0 | read in code; untested |
  | The file is then searched for in the whole story-state folder: the folder path is built with an empty template list, and `ChooseLockSeedFilename` (`0x1803452ef`) takes the file whose seed table holds the seed | the listing call at `0x1803451fe` with `*.biolayout` and its flag arguments (1, 0, 1), which fits a recursive listing | read in code; confirmed in game: the same fresh save got `x2x` for one seed and `x0x` for another (C) |
  | The decks are still popped after the load | `PopAllTemplateSets` at `0x18035b1ff` is unconditional | read in code; untested under a forced seed |
  | The setting is read at every biome load, not once | `KickoffGeneration` reads it each time (`0x18035989e`) | read in code |
  | So a seed left set makes the next biome's load look for the same seed, fail and never finish | follows from the row above and RE-004's failure path | hypothesis |

- **For reproducible play:** set the seed, start the cycle, then set `HMQ.LevelGenCacheForcedSeed 0` (or the next biome's seed) before the next biome door. D2 did set a new seed before entering Crimson Wastes.
- **Would confirm row 1:** a save whose decks predict one variant, with a forced seed from another variant of the same story state (the rooms session's R08 save predicts `x21`; seed 1277562725 is `x02` layout 18). One change, one launch.
- **Date:** 22 Dec 2026.

### RE-006

- **Question:** can a `SaveProfile.sav` edit choose a new run's file or layout?
- **Answer:** no. The profile reaches the pick only through the story flags (folder) and the template decks (variant).
- **Evidence:** `ATouristGameState::UpdateLevelGenParametersFromSave` (`0x180552820`) copies two things into the game state's `FLevelGenParameters` (`+0x458`): `InventoryData` (save`+0x238` → `+0x460`) and the persistent game state (save`+0x2f0` → `+0x518`). `RandomSeed` (`+0x45c`) is not written from the save, and on the normal path the picker does not read it (RE-001).
- **Status:** read in code; consistent with R06 (same save, different layouts).
- **For the editor:** the exact layout needs the suspend file (RE-004), or on PC the forced seed.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x180552820 0x200`; offsets from `pe.py … prop RandomSeed`, `prop InventoryData`, `prop LevelGenParameters`.
- **Date:** 22 Dec 2026.

### RE-007

- **Question:** what does `UBiomeManager::GetRestartBiome` return?
- **Answer:** the biome of the manager's override config if one is set; otherwise a value from three flags of the loaded profile:

  | `ActComplete01` | `ActComplete02` | `SwampMode` | Returns |
  |---|---|---|---|
  | not set | any | any | 1, AlienForest (Overgrown Ruins) |
  | set | not set | any | 2, Swamp (Echoing Ruins) |
  | set | set | not set | 1, AlienForest |
  | set | set | set | 2, Swamp |

- **Evidence** (`0x1802c8d20`):
  - `OverrideRestartBiomeConfig` (`this+0x1a0`): if it is a live object, return its `Biome` (`+0x40`) at `0x1802c8d7b`.
  - Otherwise three lookups through `0x1804fd4a0`, with the names `"ActComplete01"` (`0x1809524e0`), `"ActComplete02"` (`0x1809524f0`) and `"SwampMode"` (`0x180952530`); the branches at `0x1802c8dff`–`0x1802c8e17`.
  - The lookup takes the game instance (`0x1804f4dc0`), its `SaveGame` (`+0x378`), and scans the name array at save`+0x328` (`0x18039dd80`). That array is `GameState` (`+0x2f0`) `.GameplayFlags` (`+0x38`): the same list a save edit writes. With no save object it returns false.
  - `"SwampMode"` has no other reference in the DLL.
- **Method:** disassembly, this session; an independent re-read of the layout-newgame session's reading, which it matches.
- **Status:** read in code.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" '?GetRestartBiome@UBiomeManager@@QEBA?AW4EBiome@@XZ'`; `pe.py … prop GameplayFlags`, `prop GameState`, `prop SaveGame`, `prop OverrideRestartBiomeConfig`.
- **Date:** 22 Dec 2026.

### RE-008

- **Question:** when does the game use that rule?
- **Answer:** in native code, only when a cycle restarts inside a running session (a death, Restart Cycle, a cinematic or the ship's device calling `RestartGame`). No native code starts the first biome after launch.
- **Evidence:**
  - The restart chain: `UTouristGameInstance::RestartGame(ManualRestart, ForceBiome, ForceBiomeConfig)` (`0x180513b30`) sets the override from its arguments when they are given (`0x180513f28`, `0x180513f45`) and calls `ATouristGameMode::RestartGame` (`0x180513a20`). In FastBoot mode that calls `BiomeRestartGamePrepare` (`0x1804f0a30`), which starts the loading screen in mode 1 with the config of `GetRestartBiome()` (`0x1804f0c0b`–`0x1804f0c26`) and sets a timer for `BiomeRestartGameStart` (`0x1804f0e20`). That calls `EnterBiome_Async(config of GetRestartBiome(), Teleport, None)` (`0x1804f1044`–`0x1804f10dc`) and then clears the override unless the biome is the Tower (`0x1804f10af`).
  - Native callers of `UTouristGameInstance::RestartGame`: `ATouristPlayerController::ServerOnDismissGameOver_Implementation` (`0x180422cef`), `UPauseMenu::RestartGame` (`0x1805c3c1e`), `UJoiningInviteScreen::NativeEnterScreen` (`0x1805b9c1c`), and its exec thunk for Blueprints.
  - Every native call of `GetRestartBiome` (13 sites):
    - the restart chain above (3), and the client's `OnRep_CurrentGameState` (`0x1805402ee`);
    - the getters `UBiomeManager::GetRestartBiomeConfig`, `ATouristGameMode::GetRestartBiome` and `GetRestartBiomeConfig`, and the two exec thunks for Blueprints;
    - `UpdateRestartBiome`, which nothing in the DLL calls;
    - `SetCurrentBiome`, whose native callers (`UBiomeManager::Initialize`, the generator actor's `BeginPlay` and `EndPlay`) run it only in the SingleRoomPIE and Shelter boot modes, and the game boots in FastBoot;
    - a Tower check (`0x18050a341`) and a per-biome settings lookup in a player component (`0x180208748`).
  - Native code that begins entering a biome: `BiomeRestartGameStart`; the loading-screen component when a Blueprint registered a transition (RE-025); the client's `OnRep_HostTransitionInfo`; and Blueprint-callable functions (`EnterBiome_Async`, `EnterBiomeWithBin_Async`, `EnterBiomeFromBiomeTransitionSaveData_Async`).
- **Status:** read in code. Untested in game.
- **Would confirm it:** RE-009's test T2.
- **Reproduce:** `xref.py returnal.asm 0x1802c8d20 0x1802d7990 0x1802d79b0 0x180513b30 0x1802b95a0 0x1801a9ac0`.
- **Date:** 22 Dec 2026.

### RE-009

- **Question:** does adding `ActComplete01` to a fresh save make its next cycle start in Echoing Ruins? ([`../layout-newgame/README.md`](../layout-newgame/README.md) §E said it should.)
- **Answer:** no, not at launch.
- **Evidence** (layout-newgame session's runs, 22 Dec 2026; each a launch with no suspend files; `biome_info` and `biome_cache` in `UE4SS.log`, and the suspend file the game wrote):

  | Run | Profile | Started in | RE-007 predicts |
  |---|---|---|---|
  | 1 | fresh + `ActComplete01` | Overgrown Ruins (`AlienForest_C/000000000000/x0x`) | Echoing Ruins |
  | 2 | the user's late-game profile (`ActComplete01`/`02`/`03`, `SwampMode`) | Echoing Ruins (`Swamp_C/1/500`) | Echoing Ruins |
  | 3 | fresh + `ActComplete01` + `FirstPlay` | Overgrown Ruins (`100100000000/x2x`) | Echoing Ruins |

  In all three the edited flag was still in `GameState.GameplayFlags` afterwards, and the profiles hold no `InitialGameState` (checked in the files the game wrote).
- **Status:** **refuted** for a launch. For a restart inside a session it is untested.
- **Why the test and the reading disagree:** the reading is right about the function (RE-007) and wrong about where it applies. The function is on the restart path (RE-008); the test exercised a launch, where a Blueprint chooses (RE-010). The two rules agree in every state normal play reaches, because the game sets `SwampMode` together with `ActComplete01` (RE-055), so nothing in the game's own data shows the difference. The edit made a state the game never makes: `ActComplete01` without `SwampMode`.
- **Two tests that would settle it**, each one change and one launch, for the layout-newgame session:

  | Test | Change | If it starts in Echoing Ruins | If it starts in Overgrown Ruins |
  |---|---|---|---|
  | T1 | Run 3's profile + `SwampMode` (already built as `a2c-install`) | the launch rule follows `SwampMode` | the launch rule needs more than these flags (RE-010 stays open) |
  | T2 | Run 1's profile, unchanged: launch, then die once | the restart path uses RE-007 as read | the reading of the restart path is wrong, or an override is set |

- **Date:** 22 Dec 2026.

### RE-010

- **Question:** what chooses the start biome at launch?
- **Answer so far:** a Blueprint in the boot flow. Which rule it applies is not read.
- **Evidence:** no native code starts the launch's biome (RE-008). The loading screen's start function (`0x1801a9ac0`) has four native callers: the restart chain (mode 1), the cheat, the client's replication handler, and the Blueprint-callable static (`0x180517eb0`, thunk `0x180792b70`). `BPC_GameTransitionScreen` handles a mode 0 (Boot) and refers to `WBP_BootMenu`, so the boot screen is started from a Blueprint with a config that Blueprint picks.
- **Status:** read in code for "not native"; the rule is **open**.
- **Hypotheses:**
  - H-A: the boot flow picks Echoing Ruins when `SwampMode` is set, whatever `ActComplete01` says. It fits runs 1–3. T1 tests it.
  - H-B: it calls `BiomeManager.GetRestartBiomeConfig()` before the profile is loaded. Run 2 contradicts this.
- **What would answer it without a test:** reading `Maps/System/Boot` (level script), `UI/BootMenu/WBP_BootMenu` and `Gameplay/Game/BP_GameInstance`. All three are Oodle-compressed and not unpacked (see Tools).
- **Date:** 22 Dec 2026.

## Reproducible play: what is known

| Goal | The game's own mechanism | Status | Needs |
|---|---|---|---|
| The same layout for a new cycle | `HMQ.LevelGenCacheForcedSeed <seed>` before the cycle starts (RE-004, RE-005) | confirmed in game (C, D2) | a console: UE4SS with its bundled ConsoleEnabler (RE-020). Setting it in `Engine.ini` is untested (RE-034). |
| The same layout from a save | the suspend file's `LayoutPath` + `LayoutSeed`, for a cycle suspended in its start room (RE-046) | confirmed in game | no mod; PS5 untested |
| The same variant folder | the template decks in `SaveProfile.sav` (RE-048) | confirmed in game | no mod |
| The same file and layout from the profile alone | not possible (RE-006) | read in code | |
| The same room variants (hazards) | unknown: a new pick each run (RE-053); its random source is not read | open | |

## Mods

None yet. A mod added for a finding goes in `mods/<Name>/` with its `Scripts/main.lua`, `enabled.txt`, a version, and install steps written for someone who has never seen this repo. It may call the game's functions and print; it may not write files, saves or flags. The existing read-out mod is [`../layout-newgame/LayoutCheck`](../layout-newgame/LayoutCheck) (`biome_cache`, `biome_info`, `biome_enter`).

## Open

- RE-010: the launch rule (needs the boot Blueprints, or T1).
- RE-009 T2: the restart path in game.
- RE-003: the generator's thread; whether `-FixedSeed` changes anything observable.
- RE-004: where a resume hands the saved path and seed to the generator actor.
- RE-005: the forced seed and the decks in game; what a leftover forced seed does at the next biome.
- RE-053: what draws a room's sublevel variant.
- PS5: none of this is checked there.
