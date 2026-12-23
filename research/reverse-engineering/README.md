# Reverse engineering of Returnal PC

This folder holds every finding read out of the game itself: its binaries, reflection data, Blueprints, configs and assets. One session owns it. The other research folders ([`../cut-content`](../cut-content/README.md), [`../layout-newgame`](../layout-newgame/README.md), [`../rooms`](../rooms/README.md)) run the in-game tests and link here for how the game works.

**Scope now (the user, 23 Dec 2026):** advance coverage. First what the other sessions are touching (layouts and biome entry, saves and suspend, the game state, rooms, weapon traits), then what is next to it. Game code and Blueprints first; assets, animations and scenes later, when there is enough control of the game to want new ones. Before that (22 Dec) the scope was start-up and boot, from the launch options to the first biome. One exception so far: the weapon-trait questions of the SpeedrunKit research (RE-060 to RE-063), taken on 22 Dec 2026.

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
| `pe.py DLL prop NAME` / `prop-at OFFSET` | Reflected properties named `NAME`, or stored at byte `OFFSET`: type and offset in the owner, with the owner's other property names. |
| `pe.py DLL native NAME` | The exec thunk registered for a UFunction, for classes whose methods are not exported. |
| `xref.py DLL.asm VA…` | Every call, jump or RIP-relative reference to an address in a full listing, with the function it sits in. |
| `iatrefs.py DLL TEXT…` | The import-table slot of every import whose name contains TEXT, and every place in the code that loads that slot: who uses an imported symbol, without a full listing. |
| `coverage.py DLL [--tree DIR] FINDINGS.md…` | How much of the game the findings point into: native functions cited, reflected classes and Blueprints named, findings by status. See [Coverage](#coverage). |
| `atlas.py build DLL LISTING OUT.json`, then `areas`, `sheet`, `skel`, `fn`, `enum`, `find` | A map of the whole module from its reflection data and a full listing: classes, properties with offsets, functions with their code, structs, enums, and what each function calls. `skel` prints a function without the bookkeeping. See [Coverage](#coverage). |
| `bp-index.py build DUMP_DIR OUT.json`, then `stats`, `who`, `pkg`, `sheet`, `children`, `natives` | An index of every Blueprint package from the asset reader's dumps: parent class, functions with bytecode size, and the native and Blueprint functions each one calls. |
| `launch-options.py MODULE…` | Every call to UE's command-line parsers (`FParse::Param`, `Value`, `Bool`) and the game's own wrappers, with the option text passed. |
| `cvars.py DLL ATLAS.json [PREFIX…]` | Every console variable the module registers in its static initialisers: name, type, default, flags and help text. The game module's list is kept in [`console-variables.tsv`](console-variables.tsv). |
| `alive.py DLL ATLAS.json CLASS…` | Which reflected functions of a class still have code: reads the first bytes of each implementation (real code, an immediate return, a single jump) and lists the functions without one by exec thunk, since functions compiled to nothing share thunks (RE-106) |
| `room-outlines.mjs READER CONTENT OUT.json [ROOM…]` | Top-down outlines of every room from its room info asset: the ground of the baked map mesh (all heights, and per height band), the rest of the mesh, and the room volume (RE-113) |
| `room-actors.mjs READER CONTENT ROOMS_META RULES.py OUT.tsv [ROOM…]` | Where the actors of each room's levels stand, in room space, for the classes of the rooms session's `CONTENT_RULES` (RE-113) |
| `room-transform-check.ts LAYOUTS.ts FILE.biolayout [INDEX]` | Tests the room-to-world reading of a layout's room matrix on the layout's own doors (RE-113) |
| `bp.sh DUMP.txt Function` | One Blueprint function's bytecode from an asset dump, as `offset: statement`. |
| `bp-trace.py DUMP.txt [Event…]` | Follows an event through the ubergraph (jumps, sequences, delays) and prints the statements it can reach; with no name, every event of the package. |
| `traits.py ENUM.txt TABLE.txt [ALTFIRE.txt]` | Builds [`weapon-traits.md`](weapon-traits.md) from the dumps of the trait enum and tables. |
| `trait-names.py JSON_DIR LOCRES_DIR` | Builds [`weapon-traits-names.md`](weapon-traits-names.md): the in-game English names and descriptions, from the asset reader's JSON output and the English localisation. |
| `weapon.ts` (bundle with esbuild, then `node weapon.mjs saves/*`) | The player's weapon in each suspend file (level, traits, stat blocks) and its trait progress in the profile. |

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

**Oodle-compressed assets** need unpacking first. That takes u4pakreturnal 1.1, a third-party Windows program run in the CrossOver bottle `Tools`; this session runs it only with the user's say. On 22 Dec 2026 the user approved, in turn: `Maps/System/` (`Boot`, `BP_BiomeLoader`), `UI/BootMenu/` and `Gameplay/Game/BP_GameInstance`; then `Gameplay/PlayerWeapons/` and `UI/MainMenu/`; then everything ("i would honestly prefer you unpack everything"). It reads the paks and writes only under `.claude/tmp/` (git-ignored):

- `.claude/tmp/2026-12-22-unpacked-all/`: every pak in one tree, laid out as the game mounts it (`Returnal/Content/…`, `Engine/…`): 243,727 files, 92.6 GB. Made by `unpack-all.sh` in `.claude/tmp/2026-12-22-reverse-engineering/`, three paks at a time, 28 minutes; its `_logs/_summary.txt` has one line per pak. Checked with `verify-unpack.py` there: every path and size matches the pak index, nothing missing, nothing extra (64 paths are in two paks). `LevelGen` (2,379 layout files, no Blueprints) is left out: `.claude/tmp/2026-12-21-layouts/unpacked/` already holds it. `pakchunk0` lists two compression methods, which the tool misreads, so its entries go through a mini pak first (`minipak.mjs` of the asset session).
- `.claude/tmp/2026-12-22-reverse-engineering/unpacked/`: the earlier, named packages (`unpack.sh`, `unpack2.sh`); their sizes match the pak index.

Search the tree with `/usr/bin/grep -rl --include='*.uasset' NAME`: a package's name table is plain text, so this finds every package that refers to `NAME`. The call form, as in [`../cut-content/fmodel-findings.md`](../cut-content/fmodel-findings.md):

```bash
/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine --bottle Tools "$HOME/Downloads/u4pakreturnal-1.1/u4pakreturnal.exe" unpack -t 1 -o OUT "$PAKS/pakchunk1_s7-WindowsNoEditor.pak" Content/UI/BootMenu
```

```bash
node .claude/tmp/2026-12-21-fmodel/scripts/uasset.mjs OUT/Content/UI/BootMenu/WBP_BootMenu.uasset --bytecode > WBP_BootMenu.txt
```

Blueprint evidence below cites the asset, the function and the bytecode offset the dump prints (`m 3118` is offset 3118 of that function's script in memory).

## Coverage

**Everything is unpacked; very little of it is read.** Counted on 23 Dec 2026 with `scripts/coverage.py`, against the text of this file and [`developer-menus.md`](developer-menus.md):

| What | Total | Named in a finding |
|---|---|---|
| Pak contents unpacked | 243,727 files, 92.6 GB | all of them are on disk |
| Native functions of the game module (those with unwind data) | 54,686 | 310 (0.6%; 1.2% by size) |
| Reflected native classes | 934 | 66 (7.1%) |
| Reflected native function names | 2,375 | 183 (7.7%) |
| Blueprint packages (`BP_`, `WBP_`, `BPC_` and the like) | 5,576 of 112,381 game packages | 78 (1.4%) |
| The fourteen `HMQ*` modules and the engine's own | 9.6 MB and the rest | a handful of functions |

- **Read completely:** the save format (the editor's schema comes from the reflection data), the layout files (2,379 of 2,379 parse, RE-045), the trait tables ([`weapon-traits.md`](weapon-traits.md)), the launch options and the boot menus' options (RE-016, [`developer-menus.md`](developer-menus.md)).
- **Read to the effect of every control:** the two boot-time developer menus and the debug settings (RE-075, RE-087 to RE-091, [`developer-menus.md`](developer-menus.md)), with the outline parts named there; Mega Debug's own controls by what they call (RE-105), its panels not.
- **Read along one path each:** start-up and boot, suspend and resume, how a layout is chosen, a biome entry, the weapon-trait roll, the demo and kiosk modes.
- **Hardly touched:** enemies and their behaviour (6,976 packages, the largest part of `Gameplay/`), combat and damage, loot, bosses, the Tower, co-op, the daily challenge, audio, cinematics, the interface beyond the boot and pause menus.
- **Understood, in this folder's sense, is narrower still:** of 113 findings, 31 are confirmed in game in whole or in part, 78 are read in code or files only, 4 are hypotheses. The class notes hold 445 functions read and 145 read in part.
- The counts are rough bounds on what was read: a cited function may be read only in part, and code was read that no finding cites.
- **Recompute:** `python3 -I scripts/coverage.py "$G/Returnal-Returnal-Win64-Shipping.dll" --tree <unpacked tree> --notes classes/notes.tsv README.md developer-menus.md`.

### How coverage advances

- **The map.** `scripts/atlas.py` reads the whole game module once: 885 reflected classes with their super class, properties (type and byte offset) and 5,589 functions (flags, parameters, exec thunk, and for 4,036 of them the code they run), 464 structs, 254 enums with their values, and 41,255 code functions with what each calls and names. It is extracted, not interpreted, and takes seconds to rebuild.
- **The sheets.** [`classes/`](classes/README.md) has one sheet per area, built from the map. Each function's row ends in two columns that only a reading fills: **Read** (`read` or `partly`) and **What it does**, kept in [`classes/notes.tsv`](classes/notes.tsv). A class is covered when every row is read.
- **Reading.** `atlas.py skel` prints a function without the bookkeeping (calls by name, tests and jumps, field and string uses), which is what the notes are written from. A claim that matters still becomes a finding here, with its evidence.
- **Order** (the user, 23 Dec 2026): what is being touched first.

| # | Area | Classes | Named code | State on 23 Dec |
|---|---|---|---|---|
| 1 | Layout cache (`ULevelGenCache`) | 1 | 14 KB | read: 28 of 28 functions |
| 2 | Biomes: manager, transition manager, boot environment | 11 | 32 KB | the entry path read (RE-079); the biome manager read (RE-094; six name getters by their calls); the boot environment read but for two helpers (RE-092, RE-093); the transition manager read but for `BootDestinationEnvironment` and the fully-unloaded handler, both in outline |
| 3 | The generator, the map, room streaming, sublevel selection | 95 | 249 KB | the generator's life from boot to finished read in outline (20 functions, most partly); the template functions read with their Blueprint side (RE-085); the sublevel selector read in outline (RE-086); room streaming and the map not started; the room streaming actor read (RE-095: 63 functions read, 19 partly); the in-game map's queries read; the generator's streaming policy read in outline with its console variables (RE-096); the map's geometry not read |
| 4 | Saves and suspend | 5 | 33 KB | `USuspendAndResume` read: 52 of 59 functions, 7 in part (RE-078, RE-098); the save pump in the game instance's tick read; the profile's 222 accessors not read. Blueprints: `BP_SaveGame`'s decks, reset and intro timers read; the saving-disabled set and the transient save with its flag rules read (RE-108) |
| 5 | Game state, mode and instance; the statics and helper libraries; the cheat manager | 14 | 322 KB | the game mode read (33 functions: 18 read, 15 in part; RE-088, RE-099); the game instance's save pump, restart and fixed-seed functions read (RE-098 to RE-100), its 20 display functions not; the game state's state machine, resets and biome handler read (21 of 80 named functions, 3 in part; RE-107), its map serialisation for clients, `StartPlayers` and the statistics not; the statics libraries and the cheat manager's 158 commands not read. Blueprints: the transition screen's media choice read in part; the cheat manager's 158 commands sorted into with code and empty, none read beyond that (RE-106); the HUD, progress manager and the values an overlay reads (RE-101 to RE-104); the statics that write flags, tutorials and thing statistics read (RE-109), the other 250 or so statics not |
| 6 | Rooms and overseers (enemy spawning) | 32 | 154 KB | the chain from activation to spawn and clear, room persistence and the base spawner's template deck read in outline (RE-110 to RE-112); the spawn placement, deactivation, lockdown and 29 of 30 spawner Blueprints not |
| 7 | Weapons | 53 | | the trait roll, in Blueprints (RE-064 to RE-077) |
| then | Items and loot, enemies and AI, challenge and social, the player | 260 | | not started |
| later | Interface, audio, animation, cinematics; assets, animations, scenes | | | not planned |

- **Blueprints** follow the same order: for each area the Blueprints that drive its classes. `scripts/bp-index.py` indexes the bytecode dumps of all 5,582 Blueprint packages: 24,143 functions, 9.3 MB of bytecode, calling 4,011 native functions. It answers who calls a function, what a package's functions call and what derives from a class; its sheets and notes are `classes/bp-*.md` and [`classes/bp-notes.tsv`](classes/bp-notes.tsv). The level scripts of the 2,558 maps are dumped but not indexed yet.

## Index

New findings of this session (full records below):

| Id | Claim | Status |
|---|---|---|
| [RE-001](#re-001) | The layout inside a file is a uniform random index drawn from the C runtime's `rand()` at each biome load | read in code; "a new pick each run" confirmed in game (R06) |
| [RE-002](#re-002) | The file inside a variant folder is drawn weighted by its layout count, so every layout of the folder is equally likely | read in code; "a new pick each run" confirmed in game (R09); the weighting untested |
| [RE-003](#re-003) | `rand()` is seeded once per launch from the performance counter; `-FixedSeed` makes it `srand(0)` | read in code; which thread, and whether `-FixedSeed` repeats layouts: hypothesis |
| [RE-004](#re-004) | Three things pin a layout: the suspend file, `HMQ.LevelGenCacheForcedSeed`, `HMQ.ForceIdenticalLevelGen` | read in code; the first two confirmed in game (CS, CF, A, B; C, D2, F2, F3) |
| [RE-005](#re-005) | A forced seed skips the template decks and searches the whole story-state folder; it applies to every biome load while set | read in code; the deck skip and the file search confirmed in game (F2; C, F3); a leftover seed at the next biome untested |
| [RE-006](#re-006) | Nothing in `SaveProfile.sav` feeds the file or layout draw | read in code; consistent with R06 |
| [RE-007](#re-007) | `UBiomeManager::GetRestartBiome` decides from `ActComplete01`, `ActComplete02` and `SwampMode` in the profile's `GameplayFlags` | read in code |
| [RE-008](#re-008) | In native code that rule is used only when a cycle restarts inside a session | read in code |
| [RE-009](#re-009) | Adding `ActComplete01` to a fresh save makes its next cycle start in Echoing Ruins | **refuted** in game (launch); the restart case untested |
| [RE-010](#re-010) | At launch the boot menu starts Echoing Ruins if `SwampMode` is set and Overgrown Ruins otherwise; no other flag is asked | read in code; fits runs 1–3; its own test (T1) set aside |
| [RE-011](#re-011) | The launch flow: resume when the suspend data is valid, otherwise a new cycle with proficiency and weapons reset | read in code |
| [RE-012](#re-012) | The boot menu reads the launch options `BootBiome=<biome>` and `TTBoot=<0-2>` and boots straight into that biome, writing story flags as it does | **confirmed in game** for six biomes (22 Dec, layout-newgame §F); `TTBoot=`, Nightmare, Debug_Minimal and the Tower untested |
| [RE-014](#re-014) | What the untested boot options do: `BootBiome=Nightmare`, `Debug_Minimal`, the Tower values, and `TTBoot=` | five of eight predictions confirmed in game, one refuted (Debug_Minimal with the cache off), one crash explained; Tower phase 1 **confirmed in game** through the developer menu's button (23 Dec), not yet by its launch options |
| [RE-015](#re-015) | The developer boot menu (quick-start buttons) cannot open: `IsDeveloperMode` and `IsEditorMode` always return false | read in code |
| [RE-016](#re-016) | The game's own native code parses no boot option besides the engine's standard ones; the game-specific ones are in three Blueprints: `BootBiome=`, `TTBoot=`, `-SingleLevelName=` and a dead `-nomedia` | read in code; every package searched |
| [RE-017](#re-017) | With `Tourist.SKUModeOverride` not 0, a manual restart replaces the profile and the suspend data with new objects | read in code; untested |
| [RE-018](#re-018) | With the flag `BecomeTheAstronautCinematic` set, a launch waits for the gamepad's bottom button and never resumes | read in code; untested |
| [RE-019](#re-019) | Engine launch options in this build: `-saveddirsuffix=` and `-UserDir=` are compiled in; `-ExecCmds=`, `-DPCVars=` and `-ini:` are not, so no launch option sets a console variable | read in code; `-saveddirsuffix=` **confirmed in game** (22 Dec, layout-newgame §H) |
| [RE-060](#re-060) | The game has its own switches for weapon traits: three "tweakables" (disable locked traits, force trait level, one-kill level up) and four for stat blocks; `DisableLockedTraits` of a loadout only sets the first | read in code; what they do is in RE-068 |
| [RE-061](#re-061) | Tweakables are loaded from `Content/RawData/Tweakables.xml`, and any code can set one with `SetTweakableValueBool/Int/Float` | read in code; untested |
| [RE-062](#re-062) | The MegaDebug Weapon Spawner sets the next weapon's traits through a game-state component, `BPC_DebugWeaponSpawner`, then collects or spawns the weapon | read in code; how the weapon uses it is in RE-068 |
| [RE-063](#re-063) | `EGunTraitSlot`: 0 AlwaysUnlocked, 1 Grindable, 2 AltFire | read in code; slots 1 and 2 match game-written saves |
| [RE-064](#re-064) | A weapon rolls its own traits in `FindTraits` when it is set up: one alt-fire, and one trait per tier its level reaches (tiers at level 5, 15, 25); at most one result is locked | read in code; when it rolls, the default-weapon rule and the tier count at levels 0 and 15 **confirmed in game** (23 Dec); unlock goals and stat-block sum match game-written saves |
| [RE-065](#re-065) | The trait types (83 values), the per-weapon pools (ten weapons, every weight 1) and the profile's names for them (`<weapon class>.<trait>`, `AltFire.<alt-fire>`); the `None` entries are alt-fire progress | read in code; matches game-written saves. Data in [`weapon-traits.md`](weapon-traits.md) |
| [RE-066](#re-066) | The profile limits the roll: only unlocked traits are candidates, the unlocked level caps the level, seven alt-fires wait for their biome, two flags gate everything. A weapon restored from a save is not rolled | read in code; untested |
| [RE-067](#re-067) | The roll draws from the C runtime's `rand()`; a forced layout seed does not fix it, and `-FixedSeed` most likely does not either | read in code; untested |
| [RE-068](#re-068) | What the trait switches do, and how a weapon uses the debug spawner: the next weapon to set itself up takes exactly the listed traits, once, with no roll | read in code; untested |
| [RE-069](#re-069) | Where a small mod could act on the roll, and the properties that hold the result (`TraitsRuntime`, `TraitsSet`) | path and properties read in code; the in-memory table edit **confirmed in game** (23 Dec, SpeedrunKit 0.1.0); the other routes hypotheses |
| [RE-070](#re-070) | `WBP_MainMenu` ("Debug Start Menu") is a developer level list; most of its maps are not shipped, and one button wipes the save | the screen and its buttons **confirmed in game** (layout-newgame §I); what each button does read in code |
| [RE-072](#re-072) | The in-game English names and descriptions of every weapon, trait and alt-fire; the enum names often do not match, and a type's name differs per weapon | read in the game's data. In [`weapon-traits-names.md`](weapon-traits-names.md) |
| [RE-073](#re-073) | The exact names a mod must spell: table and struct paths, member names with their GUIDs, the tweakable functions' signatures, the path from the player to the weapon | read in code; the table, member and tweakable names **used in game** by SpeedrunKit 0.1.0 (23 Dec) |
| [RE-074](#re-074) | The trait table is read at every roll; the daily challenge reads it too; `MulticastSetupWeaponForPlayer` is the one reflected native function before every roll; the debug spawner needs `ClearTraits()` first | read in code; the hook point and the read at every roll **confirmed in game** (23 Dec, SpeedrunKit 0.1.0); the challenge's read and the debug spawner untested |
| [RE-076](#re-076) | The daily challenge's loadout is drawn from the trait table when the challenge states refresh (on connect, on request, at a period change), before a challenge starts; the checks and hooks a mod has for challenge mode and the Tower | read in code; untested |
| [RE-077](#re-077) | With `disable_locked_traits` on, the alt-fire draw still leaves out the alt-fires whose biome was never entered: the biome filter runs before the draw and reads no switch | read in code; untested |
| [RE-078](#re-078) | A launch resumes when the validity file has its flag, fewer than two failed resumes and the current version; the resume point is rewritten at every room change and profile save; on PC only quitting without suspending, death, a restart and the Tower clear it, and losing focus does not | read in code; the Suspend Cycle and quit cases match files the game wrote; two observations unexplained |
| [RE-079](#re-079) | A biome entry runs in six steps: the new biome becomes current (`OnBiomeChanged`) before its generator is spawned, and the forced seed is read later still; a hook on a handler of `OnBiomeChanged` is early enough on every way in | read in code; untested |
| [RE-080](#re-080) | The transition manager hands a saved layout path and seed to the new generator right after spawning it; neither side is reflected, so a Lua mod cannot use that hand-over | read in code; the hand-over is the path of every confirmed resume |
| [RE-081](#re-081) | The layout folder is `LevelGen/<generator>/<one digit per story flag>`, the whole generator tree under `ForceIdenticalLevelGen` (last file, layout 0), the challenge folder in a challenge; a mod can rebuild the name from reflected data | read in code; the folder rule confirmed on three saves (cut-content) |
| [RE-082](#re-082) | Room dressing and spawner choices draw from the C runtime's `rand()`, like the layout pick; nothing reseeds it after start-up, with or without `-FixedSeed`; no loot Blueprint uses a seeded stream | read in code; the loot pick itself not read |
| [RE-083](#re-083) | On a layout miss the game removes the biome's story flags from the profile, sets the biome's fallback flags and searches again; a forced seed outside the save's folder is such a miss | read in code; untested |
| [RE-084](#re-084) | Each layout-folder flag is set by a room's level script or a Blueprint, most of them in play after the layout was chosen; the door and the biome entry set none | read in files; four flags' setters not found |
| [RE-085](#re-085) | The template pick is Blueprint code called through reflection: the generator's `GetTemplateSet` and `PickTemplateIndex`, and decks in the profile that refill shuffled and skip stale entries | read in code; the decks confirmed in game by the rooms session (RE-048) |
| [RE-086](#re-086) | A room's sublevel variant: a `rand()` roll against the selector's chance, then a pick by weight among the dressings whose flag conditions hold; a used list avoids repeats | read in code, in outline; the data side is RE-053 |
| [RE-075](#re-075) | What every button of the two developer menus calls: boot menu biome buttons are `-BootBiome=`; the Debug Start Menu opens maps by name and most do not ship; a boss in a map opened that way wipes the flags and applies a developer loadout; Start from Clipboard is empty; Play Single Room cannot work | read in code; six buttons run in game: Swamp, Timeless Tower and House 1 as read, Reaper Boss and Theia Prototype with the loadout effect, Ice Complex a crash that is now read. In [`developer-menus.md`](developer-menus.md) |
| [RE-087](#re-087) | A tweakable exists only if native code registered it: setting an unknown name stores nothing, reading one returns the caller's default. `tourist__levelgen_fixed_seed` and two more names of the debug settings are registered nowhere, so those controls are dead | read in code |
| [RE-088](#re-088) | A map button whose map does not ship loads nothing: the invalid URL fails the travel, the game handles that as a disconnect and loads the boot map again. In a world without a net driver the same click crashes | read in code; untested in game |
| [RE-089](#re-089) | The developer menu's Resume is hidden unless the validity save's flag is set at the moment the menu is shown; the 22 Dec files show a resume point was saved between the two showings | read in code; fits the files |
| [RE-090](#re-090) | Reset Save Game resets all three saves in place: progress gone, settings kept, `BP_SaveGame`'s own variables and the validity save's version kept. It accounts for the 2,992-byte profile of 22 Dec | read in code; fits the files |
| [RE-091](#re-091) | The developer menu's Benchmark button returns to a normal boot: it passes no screen class, so neither return flag is set | read in code; untested |
| [RE-092](#re-092) | A boot environment reports each of its levels as away, transitioning or present, for loading and for visibility. A teleport's switch runs on the tick after the destination's boot layers are all shown | read in code |
| [RE-093](#re-093) | What a boot environment loads and lets go of: boot layers by game tag, transient layers dropped once the generator has booted, global sublevels moved over from the old biome instead of reloaded, an unload delay while the landscape is busy | read in code |
| [RE-094](#re-094) | `UBiomeManager` has a static `OverrideBiome` no shipped content sets; its four per-biome getters ignore the biome they are given; `GetBiomeLevelNameFromId` throws for a biome without a room prefix | read in code |
| [RE-095](#re-095) | A room loads and shows by two counts: an active count above zero means loaded, a visible count above zero means shown; the room actor moves one step at a time (unloaded, hidden, visible) and broadcasts ten events on the way. In co-op the server's choice of sublevels is replicated | read in code; the policy that changes the counts is not read |
| [RE-096](#re-096) | The game has its own switches for room streaming: fifteen plain console variables, among them the heuristic (`Everything`, `TwoDeepConnections`, `Distance`), the distance, never unload and never hide. Most are read once, when a biome's generator begins play | read in code; untested |
| [RE-097](#re-097) | The game module registers 240 console variables; the list with types, defaults and help texts is in `console-variables.tsv`. 36 are marked cheat, the eleven `SuspendAndResume.*` ones among them | the list is read from the module; that the console refuses a cheat variable is read in the Core module |
| [RE-098](#re-098) | Saves are written only from the game instance's tick, after a delay by priority; nothing writes at exit. A profile save and a resume point go to disk together, and the profile save waits while a valid resume point cannot be renewed. A resume point is ten blocks of the cycle, each filled by its own manager | read in code |
| [RE-099](#re-099) | A restart in order: the game instance clears the suspend data and the cycle flags, the game mode starts the transition screen, waits for the running biome, and enters the restart biome, which is used up unless it is the Tower | read in code; the pieces of RE-007 and RE-017 it joins are untested as a chain |
| [RE-100](#re-100) | The game instance has its own fixed dungeon seed and fixed level-generation parameters, reflected and callable. They set the generator's stream seed, which a new game state otherwise draws from `rand()` | read in code; untested |
| [RE-101](#re-101) | Text on screen from a Lua mod: the HUD canvas, `PrintString`, on-screen debug messages and the debug HUD are dead; a game widget with one text block (`WBP_BorderHeadingText_C`) added to the viewport is the way; the cooked fonts; the game's three message functions | read in code; untested |
| [RE-102](#re-102) | The cycle timer ("gameplay time") is on the progress manager: `GetGameplayTime` reads it; it starts when the intro cinematic ends, stops at a restart, carries across a resume, and the game's own hidden HUD widget prints it | read in code; untested; that it runs during pause is a hypothesis |
| [RE-103](#re-103) | Reflected getters for integrity, Obolites (candidate), proficiency and the level a weapon is made at, the death count, the local room's index and name | read in code; untested |
| [RE-104](#re-104) | Hookable functions for a death, a cycle's start and end, a restart, a room change and a biome state, and the rule for what a hook sees | read in code; untested |
| [RE-105](#re-105) | Mega Debug, the developers' in-game menu, ships whole inside the HUD's debug screen; nothing in the retail build can show it (`ToggleDebugHUD` is empty, debug keys do not run); a mod can create the widget; a table of every control with what is alive, empty or writes to the save | read in code; untested. `mods/MegaDebug` is written, not run |
| [RE-106](#re-106) | Of the cheat manager's 158 commands 127 kept their code and 23 are empty (the god modes, spawners, debug-info toggles); the 67 debug key bindings ship but the engine no longer runs them | read in code; untested |
| [RE-107](#re-107) | The game state's six states, who sets each and what a change does natively and in `BP_GameState`; the path from a death to the game-over screen; what `ResetCycle` and `ResetBiome` clear | read in code; untested |
| [RE-108](#re-108) | No save is scheduled while a set of names on the game instance is not empty (`GameState` between biomes, `TransientSave` in a daily challenge or for a co-op client); the profile's `InitialInventoryData` and `InitialGameState` are the backup a transient save restores from | read in code; untested |
| [RE-109](#re-109) | Five kinds of flag and where each lives: persistent gameplay flags, tutorial flags and thing statistics in the profile, cycle flags in the suspend file, game-instance flags and counters in memory only; nothing is counted in challenge mode | read in code; untested. "Memory only" is a hypothesis |
| [RE-110](#re-110) | A room wakes up through four parts: the activation manager (a player enters, or a neighbour across an open area), the master overseer (game-ready rooms, enemy counts, cleared), the room overseer in the sublevel (30 Blueprint spawners; `HandleSpawning`), and the lockdown component | read in code, in outline; untested |
| [RE-111](#re-111) | A room's state survives streaming as a snapshot of its despawnable actors, one per sublevel variant; the suspend file holds the active biome's snapshots, and a resume applies them only to the same layout | read in code, in outline; untested |
| [RE-112](#re-112) | The base room spawner draws an encounter template from a per-biome deck, scales amounts by the number of combat rooms already activated, reads story flags, and uses plain random draws; the deck is not the layout template deck | read in code, in outline; untested |
| [RE-113](#re-113) | Each room's info asset holds the mesh the in-game map draws, in the room's own space, which its levels share; scripts write a top-down outline per room and the positions of its actors; a layout's room matrix is `world = local × M` with rows as axes | read in the game's files; the transform confirmed on data (243 doors); the green-is-ground reading is a hypothesis |
| [RE-071](#re-071) | Demo and kiosk mode are the variable `Tourist.SKUModeOverride` (1, 2), asked by sixteen Blueprints and about ten native functions, mostly once at begin play; in either mode tutorials count as seen, Restart Cycle and most pause tabs are gone | read in code; untested |
| [RE-059](#re-059) | The developer boot menu can be shown by calling the boot screen's own `DevShowMenu` while an unhandled `-BootBiome=` value keeps it idle | **confirmed in game** (22 Dec, layout-newgame §I, mod `BootMenu` 0.1.0); its buttons are not tested one by one; "Debug Start Menu" is RE-070 |
| [RE-013](#re-013) | The developers' own flag set for a start in Echoing Ruins: `SwampMode`, `ActComplete01`, `HouseKeyFound`, `HouseComplete01`–`03` | **confirmed in game** (the `-BootBiome=Swamp` run wrote exactly these, F3) |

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
| RE-027 | `OpenDebugMenu` and `TouristHUD.ToggleDebugHUD` are empty in this build, so no command opens MegaDebug | read in code; **re-read 23 Dec** (RE-105): `ToggleDebugHUD` is empty, `OpenDebugMenu` has code that ends in that empty call, so the conclusion holds; fits E06b. "`OpenDebugMenu` probably opens the menu" (cut-content §1.3) is **refuted** | fmodel §3 |
| RE-028 | `BPCheat X` runs X only if it has no parameters | read in code; not re-read | fmodel §3 |
| RE-029 | Key 9 is `SetLoadout -1`; every `SetLoadout` clears all story flags, sets the loadout's flags and gives three random consumables | read in code (asset dumps), not re-read; fits one save diff and the user's report, no controlled test | fmodel §3, cut-content §6a |
| RE-030 | "F10 switched the debug keys on" | **refuted** in game (the U check, 21 Dec) | cut-content §6a |
| RE-031 | "The debug keys are live once UE4SS creates the cheat manager" | hypothesis | cut-content §6a |
| RE-032 | `SetDeveloperSaveGame` writes the seven `DeveloperFlags` into the save | hypothesis (the array's identity is inferred from layout and naming) | fmodel §3 |
| RE-033 | The CVar list with flags and defaults (`cvars.ts`) | read in code; four re-read here (RE-004). `HMQ.LevelGenCacheForcedSeed` confirmed in game; `HMQ.LevelGenOverlayVisible` showed nothing during a run (E06an); the others untested | cut-content §1.3, §6a++ |
| RE-034 | User `Engine.ini` `[ConsoleVariables]` lines apply non-cheat game CVars | confirmed in game for `HMQ.LevelGenCacheForcedSeed` (F2, F3: the line alone forced the layout); E01–E03 themselves never run | cut-content §4, layout-newgame §F |
| RE-035 | Offline, `IsDigitalDeluxeEdition()` returns `[Entitlement] bPreorderEntitlement` from `Game.ini` | read in code (`0x1802cdd20`), not re-read; the effect in game untested (X01) | cut-content §5 |
| RE-036 | The MegaDebug Entitlements CVars are in no shipping binary | read in code; **re-read 23 Dec** (RE-105): `Tourist.PreOrderOverride` and `Tourist.DigitalDeluxeEditionOverride` are in none of the 250 binaries | fmodel §4 |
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
| RE-047 | The layout folder spells the story flags, in the reflected order of `<Biome>LevelGenInfo` | read in code (files), 3 of 3 saves; holds in every R-series run; the function that builds the name is re-read in RE-081 (`GetGameFlagString`, `0x180354840`) | cut-content §6a++ |
| RE-048 | The template decks in `SaveProfile.sav` choose the variant folder; a resume removes a template too | confirmed in game (R01–R04, R09; R02). The pop on every successful load is re-read: `PopAllTemplateSets` at `0x18035b1ff`. The pick itself is re-read in RE-085 | rooms |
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
  | `HMQ.ForceIdenticalLevelGen` is on | the folder from `GetForceIdenticalFolderPath` (`0x1803450aa`) and index 0 of the chosen file (`0x18033a352`); the file is the last of the listing (RE-081) | read in code; untested |

- **Evidence for the CVars** (their registrations): `HMQ.LevelGenCacheForcedSeed` → `0x180f4ee50` (stub `0x18001c4b0`, a string read with `_wtoi64` and used as 32 bits); `HMQ.LevelGenCacheEnabled` → `0x180f4ee38` (default 1); `HMQ.ForceIdenticalLevelGen` → `0x180f4ea70` (default 0); `HMQ.LevelGenFlagFallback` → `0x180f4ea88` (default 1).
- **On failure:** if the normal load fails the game raises the fatal error "Offline LevelGen: %s" (`0x180359976`). If `LoadSpecificLayout` or `LoadSpecificSeed` fails it returns without `OnGenerationCompleted` (`0x1803599b8`): the load never finishes. That fits CL's endless loading; that CL failed for this reason is a hypothesis.
- **Found later (RE-080):** a resume's `LayoutPath` and `LayoutSeed` reach the actor through the transition manager, which copies them in right after spawning the generator (`0x1802acf5a`–`0x1802acfa9`).
- **Reproduce in game** (the layout-newgame session's test C): with the UE4SS console, type `HMQ.LevelGenCacheForcedSeed <seed>` at the title, start a new game, then `biome_cache` (mod LayoutCheck, now in its own repository: `returnal-mods/LayoutCheck`, 1.0.0) prints `<generator>/<folder>/<variant>/<seed>`.
- **Without a console** (F2, F3, confirmed in game 22 Dec 2026): append `[ConsoleVariables]` and `HMQ.LevelGenCacheForcedSeed=<seed>` to the user `Engine.ini`; the game keeps the lines when it rewrites the file on exit, so remove them afterwards.
- **Date:** 22 Dec 2026.

### RE-005

- **Question:** what else does a forced seed change?
- **Answer, part by part:**

  | Claim | Evidence | Status |
  |---|---|---|
  | With `LockToSeed` the template decks are not read: `PickTemplateIndex` runs only when it is 0 | `ChooseBiolayoutFile`: `testb %r13b` at `0x180344fe7` jumps to the loop at `0x18034501a`–`0x180345080` only when it is 0 | read in code; **confirmed in game** (F2, below) |
  | The file is then searched for in the whole story-state folder: the folder path is built with an empty template list, and `ChooseLockSeedFilename` (`0x1803452ef`) takes the file whose seed table holds the seed | the listing call at `0x1803451fe` with `*.biolayout` and its flag arguments (1, 0, 1), which fits a recursive listing | read in code; confirmed in game: the same fresh save got `x2x` for one seed and `x0x` for another (C), and six forced seeds each landed in their own variant folder (F2, F3) |
  | The decks are still popped after the load | `PopAllTemplateSets` at `0x18035b1ff` is unconditional | read in code; untested under a forced seed |
  | The setting is read at every biome load, not once | `KickoffGeneration` reads it each time (`0x18035989e`) | read in code |
  | So a seed left set makes the next biome's load look for the same seed, fail and never finish. Before it fails, the miss runs the flag fallback, which rewrites that biome's story flags in the profile (RE-083) | follows from the row above, RE-004's failure path and RE-083 | hypothesis; do not test on a profile that matters |

- **For reproducible play:** set the seed, start the cycle, then set `HMQ.LevelGenCacheForcedSeed 0` (or the next biome's seed) before the next biome door. D2 did set a new seed before entering Crimson Wastes.
- **In game, row 1** (layout-newgame's runs of 22 Dec 2026, 18:29 and 18:45; checked here in the profiles the game wrote): the same fresh profile was booted twice with `-BootBiome=CrimsonDesert`, and the only difference was the forced seed. Without it the profile gained `CDLevelGenTemplates2 = ["Ascend 1"]`, a deck refilled and used. With it the profile has no deck variable at all. The five forced boots of F3 have none either.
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
- **Why the test and the reading disagree** (read in code): the reading is right about the function (RE-007) and wrong about where it applies. The game has two rules for the start biome:

  | `ActComplete01` | `ActComplete02` | `SwampMode` | At launch (RE-010) | At a restart in a session (RE-007) |
  |---|---|---|---|---|
  | not set | any | not set | Overgrown Ruins | Overgrown Ruins |
  | set | not set | set | Echoing Ruins | Echoing Ruins |
  | set | set | set | Echoing Ruins | Echoing Ruins |
  | set | set | not set | Overgrown Ruins | Overgrown Ruins |
  | **set** | not set | **not set** | **Overgrown Ruins** | **Echoing Ruins** |
  | not set | any | set | Echoing Ruins | Overgrown Ruins |

  In the first four rows the two rules agree. As far as the assets show, the game sets `SwampMode` together with `ActComplete01` (RE-055), so play stays in those rows and the game's own data never shows the difference. The test made the fifth row and exercised the launch. Play most likely cannot reach the fifth row: in both ship interiors (`AF_ShipInterior_01_BootLayer`, `SW_ShipInterior_01_BootLayer`) the door named `BP_SpaceShip_Door_A_TimeTravel` is placed with `Locked = true` and `UnlockedPersistentFlag = "ActComplete02"` (read in the dumps of `.claude/tmp/2026-12-21-act2/`), so the device that toggles `SwampMode` (RE-055) would be behind a door that opens only after Act 2. The door Blueprint's own logic is not read, so "only after Act 2" is a hypothesis; the user can confirm it from play.
- **Scope of the evidence:** runs 1 and 3 used profiles made by an edit, in a state natural play does not write. They refute the editor claim above, which is about exactly such an edit. They say nothing about how Act 2 starts in normal play, where both rules give the same biome; only run 2 is a naturally played save (layout-newgame's correction, 22 Dec 2026, 17:00).
- **Two tests that would confirm the explanation**, each one change and one launch. Neither is run: both need edited profiles again, and the layout-newgame session set them aside with the user in favour of naturally played saves. They stay here as the only tests that can tell the two rules apart:

  | Test | Change | Predicted | If not |
  |---|---|---|---|
  | T1 | Run 3's profile + `SwampMode` (already built as `a2c-install`) | starts in Echoing Ruins (RE-010) | the reading of the boot menu is wrong or incomplete |
  | T2 | Run 1's profile, unchanged: launch, then die once | wakes in Echoing Ruins (RE-007, RE-008) | the reading of the restart path is wrong, or an override is set |

- **Date:** 22 Dec 2026.

### RE-010

- **Question:** what chooses the start biome at launch?
- **Answer:** the boot menu Blueprint, from one flag: Echoing Ruins if `SwampMode` is in the profile's `GameplayFlags`, Overgrown Ruins otherwise. `ActComplete01` and `ActComplete02` are not asked.
- **Evidence:**
  - `UI/BootMenu/WBP_BootMenu` (pakchunk1_s7), event `StartGame(ResumeSave)`, ubergraph `m 3104`–`m 3370`: `GetPersistentGameplayFlag(self, 'SwampMode')`, then `LaunchBiome(flag ? BC_Swamp : BC_AlienForest, ResumeSave, true)`, once for each value of `ResumeSave` (`m 3118`/`m 3209` and `m 3279`/`m 3370`). `ReturnFromBenchmark` picks the same way at `m 9969`.
  - `GetPersistentGameplayFlag` is native: its thunk (`0x180789fd0`) calls `0x1804fd4a0`, the same lookup `GetRestartBiome` uses (RE-007). So it reads `GameState.GameplayFlags`, the list a save edit writes.
  - No native code starts the launch's biome (RE-008). The loading screen's start function (`0x1801a9ac0`) is reached at launch through the Blueprint-callable static (`0x180517eb0`, thunk `0x180792b70`).
  - `Maps/System/Boot`, `BP_BiomeLoader` and `Gameplay/Game/BP_GameInstance` were unpacked and decoded too; none of them names a biome flag or a restart call.
- **In game:** it fits runs 1–3 of RE-009 (no `SwampMode`: Overgrown Ruins twice; `SwampMode`: Echoing Ruins). Those runs were not made to test it, and run 2's profile differs in hundreds of flags.
- **Status:** read in code. T1 of RE-009 is its single-change test.
- **For the editor (hypothesis until T1):** the save-only way to start a launch in Echoing Ruins is `SwampMode`, with `ActComplete01` added so that a restart agrees (RE-009's table). RE-013 lists what the developers set with it.
- **Reproduce:** unpack and decode `WBP_BootMenu` as under Tools, then read `StartGame` (export 31 enters the ubergraph at 3104). SHA-256 of the unpacked `WBP_BootMenu.uexp`: `10e5a38754380b482ef936906bdcfbe869008dc6d598af56bf80a0b1c1386b61`.
- **Date:** 22 Dec 2026.

### RE-011

- **Question:** what does the boot menu do between the title and the first biome?
- **Answer** (steps 1–4 in `WBP_BootMenu`'s ubergraph):
  0. The level script of `Maps/System/Boot` calls `TouristGameMode.OnBootLevelReady(WBP_BootMenu_C)` 0.1 s after it begins play (`m 303`, `m 172`); the native function (`0x18050d630`) pushes that screen.
  1. `ProcessBoot` (`m 10430`) first tries the launch options of RE-012 (`m 10370`). If none applies and `TouristProjectSettings.AutoBootMode` is 0, it goes on to `PrepareGame` (`m 5131`–`m 5383`); when `IsDeveloperMode()` is true a developer menu comes first.
  2. `PrepareGame` (`m 4348`–`m 4750`): with the flag `BecomeTheAstronautCinematic` set it shows a completion menu instead. Otherwise it calls `StartGame(ResumeSave)` with `ResumeSave` = the CVar `SuspendAndResume.AutoResume` and `SusResValidSaveGame.bSuspendAndResumeDataValid`; with no validity object, or with a pending invite, `StartGame(false)`.
  3. `StartGame` picks the biome config (RE-010) and calls `LaunchBiome(config, ResumeSave, ResetPlayerBiomeConfig = true)`.
  4. `LaunchBiome` (`m 9369`, then `m 3909`) stores the config and branches:
     - **Resume** (`m 4025`–`m 4117`, then `m 2303`–`m 2484`): `SuspendAndResume.ResumeStarted()`, `LoadPlayerSuspendData`, two frames later `EnterBiomeFromBiomeTransitionSaveData_Async` and `StartGameTransitionScreen(self, 3, None)`. The biome and layout come from the suspend file, not from the config picked in step 3.
     - **New cycle** (`m 4172`–`m 4200`, then `m 2874`–`m 3011`): `Reset Player Biome Config` (it resets proficiency and gives the default weapons), two frames later `EnterBiome_Async(config, 2, 'None')` and `StartGameTransitionScreen(self, 0, config)`.
- **Status:** read in code. The new-cycle branch is the path of runs 1–3 and of the R-series runs that start without suspend files.
- **Notes:** mode 0 is Boot and 3 is Resume (`EGameTransitionMode`); type 2 is Teleport, the type `biome_enter` uses (RE-037).
- **Date:** 22 Dec 2026.

### RE-012

- **Question:** does the game have its own way to start in a chosen biome, without a console or a mod?
- **Answer:** yes. The boot menu parses two launch options and, if one is present, boots into that biome. `-BootBiome=<biome>` is confirmed in the retail game for six biomes.
- **Evidence:**
  - `UI/BootMenu/WBP_BootMenuInternal`, function `CmdBootBiome` (`m 0`–`m 958`): `TryParseHMQCommandLineOption("TTBoot=", …)` selects Tower phase 2 for the value 1, phase 3 for 2 and phase 1 for anything else; `TryParseHMQCommandLineOption("BootBiome=", …)` turns the text into an `EBiome` value (`StringToEnum("EBiome", …)`) and calls `DebugBootBiome(biome)`. An unknown name prints "Invalid boot biome.".
  - `WBP_BootMenu.ProcessBoot` calls it first, with no developer-mode or editor check between the two (`m 10430` → `m 10370`). The steps from the screen's entry to `ProcessBoot` (`m 1127`) were not traced in full.
  - `IsBootScreensEnabled` (same asset) returns false when either option is present (`m 132`–`m 244`).
  - The parser is real code in the shipping build: `UHMQGameBlueprintLibrary::TryParseHMQCommandLineOption` (`Returnal-HMQGame-Win64-Shipping.dll`, `0x18003e630`) appends `=` if missing and calls `FParse::Value(FCommandLine::Get(), option, out)`.
  - `DebugBootBiome` (`WBP_BootMenuInternal`, `m 0`–`m 1234`), per biome:

    | `EBiome` | Flags written to the profile | Restart biome set | Launches |
    |---|---|---|---|
    | `AlienForest` (1) | clears `SwampMode` | Overgrown Ruins | `BC_AlienForest` |
    | `Swamp` (2) | `SetSwampFlags` (RE-013) | Echoing Ruins | `BC_Swamp` |
    | `Citadel` (3) | clears `SwampMode` | Overgrown Ruins | `BC_Citadel` |
    | `CrimsonDesert` (4) | clears `SwampMode` | Overgrown Ruins | `BC_CrimsonDesert` |
    | `UnderwaterRuins` (5) | sets `SwampMode` | Echoing Ruins | `BC_UnderwaterRuins` |
    | `IceComplex` (7) | sets `SwampMode` | Echoing Ruins | `BC_IceComplex` |
    | `Nightmare` (10) | none | unchanged | `BC_Nightmare` |
    | `Debug_Minimal` (12) | none | unchanged | `BC_DebugMinimal` |
    | `TimelessTower` (13, 14) | (`DebugBootTT`, not read in full) | Tower phase 1 | `BC_TimelessTower_p1` |

    Each of the first eight ends in `LaunchBiome(config, ResumeSave = false, true)`: a new cycle, as in RE-011.
- **In game** (layout-newgame session with the user, 22 Dec 2026, 18:29–19:37, its README §F; re-checked here in `notproton-run.log`, `UE4SS.log` and the profiles the game wrote). Each run: the fresh baseline profile, no suspend files, no save edit, one launch option after `-fullscreen`.

  | Launch option | `biome_info` | Flags the boot added to the profile |
  |---|---|---|
  | `-BootBiome=CrimsonDesert` | 4, CrimsonDesert | the desert-entry flags (`AF_Complete`, `FirstTimeSecondPlay` …); no `SwampMode` |
  | `-BootBiome=Swamp` | 2, Swamp | `SwampMode`, `HouseKeyFound`, `HouseComplete01`–`03`, `ActComplete01`, then `A2_SW_000_WakeUp` |
  | `-BootBiome=Citadel` | 3, Citadel | `CD_Complete` |
  | `-BootBiome=IceComplex` | 7, IceComplex | `SwampMode` |
  | `-BootBiome=UnderwaterRuins` | 5, UnderwaterRuins | `SwampMode`, `A1_UR_101_URVista` |
  | `-BootBiome=AlienForest` | 1, AlienForest | none |

  The `SwampMode` column matches the table above in every row. The plain enum name is the spelling that works.
- **Status:** **confirmed in game** for these six biomes. Untested: `TTBoot=`, `Nightmare`, `Debug_Minimal`, the Tower values, a profile with progress, a suspended cycle on disk, PS5.
- **Seen in those runs, not explained:** only the Swamp boot left a full suspend file and a validity file; after the Crimson Wastes boot the user was offered End Cycle but no Suspend Cycle. Whether the boot screens were skipped was not reported.
- **It writes story progress.** `SwampMode` is cleared or set and `SetSwampFlags` adds Act 2 and house flags, through `SetPersistentGameplayFlag(…, true, true)`. A first entry into a biome also writes what entering it writes (layout-newgame §D). Test only on a throwaway profile, with the save folder backed up and Steam offline.
- **With a forced seed** (F2, F3): the same boots with `[ConsoleVariables]` and `HMQ.LevelGenCacheForcedSeed=<seed>` appended to the user `Engine.ini` loaded exactly that layout in all six biomes (`biome_cache`: `CrimsonDesert_TE_C/000/xx0/2513707001`, `Swamp_C/0/x01/1848330459`, `Citadel_C/0/1139245447`, `IceComplex_C/0/00/1499394565`, `UnderwaterRuins_C/00/x/118583376`, `AlienForest_C/000000000000/x2x/1011824799`). So a chosen biome on a chosen layout needs one launch option and one ini line: no save edit, no console, no mod. The read-out mod was only there to observe.
- **Reproduce:** decode `WBP_BootMenuInternal` (SHA-256 of the unpacked `.uexp`: `6d586eecc7f11514a1ded103ecef738100c70a9f22ad056d5f2544a6e3c0a481`) and read `CmdBootBiome` and `DebugBootBiome`; `sh scripts/fn.sh "$G/Returnal-HMQGame-Win64-Shipping.dll" '?TryParseHMQCommandLineOption@UHMQGameBlueprintLibrary@@SA_NVFString@@AEAV2@@Z'`.
- **Date:** 22 Dec 2026.

### RE-013

- **Question:** which flags do the developers themselves set for a start in Echoing Ruins?
- **Answer:** `SetSwampFlags` in `WBP_BootMenuInternal` (`m 0`–`m 276`) sets the persistent flags `SwampMode`, `HouseKeyFound`, `HouseComplete01`, `HouseComplete02`, `HouseComplete03` and `ActComplete01`. If `FirstPlayInSwamp` is not yet set it also sets the session-only flag `ActStart02`, which the start-of-act cinematic selector reads (`BP_AFSWCinematicSelector`, not re-read).
- **In game:** the `-BootBiome=Swamp` run (F3, 22 Dec 2026) added `SwampMode`, `HouseKeyFound`, `HouseComplete01`, `HouseComplete02`, `HouseComplete03`, `ActComplete01` to the fresh profile, in that order, then `A2_SW_000_WakeUp` (checked here in the profile the game wrote).
- **Status:** **confirmed in game** for what the function writes. That this set gives a working Act 2 start from a save edit is a hypothesis; the session-only flag cannot be put in a save.
- **Date:** 22 Dec 2026.

### RE-014

- **Question:** what do the boot options that are still untested do?
- **Answer** (read in `WBP_BootMenuInternal`: `CmdBootBiome`, `DebugBootBiome`, `DebugBootTT`; and in the level-gen code of RE-004). Nothing here is tested; the last column is a prediction.

  | Launch option | What the boot menu does | Flags it writes | Predicted in game |
  |---|---|---|---|
  | `-BootBiome=TimelessTower`, `-BootBiome=TimelessTower_Open`, `-TTBoot=0` | `DebugBootTT(BC_TimelessTower_p1)` | clears `TTSkipToP2`, `TTSkipToP3`; session: `TTPhase0Complete` and `TTPhase1Complete` off, `TTPhaseCount` 0 | the Tower of Sisyphus, phase 1 |
  | `-TTBoot=1` | `DebugBootTT(BC_TimelessTower_p2)` | sets `TTSkipToP2`, clears `TTSkipToP3`; session: `TTPhase0Complete` on, `TTPhaseCount` 1 | the Tower, phase 2 |
  | `-TTBoot=2` | `DebugBootTT(BC_TimelessTower_p3)` | sets `TTSkipToP3`, clears `TTSkipToP2`; session: both phase flags on, `TTPhaseCount` 2 | the Tower, phase 3 |
  | `-BootBiome=Nightmare` | `LaunchBiome(BC_Nightmare, false, true)` | none by the boot menu | the ending stage (RE-040). With the Theia layout pak installed, the biome's only room is the Theia arena instead, and that route ended in an endless loading screen when entered from Helios (fmodel §2c) |
  | `-BootBiome=Debug_Minimal` | `LaunchBiome(BC_DebugMinimal, false, true)` | none by the boot menu | a crash: no layout ships for its generator, and a failed normal load raises the fatal error "Offline LevelGen" (RE-004) |
  | the same with `HMQ.LevelGenCacheEnabled=0` in `Engine.ini` | the generator runs live instead of loading a file (`KickoffGeneration`, the branch at `0x1803599f2`) | none by the boot menu | `DM_Start_01` generated at run time. The live generator is untested in the retail game outside the offline tool maps (RE-044) |
  | `-BootBiome=CrimsonCity`, `CitadelPast`, `ExcavationSite`, `AF_AprilDemo` | `DebugBootBiome` has no case for them and returns; `CmdBootBiome` still reports success, so nothing else starts | none | nothing loads; the game has to be closed |
  | `-BootBiome=NoBiome` or an unknown name | "Unusable boot biome." / "Invalid boot biome.", then the normal start | none | a normal launch, with the boot screens of the list below skipped |

- **More from the same functions:**
  - Every Tower value also calls `SetRestartBiomeConfig(BC_TimelessTower_p1)`, and the restart code keeps a Tower override instead of clearing it (`0x1804f10a0`–`0x1804f10a8`). So a death restarts in the Tower.
  - The developer menu's own Tower and Debug_Minimal buttons first run `HMQ.LevelGenCacheEnabled 0` or set it from a checkbox (`SetOLGState`, `CheckBoxToOLG`). The launch options do not.
  - **Boot screens** that `IsBootScreensEnabled` guards, in order (`WBP_BootMenu`, `m 8292`–`m 9091`, `m 5766`–`m 6116`, `m 15`–`m 1841`): hardware validation, beta agreement, consent, first-run settings, sign-in, game data, gamma, shader precompilation, graphics and benchmark, controller, resume help. Each shows only while its own "done" field in the profile is unset, or while precompilation is required. A boot option skips them all.
- **Risks to weigh before a test:** the Tower feeds scores and leaderboards, so Steam offline and a throwaway profile that never syncs; the Nightmare stage plays an ending and may write story flags (the user found the story state changed after `biome_enter BC_Nightmare`, fmodel §2); `Debug_Minimal` without the cache line is a predicted crash; `HMQ.LevelGenCacheEnabled=0` applies to every biome while the line is there.
- **In game** (layout-newgame session with the user, 22 Dec 2026, 20:05–20:36, its README §G; re-checked here in `notproton-run.log`, `UE4SS.log` and the crash report). Each run: the fresh baseline profile and one launch option.

  | Launch option | What happened | Prediction |
  |---|---|---|
  | `-TTBoot=1` | biome 14, layout `TimelessTower_Phase2_C/00/x1x/1006554195`; the profile gained `TTSkipToP2`. User: no weapon, and the tower could not be entered | held for the biome and the flag |
  | `-TTBoot=2` | biome 14, layout `TimelessTower_Phase3_C/00/001/1862378516`; the profile gained `TTSkipToP3` | held |
  | `-BootBiome=Nightmare`, Theia pak moved out | biome 10, layout `Nightmare_C/2273789153`, `NM_Start` explored, no flag written. The user quit before the cinematic | held for the stage; the cinematic was not seen |
  | `-BootBiome=Debug_Minimal` | a crash 14 s after start: access violation reading address `0x28` | a crash, but **not** the fatal error predicted |
  | the same with `HMQ.LevelGenCacheEnabled=0` | biome 12, load status "Loading Generator", endless loading, no crash | **refuted**: the room did not load |
  | `-BootBiome=CrimsonCity` | biome 0 (NoBiome), state 0, nothing loaded | held |
  | `-BootBiome=Nope` | a normal start in Overgrown Ruins on an unforced layout | held; the boot screens were not reported |
  | `-BootBiome=TimelessTower` | unclear: run on another save without the read-out mod | open |

- **The Debug_Minimal crash, read:** the crash report's top frames are `ULevelGenCache::SetFallbackFlags`+0x26 (`0x1803678f6`), called from `LoadLevelGen` (`0x18035a92a`) and `KickoffGeneration`. No layout file is found, `HMQ.LevelGenFlagFallback` is on, and `SetFallbackFlags` reads the row struct of the biome config's `LevelGenInfoTable` (config`+0xc8`, then `+0x28`). `BC_DebugMinimal` has no such table, so the pointer is null and the read at `0x28` faults. The fatal error of RE-004 comes one step later and is never reached.
- **Why the Tower boot gave no weapon** (read 23 Dec 2026): it is not about the Tower.
  - Every boot option ends in `LaunchBiome(config, false, true)` (`WBP_BootMenuInternal`: `DebugBootBiome` `m 543`–`m 1181`, `DebugBootTT` `m 597`). The third argument makes the boot screen run `Reset Player Biome Config`: `ProficiencyComponent.Reset(false)`, then `GiveDefaultWeapons(true, true)` (`WBP_BootMenu` `m 4172`–`m 4186`).
  - The native `APlayerCharacter::GiveDefaultWeapons(bMainWeapon, bMeleeWeapon)` (`0x1803cf7c0`, reached from its thunk at `0x180700250`) spawns the character's default gun (the class at `+0x1020`) only if the profile has the flag `PistolIntro` and does not have `StartingWeaponDisabled` (`0x1803cf7fb`–`0x1803cf834`). The melee weapon (`+0x1038`) has no flag test.
  - The test profiles have no `PistolIntro` (`saves/baseline`, the developer-menu base profile); the live profile has it.
  - `PistolIntro` is named by the intro's pistol room (`Maps/AlienForest/SharedSpecials/Introduction/AF_Introduction_Pistol`) and its cinematic, by the developer loadouts and by the challenge game mode. `StartingWeaponDisabled` is named by no package; only the challenge game mode's native code uses it (`USocialChallengeGameMode::ApplyChallengeState`, `OnCharacterSpawned`).
  - So any boot option from a profile without `PistolIntro` starts without a gun, and from a profile with it the default gun should be there. Not tested.
- **Not explained:** why the live generator never finishes for Debug_Minimal; why the Tower could not be entered in the `-TTBoot=1` run.
- **Status:** rows 2, 3, 7 and 8 of the first table confirmed in game; the Nightmare stage confirmed up to its start room; the plain Debug_Minimal crash confirmed with a different cause than predicted, now read; the cache-off variant **refuted**; Tower phase 1 **confirmed in game** on 23 Dec through the developer boot menu's "Timeless Tower" button, which makes the same `DebugBootTT(BC_TimelessTower_p1)` call (biome 13, layout `TimelessTower_Phase1_C/00/x0x/645814981`; RE-075). The launch options for it are still not run.
- **Date:** 22 Dec 2026.

### RE-015

- **Question:** can the developer boot menu be opened?
- **Answer:** not through its own gates. `WBP_BootMenu` shows it only when `IsDeveloperMode()` is true (`m 5256`), and in this build `UHMQGameBlueprintLibrary::IsDeveloperMode`, `IsEditorMode` and `IsTrialMode` are one function that returns false (`Returnal-HMQGame-Win64-Shipping.dll`, `0x18002a0b0`: `xor al, al; ret`).
- **What it holds:** quick-start buttons for Overgrown Ruins, Crimson Wastes, Citadel, Echoing Ruins, Abyssal Scar, Fractured Wastes, Nightmare, Debug_Minimal and the three Tower phases, a resume button, a benchmark button, a main-menu button and a checkbox for `HMQ.LevelGenCacheEnabled`. The biome buttons call the same `DebugBootBiome` the launch option calls, so the launch option reaches everything the biome buttons do. RE-059 is the route to the menu itself.
- **Status:** read in code.
- **Date:** 22 Dec 2026.

### RE-016

- **Question:** which launch options does the game's own code parse?
- **Answer:** in native code, almost none of its own. `launch-options.py` over the exe, the Returnal DLL and the 16 `HMQ*`, `Tourist*` and `AkHMQAudio` modules finds 90 parser calls:
  - **the exe** (Unreal's launch code): the engine's standard switches, among them `-FixedSeed`, `-Deterministic`, `-UseFixedTimeStep` (RE-003), `-nohmd`, `-unattended`, `-NoShaderCompile`, the log switches;
  - **`HMQ*` modules:** `-nullrhi` (25 places) and `-DisableResidencyPriority` (HMQLighting);
  - **the Returnal DLL:** `-bUseEpicPIE` (`0x180495e0a`), `USERID` (`0x180505e21`), and parsers of vectors and fluid settings that do not read the command line;
  - **the wrappers** `HasHMQCommandLineOption`, `TryParseHMQCommandLineOption` (HMQGame) and `TryParseLaunchString` (Returnal, `0x180601fb0`), which only Blueprints call.
- **In Blueprints,** all of them: a search of every unpacked package (23 Dec) for the functions that read the command line (`HasHMQCommandLineOption`, `TryParseHMQCommandLineOption`, `GetHMQCommandLine`, `TryParseLaunchString`, the engine's `HasLaunchOption` and `GetCommandLine`) finds three packages:
  - `UI/BootMenu/WBP_BootMenuInternal`: `BootBiome=` and `TTBoot=` (RE-012);
  - `Maps/Generators/BP_AngenLevelGen_TechDebug`: `-SingleLevelName=`, a generator whose maps do not ship;
  - `UI/Media/WBP_MediaPlayer`: `-nomedia` (`ShouldPlayMedia`, `m 93`), asked only when `IsDeveloperMode` is true, which it never is (RE-015). So it does nothing in this build.
- **Status:** read in code. Not covered: the engine's own modules (RE-019 has their list).
- **Reproduce:** `python3 -I scripts/launch-options.py "$G/Returnal-Returnal-Win64-Shipping.dll"`.
- **Date:** 22 Dec 2026.

### RE-017

- **Question:** what does the demo or kiosk SKU setting do to a save?
- **Answer:** with `Tourist.SKUModeOverride` not 0, `UTouristGameInstance::RestartGame` with `ManualRestart` true resets or recreates all three save objects: the profile, the suspend data and its validity.
- **Evidence:** the CVar's value is stored at `0x180f54358` (registration `0x18002f2a0`, help "O=Normal(Game) 1=Demo 2=Kiosk"). `RestartGame` (`0x180513b30`) tests it at `0x180513bfc` only when `ManualRestart` is set, then for each of the game instance's `SaveGame` (`+0x378`), `SusResSaveGame` (`+0x380`) and `SusResValidSaveGame` (`+0x388`) calls a reset function or `CreateSaveGameObject` (`0x180513c51`–`0x180513d51`).
- **Status:** read in code; untested. It backs the caution in cut-content §4 (E02, E03): a demo or kiosk test needs a throwaway profile and a backup.
- **In game** (the user's report, before this session): setting the mode from the console showed nothing. RE-071 lists who reads the mode and when, which explains it: most readers ask once, at begin play.
- **Also read:** `IsBetaBuild` (`0x180508680`) returns whether `Tourist.BetaBuild` (`0x180f54370`) is not 0; in the boot menu it only adds the beta agreement screen (`m 5766`).
- **Date:** 22 Dec 2026.

### RE-018

- **Question:** what is the boot menu's "completion menu"?
- **Answer:** when the profile has the flag `BecomeTheAstronautCinematic`, `PrepareGame` shows a panel instead of starting (`m 4348`, then `m 4255`). The key handler then starts a new cycle with `StartGame(false)` on `Gamepad_FaceButton_Bottom` only (`OnKeyDown`, `m 0`–`m 182`). A suspended cycle is not resumed on that path.
- **Status:** read in code; untested. Not read: what sets and clears the flag (no decoded package names it besides the boot menu).
- **Why it is here:** a Nightmare boot plays the cinematic of that name (RE-040), so a profile that went through it may meet this panel at its next normal launch, and the panel has no keyboard key.
- **Date:** 22 Dec 2026.

### RE-019

- **Question:** which of Unreal's own launch options exist in this build, and can one of them set a console variable?
- **Answer:** `launch-options.py` over the 226 engine modules and Core finds about 740 parser calls and 420 distinct option texts. For the goal here:

  | Option | In this build | What the code does | Status |
  |---|---|---|---|
  | `-ExecCmds=`, `-DPCVars=`, `-cvarsini=` | **no**: the strings are in no Core or Engine binary | | read in code |
  | `-ini:File:[Section]:Key=Value` | **no**: the only `ini:` readers in Core parse platform-info values (`0x1801a8590`, `0x1801b8a80`) | | read in code |
  | `-saveddirsuffix=<name>` | yes | the saved-folder helper in Core (`0x1801aeb00`) reads it from the command line, accepts letters, digits and `_`, and returns `<user dir>/Saved_<name>/` instead of `<user dir>/Saved/` | **confirmed in game** |
  | `-UserDir=<path>` | yes | `FPaths::CustomUserDirArgument` (`0x1801a82e0`) | read in code; untested |
  | `-FixedSeed`, `-Deterministic`, `-UseFixedTimeStep` | yes (the exe) | RE-003 | read in code; untested |
  | `-Windowed`, `-FullScreen`, `-ResX=`, `-ResY=`, `-WinX=`, `-WinY=`, `-nosound`, `-NoGamepad`, `-NOSPLASH`, `-DeviceProfile=`, `-LANGUAGE=`, `-dx11`, `-dx12` | yes | standard engine behaviour, not read | hypothesis |

- **So:** a console variable cannot come from the launch line. The `Engine.ini` line stays the way (RE-034).
- **`-saveddirsuffix=` in game** (22 Dec 2026, 23:14, layout-newgame §H): launched with `-fullscreen -saveddirsuffix=RETest`, the game created `…/AppData/Local/Returnal/Steam/Saved_RETest/` with its own `Config`, `SaveGames` (a new profile), `Logs`, `ImGui` and shader cache, and opened the first-run settings wizard. The three live save files in `Saved/SaveGames/` had the same SHA-256 before and after. Checked here in that session's files: the launch line in `notproton-run.log`, the two hash lists, the folder listing.
- **So** a test can run on a profile of its own, with the live save untouched. The folder starts with default settings: lines in the live `Engine.ini`, such as a forced seed, do not apply there unless copied in.
- **Reproduce:** `python3 -I scripts/launch-options.py "$G/Returnal-Core-Win64-Shipping.dll"`; `sh scripts/fn.sh "$G/Returnal-Core-Win64-Shipping.dll" 0x1801aeb00 0x260`.
- **Date:** 22 Dec 2026.

### RE-060

- **Question** (SpeedrunKit Q4): which levers of its own does the game have for weapon traits? Where is `DisableLockedTraits` read?
- **Answer:**
  - `DisableLockedTraits` is a field of the loadout assets and is read in one place, `BP_CheatManager.ApplyLoadout` (`m 2294`): `SetTweakableValueBool('tourist__weapons__traits__disable_locked_traits', Loadout.DisableLockedTraits, …)`. The weapon never sees the loadout; it sees the tweakable. So the switch can be set on its own, without `SetLoadout`'s flag wipe (RE-061).
  - The Returnal DLL registers these tweakables next to each other (the name strings at `0x1809c01b0`–`0x1809c0430`):

    | Tweakable | Type, default | Registration |
    |---|---|---|
    | `tourist__weapons__traits__disable_locked_traits` | bool, false | `0x180033790` |
    | `tourist__weapons__traits__force_trait_level` | int, -1 | `0x180033820` |
    | `tourist__weapons__traits__one_kill_level_up` | bool, false | `0x1800338c0` |
    | `tourist__weapons__stat_blocks__override_stat_blocks` | bool, false | `0x180033520` |
    | `tourist__weapons__stat_blocks__stat_block_value_1`, `_2`, `_3` | (not read) | next to the one above |

  - No native code reads their values directly; the readers are Blueprints that ask by name. **What each switch does is in RE-068.**
  - `ApplyLoadout` also has `DontGiveTraits`: it sets `NextOnlyAllowAltFire` on the debug spawner component (RE-062) before it switches the weapon (`m 2831`–`m 3143`).
  - **Cheats** (the 143 exec functions): `SwitchPlayerWeapon(WeaponClassName)`, `SpawnCollectible()`, `SpawnLoot(LootGroup, bFlyOut)`, `ModifyProficiency(Points)`, `ResetProficiency()`. None takes a trait or an alt-fire. `BPCheat` reaches only parameterless functions (RE-028).
  - **CVars:** `Tourist.Proficiency.OverrideMaxLevel` (flags 0) and `Tourist.SaveGame.FakeClientTraitProgress` (cheat-flagged). None names trait odds.
- **Status:** read in code. Untested.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x180033790 0x90`; the dump of `Gameplay/Game/BP_CheatManager`, function `ApplyLoadout`.
- **Date:** 22 Dec 2026.

### RE-061

- **Question:** how is a tweakable set?
- **Answer:** two ways, both the game's own.
  1. **The file.** The game builds the path `<Content>/RawData/Tweakables.xml` and parses entries of the form `<name type="Bool|Int|Float" value="…" />` (loader at `0x1805f9750`; a second user of the path at `0x1805fbc50`). The shipped file is in `pakchunk0` and holds 145 entries; none of the trait or stat-block switches of RE-060 is among them, so those run on their defaults.
  2. **The call.** `UHMQTweakableBlueprintLibrary.SetTweakableValueBool(TweakableName, NewValue, OutState)`, with `Int`, `Float` and vector forms, and matching getters. They are static and Blueprint-callable, so a UE4SS Lua mod can call them. The game has about 780 tweakable names.
- **Hypotheses:** a patch pak that carries an edited `Tweakables.xml` would set a switch for every run with no code at all; a patch pak overriding a shipped file is confirmed in game for a layout and a room descriptor (the Theia pak, RE-039), not for this file. A loose file next to the paks would most likely not win over the packed one. No console command for tweakables was found.
- **Status:** read in code; untested.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x1805f9750 0x420`; the unpacked `RawData/Tweakables.xml`.
- **Date:** 22 Dec 2026.

### RE-062

- **Question** (SpeedrunKit Q4): what do the Weapon Spawner's "Create & Equip" and "Spawn on Ground" call?
- **Answer** (`UI/DebugUI/WBP_MegaDebugWeaponSpawner`):
  - Both first run `ApplySettings` (`m 0`–`m 1549`). It takes the component `BPC_DebugWeaponSpawner` from the game state, adding it if it is missing, and calls `Clear()`. It sets the player's proficiency (`ProficiencyComponent.SetLevel`). With the traits box ticked it calls `AddTrait(TraitType, Level, Slot)` five times: the alt-fire with slot 2, and four traits with slot 1. With the stat-blocks box ticked it fills the component's `NextStatBlockLevels` with three levels.
  - **Create & Equip** (`m 569`): `TouristGameplayStatics.PlayerCollectActorOfClass(player, weapon class)`.
  - **Spawn on Ground** (`m 708`): spawns an actor of the weapon class's `CollectibleClass` at the player's position.
- **So** the override is not passed to the weapon. It waits on the game state, and the next weapon that sets itself up takes it, once (RE-068).
- **For a mod:** every call above is a reflected function, so a UE4SS Lua mod can make them. The MegaDebug menu itself cannot be opened (RE-027).
- **Status:** read in code; untested.
- **Date:** 22 Dec 2026.

### RE-063

- **Question** (SpeedrunKit Q2, Q6): what are the slot values, and where do the roll, the pools and the weights live?
- **Answer:**
  - `EGunTraitSlot` (`Gameplay/PlayerWeapons/TraitData/EGunTraitSlot`, stored uncompressed, read with this repo's own pak and asset readers): **0 AlwaysUnlocked, 1 Grindable, 2 AltFire.** So in a suspend file's `Traits`, slot 2 is the alt-fire and slot 1 is a trait that kills unlock, which fits its `UnlockGoal` and `UnlockProgress`.
  - Both slots match game-written saves: slot 2 holds alt-fire types only, slot 1 the tier traits (RE-064).
  - `RawData/WeaponVariations.json` is a different, older table: mod counts and upgrade slots per weapon class.
- **The rest of Q1 to Q6** was answered after `Gameplay/PlayerWeapons/` was unpacked: the roll RE-064, the data RE-065, the profile RE-066, the random source RE-067, the switches and the debug spawner RE-068, hook points RE-069.
- **Status:** read in code.
- **Date:** 22 Dec 2026.

### RE-064

- **Question** (SpeedrunKit Q1): which function gives a new weapon its alt-fire and traits, from which inputs, and how many?
- **Answer:** `FindTraits(Player)` of `Gameplay/PlayerWeapons/BP_PlayerWeaponWithTraits`, the parent of every player weapon. Each weapon rolls for itself when it is set up, so the roll is the same for a chest, a drop, a shop or a reward: the source only reaches it as the pickup's `SpawnProfile` name. In order:
  1. **When: as soon as the pickup exists, not when it is picked up.** `AWeaponCollectible::BeginPlay` (`0x1801510a0`) sends the request `AServerRelay.ServerTrySpawnWeaponObject(pickup, player)` (stub `0x18073a860`), and so does the pickup gaining a player's focus (`OnCollectibleGainFocus_Implementation`, `0x18016ab50`). On the server it runs `AWeaponCollectible::TrySpawnWeaponObject` (`0x180178410`) → `SpawnWeaponObjectForPlayer` (`0x1801744a0`), which creates the weapon actor, owned by the pickup, and raises the weapon's event through `APlayerWeapon::MulticastSetupWeaponForPlayer` (`0x18071b3d0`). The event `SetupWeaponForPlayer(Player)` runs `FindTraits(Player)` and then `SetupWeaponInternal(Player)` (ubergraph `m 5736` → `m 4085`). Only with authority, and once per weapon: it sets `TraitsFound` (`m 1196`).
     - The event's native part only stores the player in the weapon's `HasBeenSetupForPlayer` (`0x180589d80`).
     - Two unexported functions raise the same event. `0x1803c9a90` puts an existing weapon in the player's hand and raises the event only if the weapon was never set up for a player, or that player is gone. The collect path (`AWeaponCollectible::OnCollected_Implementation` → `0x1803c8dc0`), the resume path (`USuspendAndResume::HandlePlayerDataLoad` → `0x1803d4120`) and the player's spawn (`0x1803cf7c0`) go through it. `0x1803c96f0` creates a weapon on the player with no pickup and always raises the event; `0x1803c8dc0` and an exec thunk reach it. So a pickup's weapon that was set up when the pickup appeared is not rolled again when it is collected.
     - **One second roll exists, for co-op.** `AWeaponCollectible::SecondaryInteract` (`0x180171b30`) destroys the pickup's weapon and creates a new one, once (`bHasBeenRerolled`), when the player interacting is not the player the weapon was set up for.
  2. **Gate.** Without the profile flag `AltFireUnlocked` nothing is rolled at all (`m 1152`).
  3. **Weapon level.** The player's proficiency level at that moment. A pickup with `SpawnProfile` `Improved` adds 1 (85%) or 2 (15%); `Shop` adds 3; both capped at the maximum level (`m 1445`–`m 7385`).
  4. **Alt-fire: one.** Without the flag `AltFireIntroduced` it is always `AltFire_HomingBarrage` level 1 (`m 8316`). Otherwise it is drawn from the weapon's alt-fire pool, filtered by the profile (RE-066).
  5. **Traits: one per tier the level reaches.** Tier 1 always, tier 2 from weapon level 5, tier 3 from 15, tier 4 from 25 (`ProficiencyTraitTierGates` = 5, 15, 25). So a weapon has 1 to 4 traits and 1 alt-fire. The default weapon (`bIsDefaultWeapon`) gets the alt-fire only (`m 81`, `m 8454`).
  6. **Which trait** (`GetWeightedRandomTrait`). The candidates are the pool entries the profile has unlocked (level above 0). When "locked allowed" is on for that draw, every entry is a candidate. The draw is weighted by the entry's `Chance`; every `Chance` in the table is 1, so it is uniform. With no candidate the tier gives nothing.
  7. **Which level** (`GetWeightedRandomTraitLevel`). The cap is the profile's unlocked level of that trait, plus 1 when "locked allowed" is on, but at most 1, 2 or 3 for a weapon level under 10, under 20, or from 20 (`UnlockableTraitLevelGates` and `AltFireLevelGates` = 0, 10, 20), and at least 1. The level is drawn from 1 to the cap with weights 0.2, 0.3, 0.5 (the table's own `LevelChances` are empty in every row): cap 2 gives 40% and 60%, cap 3 gives 20%, 30% and 50%.
  8. **Locked.** A result above the profile's unlocked level is locked: it carries `UnlockGoal` = 15 kills for level 1, 45 for level 2, 100 for level 3 (`KillsToUnlockTraitLevel` = 15, 15, 45, 100 in the parent class, indexed by level). A locked trait does nothing until it is unlocked; a locked alt-fire works one level lower (`UpdateTraitsSet`).
  9. **When "locked allowed" is on.** At most one result per weapon comes out locked. The draws run alt-fire, tier 1, 2, 3, 4. With T tiers reached, the alt-fire and tier 1 each get it with chance 1/T, tier 2 with 1/(T−1), tier 3 with 1/(T−2), tier 4 always, each only while no earlier draw came out locked. One exception: the first reached tier in which the profile has nothing unlocked always gets it, and then no other draw does (`TierToAllowLocked`, `m 10866`–`m 12007`).
  10. **Stat blocks.** As many points as the weapon level, each to a random block that is below 15.
- **Evidence beyond the code**, from saves the game wrote (`scripts/weapon.ts`, read-only):
  - `saves/Returnal_Save_File-77-1-0-1697894435`: a level-25 ShellCaster with types 67, 6, 38, 68 in slot 1, one from each of its four tiers, all unlocked; its alt-fire is type 16 at level 3 with goal 100, one above the profile's level 2; stat blocks 6 + 11 + 8 = 25.
  - `R09-1`, `R09-2`, `R09-3`: the level-15 starting pistol has an alt-fire and no trait; stat blocks sum to 15 each time (9+3+3, 6+6+3, 2+8+5).
  - `R07-2`: pistol Ricochet level 1 with goal 15 while the profile has it at level 0.
  - `R01-after` and `R02`, profiles without `AltFireUnlocked`: the pistol has no trait, no alt-fire, and all stat blocks at 0.
- **Not read:** the condition function of the co-op re-roll (`0x18053c140`); when the collect path creates a weapon itself (`0x1803c8dc0` → `0x1803c96f0`).
- **In game** (23 Dec 2026, the user's run with the mod SpeedrunKit 0.1.0 in the test folder `Saved_SRKTest`; `UE4SS.log` 01:11–01:14 UTC, read here). The mod logs each roll from its callback after `MulticastSetupWeaponForPlayer`, reading `TraitsRuntime`:
  - The starting Sidearm, "owned by BP_PlayerCharacter_C", rolled an alt-fire and no trait (twice, 19 s apart).
  - Five Spitmaw Blaster pickups spawned from the console rolled as they appeared, each "owned by BP_ColWpn_BionicShotgun_WithTraits_C", its pickup: two at weapon level 0 got an alt-fire and one trait, three at weapon level 15 got an alt-fire and three traits.
  - So the roll runs when the pickup appears and not when it is collected (step 1), the default weapon gets the alt-fire only, and the tier count is 1 at level 0 and 3 at level 15 (step 5).
  - Not shown: any level above 1 (every result was level 1), a locked result, the odds.
- **Status:** read in code; the tier count, goals, default-weapon rule and stat-block sum match game-written saves. **Confirmed in game** (23 Dec): when the roll runs, the default-weapon rule, and the tier count at weapon levels 0 and 15. The odds, the levels and the locked rule are not watched.
- **Reproduce:** `sh scripts/bp.sh BP_PlayerWeaponWithTraits.txt FindTraits` on the dump of that package (also `GiveWeightedRandomGrindableTrait`, `GetWeightedRandomTrait`, `GetWeightedRandomTraitLevel`, `GetGatedMaxLevel`, `HasAnyTraitUnlocked`); the gate values in `Gameplay/Data/DA_ProficiencySettings`.
- **Date:** 22 Dec 2026.

### RE-065

- **Question** (SpeedrunKit Q2): what are the trait type values, which assets hold the pools, and how does a type map to the names in the profile?
- **Answer:**
  - **`EGunTraitType`** is a user-defined enum with 83 entries, value 0 `NONE`. The value is the `Type` byte of a saved trait and what the bytecode compares (`GiveTrait(74, 1, 2, …)` is the forced `AltFire_HomingBarrage`). The full list is in [`weapon-traits.md`](weapon-traits.md). The enumerator's own name (`NewEnumerator79`) is not the value (74).
  - **Pools:** `TraitData/GunTraitSpawnDataTable`, one row per weapon class, looked up by the weapon's class name. Ten rows: Pistol, BionicShotgun, GooGun, KineticRifle, PinPointer, ShellCaster, PylonLauncher, RocketLauncher, DiscLauncher, CrystalGun. Each row has `AltFire` (the same 11 in every row), `Tier1` (3 entries) and `Tier2` to `Tier4` (2 each). Every entry is `Type`, `Chance` 1 and empty `LevelChances`. A weapon class without a row gets no traits (`BP_Player_MarksmanRifle_WithTraits` has none).
  - **Alt-fires:** `TraitData/AltFireDataTable`, 14 rows with `LockedUntilBiome` (in `weapon-traits.md`).
  - **Other values:** `Gameplay/Data/DA_ProficiencySettings` (the gates, maximum level 30, start level 15 for a start in Echoing Ruins); each weapon's own `WeaponTraitsData` (names, texts, icons), `StatBlocks` and `KillsToUnlockTraitLevel`.
  - **Names in the profile** (`GetTraitSaveId` of `BPL_PlayerWeaponUtils`): an alt-fire is `AltFire.<name>`, for example `AltFire.AltFire_Sniper`, shared by all weapons; any other trait is `<weapon class>.<name>`, for example `BP_Player_Pistol_WithTraits_C.Ricochet`. `<name>` is the enum entry's display name. These are the names in `WeaponTraits` of the profile's inventory data (`Name`, `UnlockedLevel`, `NextLevelProgress` in kills).
  - **`WeaponTraitsProgress`** is a second copy for display. The save game's native `CacheWeaponTraitsProgress` (`0x18052f3d0`) stores, under the weapon, the id with the weapon's name and the dot cut off the front, and the progress as kills divided by the goal. **The `None` entries are alt-fire progress:** an id `AltFire.…` is shorter than the weapon's name, so nothing is left of it.
- **Evidence beyond the code:** the profile of `R10-2` holds 90 such names, all `AltFire.AltFire_<x>` or `<one of the ten row names>.<a trait of that row>`. `R07-2`: type 2 with progress 6 of 15, inventory `…Pistol….Ricochet` 6 kills, `WeaponTraitsProgress` `Ricochet` 0.4. The ShellCaster save: `None` level 2 at 0.14, and `AltFire.AltFire_Sniper` level 2 with 14 kills, goal 100.
- **Status:** read in code; the mapping matches game-written saves.
- **Reproduce:** `python3 -I scripts/traits.py EGunTraitType.txt GunTraitSpawnDataTable.txt AltFireDataTable.txt` on the dumps; `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x18052f3d0 0x130`.
- **Date:** 22 Dec 2026.

### RE-066

- **Question** (SpeedrunKit Q3): what does the profile limit?
- **Answer:**
  - **A trait at level 0, or missing from the profile, cannot roll unlocked.** It is not a candidate at all unless that draw has "locked allowed" on, and then it comes at level 1, locked (RE-064 steps 6 to 9).
  - **`UnlockedLevel` caps the level:** a trait rolls at most at its unlocked level, or one above it as the weapon's one locked result, and never above what the weapon level allows.
  - **Alt-fires:** an alt-fire always counts as level 1 at least, so the pool is not limited by kills. It is limited by `LockedUntilBiome`: BreakShot and BeamGun (CrimsonDesert), TentacleGun (Swamp), Sniper and VerticalBlast (Citadel), WaveGun (UnderwaterRuins) and LandMine (IceComplex) join only once the profile has `AltFire.<name>` at level 1. `BPC_PlayerWeaponProgressManager` writes that when the biome is entered (`UnlockAltFireTraitGlobally`). BreakShot also needs the melee ability (`FilterTraitsByAltFireUnlocks`, `m 629`).
  - **Flags:** `AltFireUnlocked` (no traits at all without it) and `AltFireIntroduced` (HomingBarrage only without it).
  - **Proficiency** sets the weapon level, and with it the tier count and level caps.
  - **Unlocking** (`AdvanceTraitProgress`, on each kill with the weapon): every trait with a goal gains one kill in the profile; at the goal its `UnlockedLevel` rises by one. Native guard: only the player the weapon was set up for (`APlayerGun::CanAdvanceTraits`, `0x180566ac0`).
- **A weapon restored from a save is not rolled.** `SerializeWeaponData` rebuilds the traits from the saved `Type`, `Slot`, `Level`, `UnlockGoal` and `UnlockProgress`, sets the weapon level and stat blocks, and sets `TraitsFound` (`m 641`–`m 1774`). A saved trait the weapon class has no data for is dropped ("Save loading error: Couldn't find trait!").
- **Status:** read in code. Untested; nothing here goes into the editor before a test in game.
- **Date:** 22 Dec 2026.

### RE-067

- **Question** (SpeedrunKit Q6): what random source does the roll use, and would a forced layout seed or `-FixedSeed` repeat it?
- **Answer:** every draw in RE-064 is `RandomInteger` or `RandomFloat` of the engine's `KismetMathLibrary`. Both call the C runtime's `rand()` and scale it by 1/32767 (`Returnal-Engine` `0x180775940` and `0x180775790`, import `rand` at `0x180d9c100`). There is no `FRandomStream`, no seed property and no use of the weapon's `GetRandomSeed` in the trait code.
  - It is the same generator as the layout draw (RE-001), seeded once per launch (RE-003), and shared with everything else that calls `rand()`.
  - **A forced layout seed does not fix the traits.** It replaces the layout draw by a lookup (RE-005) and touches nothing else.
  - **`-FixedSeed`** fixes the start value only. The traits would repeat only if the same number of `rand()` calls came before each roll, which real-time play does not promise. **Hypothesis; untested.**
- **So** the same pickups with the same traits on every machine cannot come from a seed. It needs the traits to be set, not drawn (RE-068, RE-069).
- **Status:** read in code. Untested.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Engine-Win64-Shipping.dll" 0x180775940 0x50`.
- **Date:** 22 Dec 2026.

### RE-068

- **Question** (SpeedrunKit Q4, the part RE-060 and RE-062 left open): what do the trait switches do, and how is the debug spawner used?
- **Answer:**

  | Tweakable | Read in | Effect |
  |---|---|---|
  | `tourist__weapons__traits__disable_locked_traits` (bool) | `GetWeightedRandomTrait` `m 114`, `GiveTrait` `m 750` | every pool entry is a candidate whatever the profile says, and no trait comes out locked. The level cap still follows the profile, so a never-unlocked trait comes at level 1. The alt-fire list is filtered by biome before the draw, and the switch does not undo that (RE-077). |
  | `tourist__weapons__traits__force_trait_level` (int, -1 = off) | `GiveTrait` `m 204` | every trait and alt-fire given gets this level |
  | `tourist__weapons__traits__one_kill_level_up` (bool) | `GetTraitUnlockProgressGoalImpl` `m 279` | a locked trait's goal is 1 kill |
  | `tourist__weapons__stat_blocks__override_stat_blocks` (bool), `…stat_block_value_1`, `_2`, `_3` (int) | `FindTraits` `m 4900`, `m 6223` | the three stat blocks get these levels instead of random points |

  - The getter's `OutState` is `EHMQTweakableBPState` (0 `Success`, 1 `Failed`). All four readers go on in both states.
  - **`BPC_DebugWeaponSpawner`** is not part of the game state. Whoever wants it adds it: `TouristHelperLibrary.AddInstanceComponentFromClass(BPC_DebugWeaponSpawner_C, GameState)` (`BP_CheatManager.ApplyLoadout` `m 3105`). It holds `NextTraits`, `NextTraitLevels`, `NextTraitSlots`, `NextStatBlockLevels` and `NextOnlyAllowAltFire`, with `AddTrait(Type, Level, Slot)`, `Clear()` and `ClearTraits()`.
  - **How a weapon uses it** (`FindTraits` `m 129`–`m 1151`, `m 2503`–`m 3636`), before anything else and before the `AltFireUnlocked` gate:
    - `NextOnlyAllowAltFire`: this weapon gets no tier traits; the switch turns itself off.
    - one or more `NextTraits`: the weapon gets exactly those, each by `GiveTrait(Type, max(Level, 1), Slot, locked if Level ≤ 0)`, and no roll. Then `ClearTraits()`. **Used once, by the next weapon that sets itself up.**
    - `NextStatBlockLevels`: copied to the stat blocks in order, then cleared.
  - `GiveTrait` needs trait data for the type: an alt-fire must have a row in `AltFireDataTable`, any other type an entry in that weapon's `WeaponTraitsData`. Otherwise the trait is dropped.
  - In this path `TraitsFound` stays false. Should the same weapon be set up a second time, it would then roll on top. Collecting the pickup does not set it up again (RE-064); `HandleDeserialize` does, and is not followed further.
- **Status:** read in code. The getter and setter calls work from a mod (SpeedrunKit 0.1.0, 23 Dec: its report, and no roll in the log read here came out locked with `disable_locked_traits` set for the roll). What each switch does is not isolated in a test, and the debug spawner is untested.
- **Date:** 22 Dec 2026.

### RE-069

- **Question** (SpeedrunKit Q5): where could a small Lua mod act, and which properties hold the result?
- **Answer:**
  - **Path:** the pickup begins play and asks for its weapon (`AServerRelay.ServerTrySpawnWeaponObject`, reflected) → `AWeaponCollectible::SpawnWeaponObjectForPlayer` (native) → `SetupWeaponForPlayer(Player)` (event, reflected) → `FindTraits(Player)` → per draw `GiveWeightedRandomGrindableTrait(Traits, LevelGates, AltFire, AllowLocked, Player)` → `GetWeightedRandomTrait`, `GetWeightedRandomTraitLevel` → `GiveTrait(Trait, Level, Slot, Locked, Player)` → `UpdateTraitsSet()`. All but the first are Blueprint functions of `BP_PlayerWeaponWithTraits_C`.
  - **Properties on the weapon actor** (the same object on the pickup and in the hand; the pickup holds it in `WeaponObject`):
    - `TraitsRuntime`: array of `GunTrait_RunTimeData` (`TraitType`, `Slot`, `IsNew`, `Level`, `UnlockGoal`, `UnlockProgress`, texts, icon). Replicated; `OnRep_TraitsRuntime` calls `UpdateTraitsSet`.
    - `TraitsSet`: map of trait type to level, the traits in effect; pushed into the firing scripts by `UpdateTraitsSet`.
    - `WeaponProficiencyLevel`, `StatBlocks`, `ReplicatedStatBlockLevels`, `TraitsFound`.
  - **Routes, least change first. All hypotheses until run in game:**
    1. **Set the next weapon's traits with the game's own override** (RE-068): add `BPC_DebugWeaponSpawner_C` to the game state once, call `ClearTraits()`, and call `AddTrait` before the weapon sets itself up, which is when its pickup appears (RE-064). The place to do it is before the native `MulticastSetupWeaponForPlayer`, where `self` is the weapon and its class is known (RE-074). `FindTraits` itself is a Blueprint function; SpeedrunKit reports from UE4SS's documentation that a hook on a Blueprint function only runs after it. No roll happens, so the result does not depend on the profile, the seed or the machine.
    2. **Open the pools:** `SetTweakableValueBool('tourist__weapons__traits__disable_locked_traits', true)`, optionally `force_trait_level`. One call, but the draw stays random.
    3. **Change the odds in data:** `Chance` 0 removes an entry (the draw needs `Chance > 0`), other values weight it; the draw stays random. Either a patch pak with an edited `GunTraitSpawnDataTable` (no code; a patch pak overriding a shipped file is confirmed in game for other files only, RE-039), or an edit of the loaded table in memory (SpeedrunKit reports that UE4SS 4.0.0 can; the rows are read at every roll, RE-074). The daily challenge reads the same table (RE-074).
  - The names all of this needs are in RE-073.
- **Status:** the path and properties are read in code. Route 3 with the in-memory edit is **confirmed in game** (SpeedrunKit 0.1.0, 23 Dec, RE-074): the mod writes the weapon's row before `MulticastSetupWeaponForPlayer` and puts it back after. Routes 1 and 2 and the patch pak are hypotheses.
- **Date:** 22 Dec 2026.

### RE-070

- **Question:** what is `WBP_MainMenu`, the screen the developer boot menu's main-menu button pushes (RE-059)?
- **Answer** (`UI/MainMenu/WBP_MainMenu`): a developer level list. Each button shows a loading screen and opens a map by name.
  - **Per button, with the real widget-to-handler bindings: RE-075 and [`developer-menus.md`](developer-menus.md).** The list below was keyed by handler names, some of which are older than the buttons they serve.
  - **Maps that are in the paks:** House 1 to 6 (`AF_House_01` with `HouseEnabled=1?HouseConditions=1?HouseIndex=<n>`), `Social_Empty_Sandbox`, `CD_BossRoom_03`, `NM_Theia_00`, `Shelter_IceComplex_AngenContent`, and back to `Boot`.
  - **Maps that are not shipped,** so those buttons cannot work: every other `Shelter_*` map (`Shelter_AlienForest`, `Shelter_Swamp`, `Shelter_Citadel`, `Shelter_CrimsonCity`, `Shelter_SingleLevel`, `Shelter_SpawnAllRooms`, …), `AF_VisualTarget`, `GrassBox`, `vfx_test_level`, `vfx_showcase_03`, `EmptySandbox_AllCollectibles`, `EmptySandbox_Multiplayer`, `PlayerAbilityTest`, `CI_WeaponShowcase`, `TheGuardian_Prototype`, `Swamp_Boss_Arena`, `Underwater_VisualTarget`. The level and biome boxes (`GetLevelList`, `SingleLevelName`, `SingleLevelBiome`) and the two boss buttons that go through `Shelter_SingleLevel` depend on it too.
  - **Buttons that write the profile:** `Button_ResetSave` calls `ResetSaveGame` and `StoreSaveGame` at once, with no question (`m 28593`). The House buttons set `HouseComplete01` up to the house before the chosen one and clear the rest (`SetupHouseFlags`). `Button_CDDemo` sets the flag `CDDemo`.
  - **Others:** options opens `WBP_DebugSettingsMenu`; clipboard calls `DebugImportMapFromClipboard`; a text box opens whatever address is typed (`OpenLevel`); credits.
- **On screen** (22 Dec 2026, layout-newgame §I, [screenshot](../layout-newgame/bootmenu/debug-start-menu.webp)): the boot menu's "Debug Start Menu" button opens it. Shown: Act 1 (Alien Forest, Crimson Desert, Citadel), Act 2 (Swamp, Ice Complex, Underwater), Fog Boss, Citadel Boss, Reaper Boss, Guardian Prototype, Theia Prototype, Musician Boss, House 1 to 6, and a row with Reset Save Game, Start from Clipboard, VFX Test Level, VFX Showcase 2, Crimson Desert Combat, Citadel Time Travel, Alienforest Combat Testing, Collectibles Testing, Social Sandbox, Join Game (`127.0.0.1`), Multiplayer test, Settings, Player Abilities Test, Weapon Showcase, April Demo, Play Single Room (two drop-downs), Mural Test, CD Demo, Credits. These are the buttons read above.
- **Status:** the screen and its buttons are **confirmed in game**; what each button does is read in code, untested. Not to be pressed on a live profile: one button wipes it.
- **Date:** 22 Dec 2026; on-screen check added 23 Dec.

### RE-071

- **Question:** where does the game read the demo or kiosk mode, and what does it change? (The user set it from the console before and saw nothing.)
- **Answer:** the mode is the console variable `Tourist.SKUModeOverride` (0 normal, 1 demo, 2 kiosk; flags 0, so settable). `IsDemoMode` is "the variable is 1" (`0x180508be0`) and `IsKioskMode` is "the variable is 2" (`0x180509520`); both read it at every call. Most readers ask once, when an actor or a level begins play, so a value set in the middle of a run shows nothing until such an actor is created.
  - **Blueprints that ask** (a search of every unpacked package for the four function names):

    | Package | Asks | What changes |
    |---|---|---|
    | `Gameplay/Collectibles/Health/BP_ColHP` | kiosk, at begin play | the health pickup turns off its discoverable component (`m 1277`) |
    | `Gameplay/Environment/Story/BP_Xenoglyph` | demo | the xenoglyph destroys itself, as it does in challenge mode (`m 2089`) |
    | `Gameplay/LevelDesign/BP_MistElevatorNode` | demo, at begin play | sets the profile flag `MistIntroduced` (`m 1314`) |
    | `Maps/AlienForest/MainPath/ForestConnectors/AF_ForestConnector_01`, `_02` | demo | the crystal lizard is always removed; otherwise it stays in about 6 of 101 cases (`m 51`) |
    | `Maps/AlienForest/SharedSpecials/AF_Start_03` | demo | skips the start room's "initial health decrease" (`m 1683`) |
    | `Maps/CrimsonDesert/MainPath/Start/CameraSequence/BP_CameraSequence` | demo | the camera sequence runs; otherwise the actor destroys itself (`m 10`) |
    | `Maps/Generators/BP_AngenLevelGen_CrimsonDesert_TE` | demo or kiosk | the live generator stops two of its steps early (`m 2619`, `m 849`); layouts normally come from the cache, so this needs live generation |
    | `UI/BootMenu/WBP_BootMenu` | trial, developer | RE-015: both always false |

  - **Native code that asks:** `ASocialLobbyDevice::OnWantsFocus` and `ShouldBeInactive` (demo); the restart function of RE-017 (`0x180513b30`); and six reflected functions that read the variable directly (named through their thunks, read 23 Dec):

    | Function | With the variable not 0 |
    |---|---|
    | `IsNormalMode()` (`0x180509570`) | false. Native callers: `USocialGhostRecorderComponent::BeginPlay`, the social manager's tick, `UPauseMenu::ExitToMainMenu`, the end of a transition screen; and the nine Blueprints below |
    | `GetTutorialFlag(Name)` (`0x180501080`) | always true, so every tutorial counts as seen |
    | `SetTutorialFlag(Name)` (`0x1805159b0`) | does nothing, so no tutorial flag is written |
    | `OnceTutorialFlag(Name)` (`0x18050f330`) | reports "already set" and writes nothing |
    | `GetSecondsSinceTutorialFlag(Name)` (`0x1805003e0`) | -1 |
    | `GetSKUTags()` (`0x1804ffa60`) | a set of names: `NonNormalMode` plus `DemoMode` (1) or `KioskMode` (2); `NormalMode` for 0; `Beta` under a further test (not read). One native caller (`0x1804f9d10`), no package |

  - **Nine Blueprints ask `IsNormalMode`** (the first search did not include that name; `AF_Start_03` is also in the table above, so sixteen packages ask in all):

    | Package | In demo or kiosk mode |
    |---|---|
    | `UI/SystemMenu/WBP_SystemMenu` `CanRestartCycle` (`m 50`) | Restart Cycle is not available |
    | `UI/PauseMenu/WBP_PauseMenu` (`m 1525`, `m 2738`) | every pause-menu tab but the first is removed |
    | `Maps/AlienForest/SharedSpecials/Setpieces/AF_house_01` `IsHouseEnabled` (`m 35`, `m 173`) | the house is open only if the map was opened with the URL option `HouseEnabled=1` (`GetIntOption` on the game mode's options); normally the house manager decides |
    | `Gameplay/Game/BPC_GameTransitionScreen` `SelectMedia` (`m 1858`) | the forest intro media instead of the first-death media |
    | `Gameplay/Doors/BP_AlienForestDoorAltfire` (`m 699`) | the alt-fire tutorial widget loads whatever the tutorial flag says |
    | `Gameplay/LevelDesign/BP_CavernWallBlockPieceMelee` (`m 53`, `m 860`) | the melee wall skips its tutorial-flag test |
    | `Cinematics/BP_AFSWCinematicSelector` `PlayAFShipIntro` (`m 168`), `Maps/AlienForest/SharedSpecials/AF_Start_03` (`m 691`) | the first-play branches are skipped |
    | `Gameplay/Collectibles/Currency/BP_ColCur_Small` (`m 774`, `m 2921`) | the small obolite pickup skips its auto-collect branch |
- **To test it,** the variable has to be set before the level loads. The route that is confirmed in game for another variable is a line under `[ConsoleVariables]` in the user `Engine.ini` (RE-004); for this variable it is a hypothesis. A run in demo mode can wipe the profile on a manual restart (RE-017), so only with `-saveddirsuffix=` (RE-019) or a backed-up save folder.
- **Status:** read in code. Untested.
- **Reproduce:** `/usr/bin/grep -rl --include='*.uasset' --include='*.umap' -E 'IsDemoMode|IsKioskMode|IsTrialMode|IsBetaBuild|IsNormalMode|GetSKUTags' .` in the unpacked tree; `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x180508be0 0x50`.
- **Date:** 23 Dec 2026.

### RE-072

- **Question** (SpeedrunKit F5): what are the weapons, traits and alt-fires called in game, and what do their descriptions say?
- **Answer:** [`weapon-traits-names.md`](weapon-traits-names.md): for each of the ten weapons its in-game name, and for every tier entry the type value, the developers' enum name, the in-game name and the description; then the 14 alt-fires.
  - The enum names are developers' labels and often do not match. The same type has a different name on each weapon: type 21 `Payload` is "Acid Clouds" on the Spitmaw Blaster, "Payload Rounds" on the Tachyomatic Carbine, "Thermite Rockets" on the Thermogenic Launcher and "Shattering Discs" on the Coilspine Shredder. So a rule has to name the weapon and the type together.
  - Where the text comes from: each weapon class has its own `WeaponTraitsData` (type → name, description, icon). A text is a namespace and key, such as `Weapons.PistolTraits` / `HomingRocket.Name`, and the game shows the entry of `Localization/Game/en/Game.locres` for it. The weapon's own name is on its pickup class (`Gameplay/Collectibles/Weapons/BP_ColWpn_<Weapon>_WithTraits`, `DisplayName`).
  - One name and one description per trait, nothing per level.
  - Three alt-fire rows have no localisation entry and are in no pool: `AltFire_CriticalShot_DEPRECATED`, `AltFire_BugGun`, `AltFire_CurvingShots`.
  - `en-US` changes none of these texts; `en-GB` changes 5.
- **Evidence beyond the code:** none taken in game here. The names are the shipped English texts; the user knows them from play and can check the file at a glance.
- **Status:** read in the game's data.
- **Reproduce:** `node uasset-re.mjs PACKAGE.uasset --json OUT.json --quiet` for the packages `scripts/trait-names.py` lists, then `python3 -I scripts/trait-names.py JSON_DIR .../Localization/Game`. `uasset-re.mjs` is this session's copy of the asset reader with one fix: a map keyed by an enum byte, which is how `WeaponTraitsData` is stored.
- **Date:** 23 Dec 2026.

### RE-073

- **Question** (SpeedrunKit F1, F4, F6): what exactly must a Lua mod spell?
- **Answer:** all read from the packages and the DLL's reflection data. A Blueprint struct's members carry a number and a GUID; these are the full names.
  - **The trait table:** `/Game/Gameplay/PlayerWeapons/TraitData/GunTraitSpawnDataTable.GunTraitSpawnDataTable`. Row names are the weapon class names (`BP_Player_Pistol_WithTraits_C`, and so on, as in `weapon-traits-names.md`).
  - **Row struct** `/Game/Gameplay/PlayerWeapons/TraitData/GunTraitSpawnDataCollection.GunTraitSpawnDataCollection`, five arrays of the entry struct:
    - `AltFire_54_E5FC4CA44A9A1C1F2479A3993B2BCB2D`
    - `Tier1_60_2B91BA78473475FC7DDF28A28DCF51F9`
    - `Tier2_61_A065DCD74178C53C12DB08932F3CE03B`
    - `Tier3_62_C1E698914E58844FA60019AE38E25F0F`
    - `Tier4_63_7E7108A14440B92E3D548B87598E0EB7`
  - **Entry struct** `/Game/Gameplay/PlayerWeapons/TraitData/GunTraitSpawnData.GunTraitSpawnData`:
    - `Type_29_2B91BA78473475FC7DDF28A28DCF51F9` (byte, `EGunTraitType`)
    - `Chance_30_5B4338324767B2AE38D7448AF4982353` (float)
    - `LevelChances_34_0789A50A4C7C7395C5E218807B3EF1B4` (array of float)
  - **The alt-fire table:** `/Game/Gameplay/PlayerWeapons/TraitData/AltFireDataTable.AltFireDataTable`, rows of `GunTraitData`: `TraitType_13_2B91BA78473475FC7DDF28A28DCF51F9`, `DisplayName_8_6CA96A0C40A9ADFFD28580ADC65FA8E6`, `DisplayDescription_10_9090DC394BAFBC73179222B8EBCAE0F0`, `DisplayIcon2D_27_9F744F9F4B84F83F15AD31874DB27BD9`, `LockedUntilBiome_34_AF082E7242AEE30E3A0F3288300039CA`.
  - **The result on a weapon** (`BP_PlayerWeaponWithTraits_C`): `TraitsRuntime`, an array of `/Game/Gameplay/PlayerWeapons/TraitData/GunTrait_RunTimeData.GunTrait_RunTimeData`:
    - `TraitType_7_998D77C74288F868908BB094AC1CCB1A` (byte)
    - `Slot_15_DB6BB1F34B25472F20A608947CA61696` (byte, `EGunTraitSlot`)
    - `IsNew_23_A470BDEB4197191028BFCF97A175167C` (bool)
    - `Level_10_D9E7A39B447E7DE780005CACAD5C037A` (int)
    - `UnlockGoal_36_4F22F7454D7CC9107555F6888A15AFDB` (int; above 0 means locked)
    - `UnlockProgress_37_6E4F6CD44F1D0BEC63F798B250115592` (int)
    - `DisplayName_29_79C475EE465D9F66B418BF919B640214`, `DisplayDescription_31_90AC7387409AACD52B6F76B1C3490108` (text), `DisplayIcon2D_35_0CD978A746D4BC67BFEACD8DCD95C942`
    - Also on the weapon: `TraitsSet` (map of type to level, the traits in effect), `WeaponProficiencyLevel` (int), `StatBlocks`, `TraitsFound` (bool), and the native `HasBeenSetupForPlayer`.
  - **From the player to the weapon** (`/Script/Returnal.PlayerCharacter`): `GetSelectedGun()` returns the gun in hand; `GetCurrentWeapon(InCategory)` takes `EWeaponCategory` (`MainWeapon`, `MeleeWeapon`, `SuperWeapon`); the properties behind them are `CurrentGun`, `CurrentMeleeWeapon`, `CurrentSuperWeapon`. The player: `/Script/Returnal.TouristGameplayStatics:GetLocalPlayerCharacter(WorldContextObject, PlayerIndex)`. On a pickup (`/Script/Returnal.WeaponCollectible`): `WeaponObject`, `WeaponClass`, `SpawnProfile`.
  - **Tweakables:** class `/Script/Returnal.HMQTweakableBlueprintLibrary`, default object `/Script/Returnal.Default__HMQTweakableBlueprintLibrary`. Static functions:
    - `SetTweakableValueBool(TweakableName: FName, NewValue: bool, OutState: out EHMQTweakableBPState) → bool`
    - `GetTweakableValueBool(TweakableName: FName, DefaultValue: bool, OutState: out EHMQTweakableBPState) → bool`
    - `SetTweakableValueInt(TweakableName: FName, NewValue: int32, OutState: out EHMQTweakableBPState) → int32`
    - `GetTweakableValueInt(TweakableName: FName, DefaultValue: int32, OutState: out EHMQTweakableBPState) → int32`
    - The name is an `FName`. `OutState` is an out parameter after the value: 0 `Success`, 1 `Failed`. The reflection data also lists a byte called `UnderlyingType` before `OutState`; it is the enum property's inner byte, not a parameter (the Blueprint calls pass three arguments).
  - **The debug spawner** (RE-068): class `/Game/Gameplay/PlayerWeapons/BPC_DebugWeaponSpawner.BPC_DebugWeaponSpawner_C`; add it with `/Script/Returnal.TouristHelperLibrary:AddInstanceComponentFromClass(Class, TargetActor) → component`, target the game state; then `ClearTraits()`, `AddTrait(TraitType: byte, Level: int, TraitSlot: byte)`, `Clear()`, `GetNumTraits(out Num)`; properties `NextTraits`, `NextTraitLevels`, `NextTraitSlots`, `NextStatBlockLevels`, `NextOnlyAllowAltFire`.
- **Status:** read in code. **Used in game** by SpeedrunKit 0.1.0 (23 Dec): its source spells the table path, the row and entry members, `UnlockGoal` and the tweakable library's calls as here, and its log (`UE4SS.log` 01:11–01:14 UTC, read here) shows the hook registered, the rules loaded with 0 warnings and each roll read back from `TraitsRuntime` by name. The names it does not use are not tried.
- **Date:** 23 Dec 2026.

### RE-074

- **Question** (SpeedrunKit F2, F3): when is the trait table read, and where can a mod act before a roll?
- **Answer:**
  - **The table is read at every roll, with no cache.** `FindTraits` calls `GetDataTableRowFromName(GunTraitSpawnDataTable, <weapon class name>, OutRow)` each time (`m 1701`); the row is copied into a local and the draws read that copy. So a change to a row in memory applies from the next roll.
  - **It is loaded with the weapon class, not at the first roll.** The table is a hard import of `BP_PlayerWeaponWithTraits` (as are `AltFireDataTable` and the debug spawner class), so it exists whenever any weapon class is loaded. Whether that is already true on the boot screen is not read: a mod should look the table up when it first needs it, not at start-up.
  - **Three other readers of the same rows (when the challenge reads them: RE-076):** `WBP_DataBankCollectibleDetails.FindTraitTier` (the databank page), `WBP_MegaDebugWeaponSpawner`, and **`BP_SocialChallengeManager.GenerateLoadout`, which builds the daily challenge's weapon from the same tiers** with a seeded stream. An edited table would change challenge loadouts too. The project rule is to leave challenge submissions alone, so a table edit must not be active in challenge mode.
  - **Reflected native functions before the roll** (each has an exec thunk, so it is a real `UFunction`):
    - `/Script/Returnal.PlayerWeapon:MulticastSetupWeaponForPlayer(Player)`: `Native`, `Event`, `NetMulticast`. Every set-up goes through it: the pickup path and the weapon created straight on the player (RE-064). Its implementation calls `SetupWeaponForPlayer`, whose Blueprint side is `FindTraits`. `self` is the weapon, so its class is known, and its owner is the pickup. **This is the one point that sits before every roll.**
    - `/Script/Returnal.ServerRelay:ServerTrySpawnWeaponObject(WeaponCollectible, DiscoveredPlayer)`: `Native`, `Event`, `NetServer`. Earlier still, for pickups only: the weapon actor does not exist yet, the pickup's `WeaponClass` and `SpawnProfile` do.
    - `/Script/Returnal.PlayerWeapon:SetupWeaponForPlayer(Player)` is `Native` and `BlueprintEvent`; the weapon Blueprint overrides it, so what runs is a Blueprint function.
    - `AWeaponCollectible::SpawnWeaponObjectForPlayer` and `TrySpawnWeaponObject` are plain C++ with no reflection: not hookable by name.
  - **A pickup creates its weapon when it appears**, not when it is collected (RE-064, step 1).
- **Three cautions for a mod:**
  1. **Call `ClearTraits()` once after adding the debug spawner.** Its class defaults hold one stray element in `NextTraitLevels` (0) and in `NextTraitSlots` (slot 0) and none in `NextTraits`. Without the clear, the first `AddTrait` list is read one place off: each entry takes the level and slot of the entry before it, and the first takes level 0 and slot 0. An entry read with the wrong slot is dropped, because an alt-fire's data is looked up in the alt-fire table and a trait's on the weapon (`FindTraitData`). After a weapon has used the list it clears all three arrays, so only the first use needs it. The developers' own spawner calls `Clear()` first (RE-062).
  2. **`Chance` 0 can leave a tier empty.** A draw only picks among entries the profile has unlocked, unless that draw has "locked allowed" on. If every unlocked entry of a tier has `Chance` 0, the tier gives no trait at all (RE-064 step 6).
  3. **Levels still follow the profile** with a table edit or `disable_locked_traits`. Only the debug spawner and `force_trait_level` set a level.
- **Status:** read in code. **Confirmed in game** (23 Dec 2026, the user's run with the mod SpeedrunKit 0.1.0 in the test folder `Saved_SRKTest`; `UE4SS.log` 01:11–01:14 UTC, read here): a hook on `/Script/Returnal.PlayerWeapon:MulticastSetupWeaponForPlayer` registers, and all seven logged rolls came through it. The mod edits the weapon's row only inside that call, and the rolls followed the edit: five of five Spitmaw Blasters got Slug Shot with Horizontal Barrage, and three of three at level 15 got Explosive Spit in tier 2. So the table is read at the roll. Untested: the challenge reading the table, the debug spawner, the cautions.
- **Reproduce:** `sh scripts/bp.sh BP_PlayerWeaponWithTraits.txt FindTraits`; the import table of that package; `functions.json` of `../cut-content/scripts/functions.ts` for the flags and parameters.
- **Date:** 23 Dec 2026.

### RE-075

- **Question** (layout-newgame, for the user): what does each button of the two developer menus call, what does it write, and does its map ship?
- **Answer:** [`developer-menus.md`](developer-menus.md), one row per button: the widget and event, the calls with their arguments, the flags written, whether the map is in the paks, and (since 23 Dec) every button read through to its effect, with the one launch still needed. The main points:
  1. **Boot menu biome buttons are the launch option.** Each runs `DebugBootBiome(<biome>)`, the function `-BootBiome=` runs (RE-012): flags, `SetRestartBiomeConfig`, then `LaunchBiome(config, false, true)`, which resets proficiency, gives the default weapons and calls `EnterBiome_Async(config, 2, 'None')`. Swamp writes the full set of RE-013; **Ice Complex and Underwater Ruins write `SwampMode` only** and set the restart biome to Swamp.
  2. **The Debug Start Menu's "Act" buttons are not that.** Every map button there does `OpenLevel(<map>, true, "listen")` on a map by name, with no biome, generator or flag. Its Swamp, Underwater and Citadel Time Travel maps do not ship. Six targets do: `Shelter_IceComplex_AngenContent`, `CD_BossRoom_03`, `NM_Theia_00`, `AF_House_01` (House 1 to 6), `Social_Empty_Sandbox` and `Boot`.
  3. **Start from Clipboard parses nothing.** `DebugImportMapFromClipboard` is empty in this build: its thunk (`0x18065d280`) calls a bare `ret` (`0x180088090`), as do 16 other debug functions, among them `DebugExportMapToClipboard`, `DebugSpawnCollectible` and `DebugSpawnEnemy`. The button leaves a loading screen up.
  4. **Play Single Room cannot work.** Its first box lists every map under `/Game/Maps` (`GetLevelList`), its second the biome numbers. The button stores both in the game instance and opens `Shelter_SingleLevel`, which does not ship; the only reader of the two values is the generator `BP_AngenLevelGen_TechDebug`, used by no shipped map. It lists maps, not room variants.
  5. **House 1 to 6** write `HouseComplete01`…`06` (set below the chosen house, cleared from it up) and open the house map with `HouseEnabled=1?HouseConditions=1?HouseIndex=<n>`. Fog Boss and Citadel Boss go through `Shelter_SingleLevel` and cannot work; Reaper Boss and Theia Prototype open shipped maps directly.
  6. **Benchmark** is the game's regular PC benchmark (`BenchmarkManager.StartBenchmark`, map `AF_Benchmark_Boot`). The result screen can export a dated `.csv` to `<Documents>/My Games/Returnal/BenchmarkResults/` (`FPaths::BenchmarkResultsDir`, Core `0x1801a2620`).
  7. **Disable OLG** is `HMQ.LevelGenCacheEnabled`, sent before each biome button. The **Phase 2 and Phase 3** buttons turn the cache off themselves; the `-TTBoot=` option does not. **Timeless Tower** is itself a button: phase 1. **Resume** without valid suspend data starts a new cycle.
  8. **Reset Save Game** is the only button that resets the profile, keeping settings (`ResetSaveGame(self, false)`). That matches the test profile's end state of 22 Dec.
- **Correction to RE-070:** its list was keyed by handler function names, and several handlers carry an older widget name (the handler named `Button_Overgrown` belongs to the button labelled "Swamp"). The catalogue uses the class's real bindings; the maps and the warnings in RE-070 stand.
- **In game** (22–23 Dec 2026, the layout session's `devmenu` runs, checked here in their saves and logs):
  - Swamp (run 1) and Timeless Tower (run 2) did what the rows say: the Swamp button wrote exactly the flags of `-BootBiome=Swamp` and arrived with a valid suspended cycle; the Timeless Tower button loaded biome 13 with layout `TimelessTower_Phase1_C/00/x0x/645814981`, the phase 1 that RE-014 had open.
  - Reaper Boss (run 3) and Theia Prototype (run 4) opened their maps in boot mode 0 with no biome, as read. **But the profile gained 16 and 45 flags, which my reading of the buttons did not predict.** The buttons write none; the boss in the opened map does. Read after the runs: every `BP_BossBase` that finds itself in boot mode 0 calls the cheat manager's `ApplyLoadout` with its own `PlayerLoadout` (`m 6488` → `ApplyPlayerPreset`). The base loadout clears all gameplay flags first (`ClearAllGameplayFlags`, `SaveGame.ClearAllFlags()`), then sets its flag list and the eight flags of `UTouristSaveGame::SetAllTutorialFlag` (the list at `0x180e83a60`), and gives a weapon, items and Clarity. The numbers fit: Reaper's loadout has the base list of 12 flags plus 4 tutorial flags not in it; Theia's is the Citadel loadout with 21, plus the same 4, plus the discovery and collected flags of the items it gives.
  - Ice Complex of the Debug Start Menu (run 5) **crashed** about 2 s into the load: access violation reading `0xf0`. The report's stack is `ALevelGenBaseActor::OnAssetsLoaded` (`0x18035d180`) → `ActivateStreamingBehavior` (`0x18033ca90`) → `ALevelGenRoomStreamingActor::Setup` (`0x1803688f0`) → `SetupLevelChunk` (`0x180368f60`), which at `0x18036967a`–`0x180369693` takes a pointer from the biome manager (`+0x180`, the current biome's config, next to the current biome at `+0x170`) and copies the string at its `+0xf0`, the config's `LevelLODSuffix` (RE-095). With no biome entered that pointer is null, and the read lands on `0xf0`. The same kind of fault as Debug_Minimal (RE-014): a developer path that assumes a biome is set up.
  - House 1 (run 6) opened the house map in boot mode 0; the only flag gained was `A1_AF_135_HouseA`.
  - So on a real profile these two buttons would wipe the story flags. The runs were in `Saved_RETest`; the live save and Steam's stats file did not change. The Theia run moved an achievement counter in that test profile (`GainClarity`).
- **Read on 23 Dec:** why Resume showed (RE-089); what a missing map does (RE-088: no fall back inside the map loader, but the game's disconnect handling, which loads the boot map again); what Reset Save Game resets (RE-090); where the Benchmark button returns (RE-091); the debug settings' dead controls (RE-087).
- **Status:** read in code; six buttons run in game (22–23 Dec). Three did what the rows said (Swamp, Timeless Tower, House 1); two had an effect the first reading missed and the second explains (Reaper Boss, Theia Prototype); one crashed, and the crash is read (Ice Complex). The other buttons are not tested; all are read to their effect.
- **Reproduce:** `python3 -I scripts/bp-trace.py WBP_MainMenu.txt` and `… WBP_BootMenu.txt` on the dumps; the bindings are the `ComponentDelegateBinding` export in the reader's JSON output.
- **Date:** 23 Dec 2026.

### RE-076

- **Question** (SpeedrunKit F7): how can a mod tell that a daily challenge is starting or running, before the challenge reads the trait table? Does the Tower read the table?
- **Answer:**
  - **The challenge reads the table earlier than its start.** `GenerateLoadout(Seed)` is a Blueprint event raised from native `USocialChallengeManager::GenerateStateFromSeed` (`0x18045ebd0`), and that runs in `RefreshChallengeStates` (`0x1804712c0`) for every active challenge of the social config. `RefreshChallengeStates` is called from `OnConnected` (when the game connects to its servers), from `RequestRefresh`, from the manager's tick when a challenge period begins, and from two debug paths. The loadout is then kept in the challenge state; `StartChallenge` applies it. **So a table edit that is in memory at a refresh ends up in the loadout, however early the mod restores at the start.**
  - **What a mod can ask or hook** (all reflected, native):
    - `/Script/Returnal.TouristGameplayStatics:IsChallengeMode(WorldContextObject) → bool`, static.
    - `/Script/Returnal.SocialChallengeManager:IsChallengeModeActive() → bool` (an active challenge game mode, or a start in progress).
    - `/Script/Returnal.SocialChallengeManager:StartChallenge(Challenge, bDoScreenFade)`, `:OnConnected()`, `:RequestRefresh()`.
    - `/Script/Returnal.TouristSocialManager:IsConnectedToServers() → bool`.
    - The challenge manager always exists (the boot screen reads it on every launch), so its creation says nothing.
  - **The Tower:** nothing Tower-specific reads the table. The table has four readers in all: every weapon's own roll (`FindTraits`), the challenge loadout, the databank page and the developers' spawner. Tower weapons are ordinary weapons, so their rolls read it like any other. The Tower is a scored mode (the menu text `TimelessTower.ScoreMenuTitle`; the classes `TimelessTowerManager` and `TimelessTowerPlayMode`, next to `TouristArcadeManager` with its ranking and score-submission queries); how and where it submits is not read, so treat it as ranked. Reflected: `/Script/Returnal.TimelessTowerManager:BeginTimelessTower`, `:EndTimelessTower`, `:GetPhase`; the biome is `TimelessTower` (13) or `TimelessTower_Open` (14) from `BiomeManager.GetCurrentBiome()`.
- **What follows for a mod** (a recommendation from the code, untested): do not keep the table edited. Change the chances only inside a roll, in the callback before `MulticastSetupWeaponForPlayer` (RE-074), and put them back in the callback after it. The roll is synchronous, so a refresh can never see the edited table. Skip the change when `IsChallengeMode` is true or the biome is the Tower. The same holds for the trait tweakables.
- **Not read:** whether a challenge can be listed or started with Steam offline (the list comes from the social config, which was not followed); where the Tower submits its score.
- **Status:** read in code. Untested.
- **Reproduce:** `python3 -I scripts/xref.py returnal.asm 0x1804712c0`; `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x180466020 0x20`.
- **Date:** 23 Dec 2026.

### RE-077

- **Question** (SpeedrunKit F8): with `tourist__weapons__traits__disable_locked_traits` on, does the alt-fire draw still leave out the alt-fires whose biome has not been entered?
- **Answer: yes. The switch does not widen the alt-fire draw.**
  - **The filter runs first, and nothing switches it off.** `FindTraits` calls `FilterTraitsByAltFireUnlocks(Player, row.AltFire)` and draws from its result (`m 7852`, `m 8176`). The only condition on that branch is the flag `AltFireIntroduced` (`m 7804`). It is the filter's only call in the game's packages.
  - **The filter reads no tweakable** (`m 0`–`m 1408`). An entry stays if its `AltFireDataTable` row has `LockedUntilBiome` `NoBiome`, or if the profile has it at `UnlockedLevel` 1 or more (`m 516`, `m 1029`–`m 1300`). BreakShot also needs the melee ability (`m 629`–`m 781`). An entry with no row in `AltFireDataTable` is dropped (`m 506`).
  - **The switch is read in two places only:** `GetWeightedRandomTrait` (`m 114`), where it makes every entry of the list it is given a candidate (`m 536`–`m 612`), and `GiveTrait` (`m 750`), where it removes the lock (`m 884`–`m 951`). No native code reads it (RE-060).
  - **For the alt-fire the first of these changes nothing.** `GiveWeightedRandomGrindableTrait` passes "locked allowed" to the draw as `AltFire OR AllowLocked` (`m 0`–`m 38`), and the alt-fire call has `AltFire` true (`m 8176`). So every entry of the filtered list is a candidate with the switch on or off.
  - **So until another biome is entered, the candidates are the four `NoBiome` alt-fires of the pools:** Grenade (11), Lightning (12), HomingBarrage (74) and HorizontalBlast (75); in game Blast Shell, Shockstream, Trackerswarm and Horizontal Barrage (RE-072).
  - **When the others join.** `BPC_PlayerWeaponProgressManager`, a component of `BP_GameState`, binds to `BiomeManager.OnBiomeChanged` at begin play (`m 542`–`m 646`). On each change to a biome other than `NoBiome`, and not on a multiplayer client, it walks `AltFireDataTable` and calls `BPL_PlayerWeaponUtils.UnlockAltFireTraitGlobally` for every row whose `LockedUntilBiome` equals the new biome (`m 688`–`m 827`, `m 15`–`m 241`). That sets the profile's `UnlockedLevel` to 1 if it was 0 (`UnlockAltFireTraitGlobally` `m 182`–`m 376`). Equal, not "up to": a biome that is never entered unlocks nothing. The entry is in the profile, so it holds for every later cycle on that save.
  - **What the switch does change for an alt-fire:** it never comes locked. The level draw is the same, so the weapon's one "locked allowed" draw (RE-064 step 9) can still land one level above the profile, and with the switch on it carries no unlock goal, so it works at that level at once instead of one level lower.
  - **Not changed by the switch either:** without `AltFireIntroduced` the alt-fire is HomingBarrage level 1, given directly and not drawn from the table (`m 8316`).
- **Evidence:** `Gameplay/PlayerWeapons/BP_PlayerWeaponWithTraits` (the functions and offsets above), `BPC_PlayerWeaponProgressManager`, `BPL_PlayerWeaponUtils`, `TraitData/AltFireDataTable` (its rows are in [`weapon-traits.md`](weapon-traits.md)). Across all 112,793 unpacked package headers (`.uasset`, `.umap`) the switch's name is in two packages (`BP_CheatManager`, which sets it, and the weapon class), the filter's name in one, and `UnlockAltFireTraitGlobally` in two (the library and the component). The eleven `BP_Player_*_WithTraits` weapon classes have no bytecode that names the roll, the filter or the switch.
- **Method:** bytecode read from the asset dumps; a byte search of the unpacked package headers.
- **When the event fires** (23 Dec; checked against the switch function itself, after two wrong versions of this bullet). `UBiomeManager::EnterBiome` (`0x1802b91c0`) sets the current biome and broadcasts `OnBiomeChanged` (`+0x140`), then `OnBiomeStateChanged` (`+0x150`) with state 1, `Booting`. In FastBoot, the normal mode, the transition manager's switch calls it for the new biome (`0x1802b9be0`) and only after that asks for the new generator's class (`0x1802b9e4e`); the generator is spawned once the class has loaded (RE-079). In the Shelter boot mode the generator's `BeginPlay` makes the call itself, before it starts loading (`0x1803427e5`, `0x1803427ef`). Either way the unlock is written **before the new biome's generator picks a layout**, so before any of its rooms and pickups exist. When a biome is left, one `OnBiomeChanged(NoBiome)` comes first (`0x1802b9bb4`); the component skips it.
- **Status:** read in code. Not watched in game.
- **Reproduce:** `sh scripts/bp.sh <dump of BP_PlayerWeaponWithTraits> FilterTraitsByAltFireUnlocks`, and the same for `GetWeightedRandomTrait`, `GiveWeightedRandomGrindableTrait`, `GiveTrait` and `FindTraits`; `sh scripts/bp.sh <dump of BPC_PlayerWeaponProgressManager> ExecuteUbergraph_BPC_PlayerWeaponProgressManager`; `sh scripts/bp.sh <dump of BPL_PlayerWeaponUtils> UnlockAltFireTraitGlobally`; `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x1802b91c0 0x270` (`UBiomeManager::EnterBiome`), `0x1802b9600 0x880` (the switch) and `'?BeginPlay@ALevelGenBaseActor@@UEAAXXZ'`.
- **Date:** 23 Dec 2026.

### RE-078

- **Question:** when does a launch resume a suspended cycle, what creates the resume point, and what clears it? Three open points hang on it: the Resume button of RE-059, a launch in a test folder that did not resume (23 Dec), and the starts that cannot be suspended (RE-012).
- **Answer.** The suspend file is a crash-protection resume point that the game rewrites as you play. The small validity file says whether it may be used.
  1. **The validity file** is `USusResValidSaveGame` (the game instance's `+0x388`; the suspend save is `+0x380`). Saved fields: `bSuspendAndResumeDataValid` (`+0x70`), `ResumeFailureCount` (`+0x74`), `SusResSaveVersion` (`+0x78`). `CurrentSusResSaveVersion` (`+0x7c`) is a config value and is not saved.
  2. **What a launch needs to resume** (`WBP_BootMenu`, continuing RE-011): no boot option (RE-012); a validity object; no pending invite; `SuspendAndResume.AutoResume` on (default 1) and the valid flag set (`m 4401`–`m 4726`). `LaunchBiome` then asks `ValidateResumePointIntegrity()` (`m 9404`; native `0x1804e7380`): fewer than 2 failed resumes, the saved version equal to the current one, and a biome config in the suspend save (`BiomeTransitionData.BiomeConfig`, `+0x220`). If that fails the function clears the suspend data and the menu starts a new cycle (`m 9612`). While the game is still downloading, only a cycle in Overgrown Ruins or Echoing Ruins resumes (`CanResumeWithInitialPayload`, `0x1804b3ea0`: biome 1 or 2); any other gets the prompt `WBP_BootSusResIinitialPayload`.
  3. **A resume counts itself.** `ResumeStarted` (`0x1804d7900`) adds 1 to `ResumeFailureCount` and saves the validity file; `ResumeCompleted` (`0x1804d7750`) sets it to 0 and saves. A launch that dies during a resume leaves 1; after two of those the next launch starts a new cycle. The valid flag is not touched by a resume, so the same point resumes again until a newer one replaces it.
  4. **What creates a resume point:** `SaveSuspendData` (`0x1804d8490`), only while the biome state is 2. It resets both saves, sets the valid flag, copies the current version and gathers the cycle. It runs:
     - when the player changes room (`OnPlayerRoomChanged`, `0x1804cdcf0` → `AutoSave`, `0x1804b07c0`; `SuspendAndResume.InitialAutoSaveMode` 1);
     - with every profile save while `SuspendAndResume.SaveParity` is on (default 1; `0x180519771`–`0x18051979e`). While the current point is valid and no new one can be made, the profile save waits (`ShouldPostponeSaving`, `0x1804dcbf0`);
     - through `CreateResumePoint` (`0x1804b6a30`): when the PC quit dialog opens (`WBP_QuitGame` `m 1807`), on the pause menu's suspend option (`WBP_SystemMenu` `m 14245`), before a benchmark (`WBP_GraphicsSettings` `m 9508`), and from the developers' debug menu.
  5. **When no resume point can be made.** `CanResumePointBeCreated` (`0x1804b25f0`) collects every reason that applies, as short tags, checked in this order:

     | Tag | Means (read at the check) |
     |---|---|
     | `Resuming` | a resume is under way (`+0x39`) |
     | `Background` | the point was invalidated by a focus loss (`+0x3c`; never on PC, step 7) |
     | `Out of Bounds` | the out-of-bounds manager is handling the player |
     | `Saving Manually Blocked` | `BlockSaving(true)` (`+0x3f`) |
     | `NoSave`, `NoBiomeManager`, `NoGameState` | a missing object |
     | `Biome<state>` | the biome state is not 2 |
     | `MPClient`, `MPClient disconnecting` | a co-op client |
     | `Tower` | the Tower |
     | `Dead` | no living player, or the player's health says dead |
     | `1stPerson`, `WrongController` | first-person view, or another controller class |
     | `Combat` | an aggroed enemy within `SuspendAndResume.CombatRange` |
     | `Hazard`, `NoEnemyMgr` | another aggroed threat; no enemy manager |
     | `Dmg`, `NoHealth` | damage pending or taken a moment ago; no health component |
     | `Cine` | a cinematic |
     | the movement mode, `NoCharMove` | not walking (falling, flying); no movement component |
     | `NoSafeLocSet`, `SafeLocFar`, `NoSafeLocComp` | no safe spot recorded yet; further from it than `SuspendAndResume.MaxSafeLocationDistance` |
     | `GameplayTag` | the player carries a blocking gameplay tag |
     | `NoChar`, `NoController` | a missing object |
     | `Challenge` | a daily challenge |
     | `MPState` | a multiplayer session state other than 1 or 9 |
     | `Lockdown`, `NoProgressMgr` | a room the player is in is locked down |

     The pause menu offers Suspend Cycle only with no reason (`WBP_SystemMenu` `m 13172`); its own text for the other case is "You cannot create a suspend point right now. If you close the game, you will restart your cycle." In boot mode 0 no resume point is made during saving at all (`ShouldCreateResumePointDuringSaving`, `0x1804dc9d0`).
  6. **What clears it on PC:**
     - **quitting without suspending.** The quit dialog makes a resume point when it opens. Holding its suspend option calls `PCQuitWithSuspendAllowed(true)`, holding the other calls `PCQuitWithSuspendAllowed(false)` (`WBP_QuitGame` `m 682`, `m 1010`). The native function (`0x1804cdd70`) clears the flag and saves at once for `false`;
     - **`ClearSuspendData`** (`0x1804b4870`; `OnPlayerDeath` is the same code; it calls `ResetGameData` on both saves): the player's death, `RestartGame` when the flag is set (`0x180513ddb`), a failed integrity check, the Tower elevator (`BP_MistElevatorNode_Tower` `m 1102`), the download prompt, and a co-op client's state change;
     - **entering the Tower:** `OnBiomeChanged` (`0x1804cd640`) resets both saves for biome 13 or 14.
  7. **Losing focus does not clear it on PC.** `SuspendAndResume.InvalidateOnDeactivate` and `InvalidateOnBackground` (both 1) bind handlers that clear the flag when the application is deactivated or goes to the background and set it again on return (`UpdateSystemCallbacks`, `0x1804e7200`; the help texts name the PS button and the PS overlay). Nothing in this build fires those four `FCoreDelegates`: all 59 uses, in the executable and nine modules (Engine 22, Returnal 16, the executable 4, UdpMessaging 4, InstallBundleManager 4, HMQGame 2, HMQScreen 2, TcpMessaging 2, HTTP 2, RenderCore 1), add or remove a listener, and Core, which owns them, only destroys them. `InvalidateSuspendData` and `TryRevalidateSuspendData` have no caller.
  8. **For a test:** a copied save resumes if its validity file has the flag. The flag is there after Suspend Cycle, and by this reading also after the game is closed by any other means than "quit without suspending" while a resume point exists. That second part is not tested, and one observation stands against it (below). It is gone after a death, a restart, the Tower, or that quit.
- **In game, from earlier runs** (other sessions' records; the files re-read here):
  - After a quit without suspending the validity file held only `SusResSaveVersion`; after Suspend Cycle it had the flag (cut-content §3, 20–21 Dec; layout-newgame §A–§C: "`bSuspendAndResumeDataValid = 1` and no `ResumeFailureCount`").
  - The `-BootBiome=` starts other than Echoing Ruins offered End Cycle only, and wrote an empty suspend file and no validity file (layout-newgame §F, §G).
  - All 33 game-written validity files in `saves/` have `SusResSaveVersion` 1; 28 have the flag; none has a failure count.
- **Not explained by this reading:**
  - **The launch that did not resume** (23 Dec, 02:19:21, `-fullscreen -saveddirsuffix=RETest`; layout-newgame's `notproton-run.log` and its copies in `doorseed/`). The folder held a copy of the live slot's 01:55:27 state: flag set, version 1, no failure count, `BC_AlienForest`, layout `110111011111/63x/3520016752-50`. The game began a new cycle (`31x/3085259015-50`, written 02:20:10). By the code only a boot option, `AutoResume` off, a pending invite, a missing validity object or a failed integrity check gives that. Checked since:
    - no boot option was on the line;
    - **the folder is not the cause:** the next launch, 02:23:15, same line, profile, settings and mods, resumed the cycle the game itself had begun at 02:20. The suspend file kept the layout and grew from 453,668 to 989,417 bytes, and no `Engine.ini` forces a seed;
    - the version check passes: the game's `DefaultGame.ini` has `[/Script/Returnal.SusResValidSaveGame] CurrentSusResSaveVersion=1`, and none of the three user config folders overrides it or names `AutoResume`;
    - the profile has no `BecomeTheAstronautCinematic` (RE-018);
    - both suspend files parse cleanly and hold the same fields.
    - **How the saves are loaded** (read for this): the game instance reads the three files with `UHMQSaveGame::ReadFromMemory` (HMQGame `0x180073010`), which fails only for an empty buffer or an unknown class, and creates a fresh object for each one that did not load (`0x180504ce4`–`0x180504f6e`, then `0x180513840`; mask 1 profile, 2 suspend, 4 validity). A profile of the wrong class replaces all three. So a suspend file that did not load, next to a validity file that did, ends in a failed integrity check and a new cycle. Whether that happened here is not known.
    - **How that state came about.** The user's recollection (23 Dec): "don't remember, probably console quit", at about 01:55. The files fit a clean exit at that moment: all three were written at 01:55:27, the resume point's own `ResumePointCreationTime` is 01:55:27, and the cycle had begun at 01:49:35 (`ShipIntroDateTime`). The profile's play time was 148,952 s in the copy and 148,982 s two minutes after launch 1.
    - **What a console `quit` does, as far as read:** nothing of its own. The game modules import none of the engine's exit events and no `RequestExit`, so no game code clears or sets the flag on the way out. The three save handlers of the game instance only mark a save pending (`0x18050e070`, `0x18050eee0`, `0x18050ef10`: highest priority at `+0x6b0`, mask at `+0x6b1`), and both suspend save classes have an empty `Validate` after loading. **Read since (RE-098):** only the game instance's tick writes pending saves, after a delay by priority; nothing writes them when the process ends.
    - So by this reading a cycle left with `quit` stays resumable, and this one observation says it did not resume. The reading and the observation disagree, and the observation is not a controlled test: how that session ended is a recollection.
    - **The way of leaving may not be the difference** (layout-newgame, 23 Dec): the 02:20 session was most likely left with the console `quit` too, the user's habit, and its cycle resumed at 02:23. That close is not recorded either.
    - **What the kept files add:**
      - launch 1 was a real new cycle, not a resume into a new layout: the Sidearm in the suspend file changed its alt-fire from type 12 to type 11, so it was rolled again, which a resume does not do (RE-066);
      - the saved `BiomeBinIndex` 1 is not the cause. The resume passes it on as the requested bin (`EnterBiomeFromBiomeTransitionSaveData_Async`, `0x1802b9430` → `0x1802b9e80`), and the one other kept state that has it, `saves/R03-1`, did resume (rooms R03-2);
      - states with `CurrentPlayerRoomIndex` set resumed in earlier tests, so being past the start room is not the cause either;
      - the two states differ in age and place (six minutes and several rooms in, against two minutes in the start room) and in how they got there (copied into the folder, against written there by the game).
    - **A test that needs no mod** would settle whether the way of leaving matters: in a test folder, start a cycle, enter a second room, leave with the console `quit`, copy the save folder, launch again; the same leaving with Suspend Cycle; and once more with the copy moved out and put back before the launch. `mods/SuspendInfo` on the idle boot screen then shows which check fails.
  - In RE-059's test the developer menu drew Resume without a validity file. There is one such widget, `Button_QuickStart_Resume`, and `DevShowMenu` ends by hiding it unless the flag is set (`m 3582`–`m 3683`, visibility 2).
  - Which reason stops Suspend Cycle in the `-BootBiome=` starts.
  - All three can be read in the running game with [`mods/SuspendInfo`](mods/SuspendInfo/README.md).
- **Method:** disassembly of the Returnal module's exported `USuspendAndResume` methods; the Blueprint bytecode of the ten packages that name them (a byte search of all 112,793 package headers); the import uses of the four delegates in every module that names them.
- **Status:** read in code. The Suspend Cycle and quit cases match files the game wrote. Not tested: closing the game by other means, the failure count, the reasons one by one.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" '?ValidateResumePointIntegrity@USuspendAndResume@@QEAA_NXZ'`, and the same for `SaveSuspendData`, `AutoSave`, `CanResumePointBeCreated`, `ResumeStarted`, `ResumeCompleted`, `PCQuitWithSuspendAllowed`, `ClearSuspendData`, `OnBiomeChanged`, `UpdateSystemCallbacks` (their decorated names: `python3 -I scripts/pe.py DLL export SuspendAndResume`); `python3 -I scripts/iatrefs.py DLL ApplicationWillDeactivateDelegate ApplicationHasReactivatedDelegate ApplicationWillEnterBackgroundDelegate ApplicationHasEnteredForegroundDelegate` for each module; `sh scripts/bp.sh <dump of WBP_QuitGame> ExecuteUbergraph_WBP_QuitGame`.
- **Date:** 23 Dec 2026.

### RE-079

- **Question** (SpeedrunKit, layouts 1): in what order does a biome entry run, and which reflected function comes before the layout is chosen on every way in?
- **Answer.** In FastBoot, the normal mode, every entry runs these six steps on the game thread. *The first version of this record put steps 2 and 3 after the layout. That was wrong: it took a helper of the boot environment for the function that spawns the generator.*
  1. **Start.** `UBiomeTransitionManager::EnterBiomeWithBin_Async` (`0x1802b9e80`) stores the destination (config at manager `+0xa0`, type at `+0xb0`). `EnterBiome_Async` (`0x1802b95a0`) wraps it (RE-038). Doors and the boot menu call that from a Blueprint (RE-054, RE-011). A restart calls it from native code (`ATouristGameMode::BiomeRestartGameStart`, `0x1804f10dc`), and so does the transition screen (RE-025). A resume enters through `EnterBiomeFromBiomeTransitionSaveData_Async` (`0x1802b9430`), as a `Teleport`.
  2. **Only a teleport waits for the boot layers.** The type decides (`0x1802ba550`–`0x1802ba644`). `WalkInDirect` (0) and `WalkInPortal` (1) run the switch at once, inside the call. `Teleport` (2) first streams the destination's boot layers; on a change of their state the manager's `OnTargetBiomeBootLayersStreamingStateChanged_Internal` (`0x1802d0360`) sets a next-tick timer that runs the switch (`0x1802d0449`, `0x1802d04b2`). Which states it waits for is not decoded.
  3. **The switch** (`0x1802b9600`). If a biome is current it goes to `Shutdown` (state 3) and `UBiomeManager::EnterBiome` (`0x1802b91c0`) runs for `NoBiome` (`0x1802b9bb4`). Then it runs for the new biome (`0x1802b9be0`). Each run broadcasts `OnBiomeChanged(biome)` and `OnBiomeStateChanged(biome, state)`; the new biome has state 1, `Booting`. A teleport moves the players here. Last, the switch asks for the generator's class, an asynchronous load (`0x1802b9e4e` → `0x1802b3820`). If the old biome shuts down asynchronously, that request waits for it (`0x1802ba87f`, `0x1802ba93f`).
  4. **The generator is spawned** when its class has loaded (`0x1802acd30`): `SpawnActor` at `0x1802acf18`, kept in the manager's reflected property `BootBiome_Async_LevelGenerator` (`+0x178`). A handed-over layout is copied in (RE-080), and `Boot_Async` stores a completion callback (`0x1802ad134`).
  5. **The layout.** `ALevelGenBaseActor::BeginPlay` (`0x180342740`) calls `AActor::BeginPlay` (`0x1803427f7`) and ends in `KickoffGeneratorLoad` (`0x180342a37`). When the generator's assets are in, `OnGeneratorLoaded` calls `KickoffGeneration` (`0x18035d920`), and only there is `HMQ.LevelGenCacheForcedSeed` read (`0x18035989e`, its one reader).
  6. **Running.** When the first rooms are shown the generator reaches `FinishedLoading` (`0x18034fc40`) and fires the callback (`0x18034fe75` → `0x1802ad3f0`): the transient boot layers are unloaded and the biome goes to state 2, `Running`, with one more `OnBiomeStateChanged`.
- **So, for a mod that must act before step 5:**
  - **`OnBiomeChanged` is early enough on every way in.** It is broadcast in step 3, before the generator exists, with the destination biome as its parameter. The broadcast goes through reflection (`0x18008d270`: `FindFunctionChecked`, then the virtual `ProcessEvent` at `+0x210`), so a hook on a function bound to it fires. Six native handlers are bound by name: `TouristGameState:OnBiomeChanged` (in `PostInitializeComponents`, `0x1805415d5`), `SuspendAndResume:OnBiomeChanged` (in `Initialize`, `0x1804c8560`), and those of `AudioManager`, `MasterOverseer`, `RoomOverseer` and `RuntimePlayerRoomKillZ` (in their `BeginPlay`). The game's own Blueprint handler is `BPC_PlayerWeaponProgressManager` (RE-077).
  - **`OnBiomeStateChanged(biome, 1)` is the same moment.** State 2 comes after the first rooms, state 3 when a biome is left.
  - **A hook on `/Script/Returnal.BiomeTransitionManager:EnterBiome_Async` is early but not on every way:** it fires for doors and the boot menu, not for a restart, a resume or the transition screen.
  - **The streaming callback of step 2 exists only for a teleport.** `BiomeTransitionManager:GetTargetBiome()` is reflected.
  - **The generator's construction is the last moment.** Its class names the biome (`BP_AngenLevelGen_AlienForest_C`, `…_CrimsonDesert_TE_C`, `…_Citadel_C`, `…_Swamp_C`, `…_IceComplex_C`, `…_UnderwaterRuins_C`), and construction comes before `BeginPlay`.
  - **Not hookable:** `BiomeManager:EnterBiome` and `SetCurrentBiome` are reflected, but the game calls them from native code. The generator's delegate `OnLevelGenParametersLoaded` fires at the exact moment, between the parameter refresh and the read, but has no listener (RE-081).
- **In the Shelter boot mode** the generator's own `BeginPlay` enters the biome before `AActor::BeginPlay` and the load (`0x1803427ab`–`0x1803427ef`), so `OnBiomeChanged` is ahead of the layout there too.
- **In Blueprints** (the index of all 5,582 Blueprint packages, `scripts/bp-index.py`):
  - `EnterBiome_Async` is called by six packages: `BP_BiomeEnterTrigger` (doors), `WBP_BootMenu`, `WBP_MegaDebug`, `BP_SocialChallengeManager`, `BP_Cinematic_BecomeTheAstronaut_Start`, and `BPC_BiomeTransition`, whose two entry functions no Blueprint calls any more.
  - **A walk-in destination is loaded ahead of the door.** `BP_BiomeLoadUnloadTrigger` is the only caller of `LoadAndShowBiome_Async` and `HideAndUnloadBiome_Async`: it boots the destination's environment while the player is still in the old biome. `BP_BiomeEnterTrigger.TriggerBiomeTransition` refuses a walk-in until `GetDestinationBootEnvironment()` is valid (`m 860`–`m 1039`).
  - **The door sets a flag first.** Before `EnterBiome_Async` the trigger calls `BPC_BiomeTransition.SetPersistentFlags` (`m 1134`), which sets `UnlockedCitadel`, `UnlockedCrimsonDesert`, `UnlockedUnderwaterRuins` or `UnlockedIceComplex` for that destination. None of these is a folder flag (RE-081).
  - The door works only in FastBoot with transition system 2, and on the server (`TriggerBiomeTransition` `m 10`–`m 676`, `CanActorTriggerTransition`).
- **Not covered:** a co-op client.
- **Status:** read in code. No hook point is tried from a mod.
- **Reproduce:** `sh scripts/fn.sh "$G/Returnal-Returnal-Win64-Shipping.dll" 0x1802b9e80 0x800` (set `ALL=1`), `0x1802b9600 0x880`, `0x1802acd30 0x450`, `0x1802ad3f0 0xb0`, `0x1802d0360 0x1c0`, `0x1802b91c0 0x270`, `'?BeginPlay@ALevelGenBaseActor@@UEAAXXZ'`; `python3 -I scripts/xref.py returnal.asm 0x1802b9600 0x1802b3820 0x1802b91c0 0x1803597b0 0x1808df020`; `python3 -I scripts/pe.py DLL native OnBiomeChanged`. The numbers of the types and states follow the order of their names in the binary (`EBiomeTransitionType::`, `EBiomeState::`); the code agrees for `Teleport` (2 teleports the players) and for states 1 to 3.
- **Date:** 23 Dec 2026.

### RE-080

- **Question** (SpeedrunKit, layouts 3; and RE-004's "not found"): how does the generator get an exact layout, and can a mod set it?
- **Answer:**
  - **The hand-over.** The transition manager holds a pending `FBiomeTransitionData` at `+0x1d0`: `BiomeBinIndex` `+0x1d0`, `BiomeConfig` `+0x210`, `LayoutPath` `+0x218`, `LayoutSeed` `+0x228`. `EnterBiomeFromBiomeTransitionSaveData_Async` fills it from the suspend save (`0x1802b9455`–`0x1802b94aa`). It then enters the biome as a `Teleport` (`0x1802b94f7`, `0x1802b9523`). Right after spawning the generator (RE-079 step 4, the function at `0x1802acd30`), the manager copies a non-empty `LayoutPath` to the actor's `+0x340` and `LayoutSeed` to `+0x350`, then empties its own copy (`0x1802acf5a`–`0x1802ad062`). `KickoffGeneration` then takes the `LoadSpecificLayout(path, seed)` branch (RE-004), which builds no folder: the story flags, the decks and the forced seed play no part. This is how RE-050's loose file loaded.
  - **Not reachable by name.** Neither the actor's `+0x340` and `+0x350` nor the manager's pending data are reflected. The generator's reflected properties are `BiomeId` (`+0x318`), `Random` (the stream, `+0x31c`, its current seed at `+0x320`), `LevelGenReleventFlags`, `PrecalculatedMaps`, `FinishedMap` and state flags. `LayoutPath` and `LayoutSeed` exist as reflected names only in the struct `FBiomeTransitionData` (as in the suspend save) and as parameters of `LevelGenCache.LoadSpecificLayout`.
  - **So a Lua mod cannot use the hand-over** short of writing memory by offset. The reflected static `LevelGenCache.LoadSpecificLayout(Destination, LevelGenActor, LayoutPath, Seed)` would load a file into a map object at a moment of the mod's choosing, outside the generator's own sequence; what that does is not read. The forced seed stays the lever that the game itself reads.
- **Status:** read in code. The hand-over is the path of every confirmed resume (RE-046).
- **Reproduce:** `sh scripts/fn.sh DLL 0x1802b9430 0x110`, `0x1802acd30 0x450`; `python3 -I scripts/pe.py DLL prop LayoutPath`, `prop BiomeId`, and `prop-at 340`.
- **Date:** 23 Dec 2026.

### RE-081

- **Question** (SpeedrunKit, layouts 2 and 5): which folder is searched, can a mod know it before the load, and what does `HMQ.ForceIdenticalLevelGen` pick?
- **Answer** (`ULevelGenCache::ChooseBiolayoutFile`, `0x180344ef0`):
  - **Three folders, in this order of precedence:**
    1. `HMQ.ForceIdenticalLevelGen` on: `Content/LevelGen/<generator>` itself, every story state and variant below it (`GetForceIdenticalFolderPath`, `0x180354750`; the listing is recursive). The file is the **last** one of the `*.biolayout` listing (`0x18034522e`–`0x180345254`), and the layout is index 0 (RE-004), whose seed is the file's id (RE-045). So the same pick on every visit, whatever the profile; the same on every machine if the listing order is the same, which is not verified. The story flags are ignored, so the rooms need not fit the story state.
    2. A daily challenge: `…/<generator>/Challenge…` (`GetChallengeFolderPath`, `0x180352790`). A forced seed is searched there.
    3. Otherwise the story-state folder (`GetRegularFolderPath`, `0x180356270`), with the template folders below it; a forced seed searches all of them (RE-005).
  - **The story-state folder's name** is built by `GetGameFlagString` (`0x180354840`): one digit per property of the biome's `<Biome>LevelGenInfo` struct, in the struct's own property order, `1` when that property's name is in the level-gen parameters' `GameState.GameplayFlags` (`0x1803549d0`–`0x180354a1a`). This is the code behind RE-047, the rule the cut-content session found in the files ([its notes](../cut-content/README.md), "The folder is the story-flag set", 3 of 3 saves). Biomes with a list (jump table at `0x180354b58`): AlienForest (12 flags), Swamp (1), Citadel (1), CrimsonDesert (3), UnderwaterRuins (2), IceComplex (1) and the two Tower biomes (2); every other biome gets an empty name.
  - **Every biome's folder flags, in digit order** (the properties of each `F<Biome>LevelGenInfo` struct by byte offset, read from the reflection data with `atlas.py`):

    | Biome | Flags |
    |---|---|
    | AlienForest | `FirstPlay`, `BladeIntro`, `ActComplete02`, `ChaserIntro`, `FirstTimeSecondPlay`, `AltFireIntroduced`, `SeenMaterializer`, `MistIntroduced`, `ParasiteIntro`, `MistGatePassed`, `CitadelGateVO`, `HouseKeyFound` |
    | Swamp | `FirstPlayInSwamp` |
    | Citadel | `CitadelFirstplay` |
    | CrimsonDesert | `DesertIntro`, `TankIntro`, `CDCave` |
    | UnderwaterRuins | `UR_FirstPlay`, `EyeOfTruthIntro` |
    | IceComplex | `IceFirstPlay` |
    | TimelessTower | `TTPersistentStage1`, `TT_Trailer_Run` |
    | TimelessTower_Open | `TTPersistentStage2`, `TT_Trailer_Run` |

    `LevelGenCache:GetFlagNames(Biome, "1…1")` with as many ones as the biome has flags returns the same names, joined with `, ` (`0x180354500`); a string of another length returns an error text.
  - **The name is built at the load, from the profile's flags as they are then.** `KickoffGeneration` first calls `ATouristGameState::UpdateLevelGenParametersFromSave` (`0x1803597fe`), which copies the profile's `GameState` struct (profile `+0x2f0`, its flags at `+0x328`) and `InventoryData` (`+0x238`) into the game state's level-gen parameters (`0x180552820`). The file choice later in the same call builds the name from that copy. Apart from that the copy is refreshed only when the game state is created and at a challenge start (`UpdateLevelGenParameters`, `0x1805526d0`), so between loads it can be behind the profile.
  - **So a mod can rebuild the folder before a load, from the profile.** The live flags are the profile object's reflected struct property `GameState`, member `GameplayFlags`. The profile comes from the reflected static `TouristGameplayStatics:GetSaveGame(WorldContext)`, the getter the game's own Blueprints use (`0x1804f2d20`); `TouristGameplayStatics:GetPersistentGameplayFlag(WorldContext, Name)` answers for one flag from the same array (`0x1804fd4a0` → `0x18039dd80`). `TouristGameState:GetLevelGenParameters()` returns the game state's copy, which is only as fresh as the last load. The flag names and their order are the properties of the row struct of the biome config's `LevelGenInfoTable`. `LevelGenCache:GetFlagNames(Biome, FlagString)` is reflected too (not read). No reflected function returns the folder or lists its files, so which seeds a folder holds has to come from the shipped files (RE-045). After a load `LevelGenCache:GetLastLoadStatus()` gives the folder used, or the error.
  - **Between a mod's read and the load a flag can still change.** A read at `OnBiomeChanged` (RE-079 step 3) is some ticks before `KickoffGeneration`. The generator broadcasts its reflected delegate `OnLevelGenParametersLoaded` (`+0x380`) right after the refresh and right before the forced seed is read (`0x18035981f`). That would be the exact moment, but nothing in the game is bound to it (no package and no native code names it), so a hook has nothing to catch there.
  - **A miss is not harmless:** RE-083.
- **Status:** read in code. The force-identical pick and the challenge folder are untested. The folder rule is confirmed on three saves by the cut-content session.
- **Reproduce:** `sh scripts/fn.sh DLL 0x180344ef0 0x450`, `0x180354840 0x320`, `0x180354750 0xf0`, `0x1803597b0 0x80` (the start of `KickoffGeneration`), `0x180552820 0x60`; `pe.py DLL native GetSaveGame`, `native GetPersistentGameplayFlag`, `prop-at 2f0`, `prop-at 380`; `python3 -I scripts/pe.py DLL u32 0x180354b58` and the thirteen entries after it (the jump table, biomes 1 to 14, as offsets from the image base); `pe.py DLL prop ChaserIntro` (AlienForest's twelve).
- **Date:** 23 Dec 2026.

### RE-082

- **Question** (SpeedrunKit, layouts 4 and 6): what draws the things a forced seed does not fix, and what does `-FixedSeed` cover?
- **Answer, as far as read:**
  - **The C runtime's `rand()` is the common source.** The game module calls it directly in 166 places. Among them: the layout file and index (RE-001, RE-002); a room's sublevel dressing (`ULevelGenRoomSublevelSelectorBase::PrepareForLevelLoads`, `0x1803a21f6`; RE-053); the room overseer's spawner choices (`ARoomOverseer::SpawnCategory`, `SpawnRandomCategory`, `RemoveSpawnersPercent` and two more, from `0x1804deead`); elite modifiers; a weapon pickup's meta modifier and slot upgrade; enemy behaviours and bullet spread. Blueprint draws (`RandomInteger`, `RandomFloat`) end in the same function (RE-067).
  - **The generator's stream** is the reflected `Random` (`+0x31c`). `SetRandomSeed` (`0x180368370`) sets it, and the generator's parent Blueprint calls that with `TouristGameState.GetLevelGenerationSeed()` (`BP_AngenLevelGen` `m 2130`). It feeds live generation, and in challenge mode it replaces `rand()` for the file and layout pick (RE-001, RE-002). Whether the room dressing or the spawns switch to it in challenge mode is not read; their `rand()` calls have no such test next to them.
  - **Other modules draw from it too:** the engine in 65 places, Core in 13, `HMQGame` in 14, and the audio and effects modules (`iatrefs.py <binary> rand`). Every one of those draws moves the state the next layout pick reads.
  - **`-FixedSeed`** makes the start-up call `srand(0)` and `FMath::SRandInit(0)` (RE-003). Of the 250 binaries only the executable (one call) and `EOSSDK-Win64-Shipping.dll` (two calls, not read) import `srand`, so no engine or game module seeds `rand()` again, at a biome load or anywhere else. Every draw before a load still moves the state, so a fixed start does not give a fixed layout (hypothesis, as in RE-003).
  - **The engine's own seeded stream** (`FMath::SRand`) is no part of this: the game module and `HMQGame` never call it. The start-up seeds it, and so does one place in the renderer module (`0x18053790d`, not read).
  - **No loot Blueprint uses a seeded stream.** The stream nodes (`…FromStream`, `SeedRandomStream`, `MakeRandomStream` and the like) are named by 20 of the 112,793 packages, none of them a chest, reward, item or enemy-spawn Blueprint. Their random nodes are the plain ones, which end in `rand()` (RE-067).
- **Not read:** what picks a chest's or a reward room's contents, and the type and level of a dropped weapon. `BP_ChestBase.SpawnLoot` calls the native `LootBoxSpawn` (`0x18030ea60`), which only broadcasts events; the pick is behind them. Also not read: which thread each draw runs on.
- **Status:** read in code. Untested.
- **Reproduce:** the import slot of `rand` is `0x1808abb90`: `grep -c '# 0x1808abb90' returnal.asm`; `python3 -I scripts/iatrefs.py <binary> srand` for each binary; `sh scripts/fn.sh DLL 0x180368370 0x10`.
- **Date:** 23 Dec 2026.

### RE-083

- **Question:** what does the game do when it finds no layout file for the current story state?
- **Answer: with `HMQ.LevelGenFlagFallback` on, its default, it rewrites the profile's story flags for that biome and searches again.**
  - `LoadLevelGen` (`0x18035a7b0`) chooses a file (`0x18035a8e3`). If none is chosen and the CVar is on (`0x18035a8fa`, its one reader), it calls `SetFallbackFlags` (`0x18035a92a`) and chooses once more (`0x18035a95d`). If that also finds nothing the status becomes `Error-F:…` and the load fails. Nothing on this path asks whether a seed is forced.
  - `SetFallbackFlags` (`0x1803678d0`) works on the **profile save** (the game instance's `+0x378`, fetched at `0x1803679ed`). It removes every flag of the biome's list (RE-081) from the profile's `GameplayFlags` (`0x180367a1b` → `0x180530230`), then sets each of the biome config's `MissingLayoutFallbackFlags` (`+0xe0`; `0x180367a46` → `0x180548790`, the profile's ordinary flag setter). Both mark the profile dirty (the save's virtual `MarkAsDirty`, `+0x268`: `0x1805302f8`, `0x180548980`). Then the level-gen parameters are refreshed from the profile.
  - Only `BC_AlienForest`, of the eleven biome configs, lists fallback flags: `FirstPlay`, `ChaserIntro`. So a miss in Overgrown Ruins leaves the profile with those two of the twelve and without `BladeIntro`, `ActComplete02`, `FirstTimeSecondPlay`, `AltFireIntroduced`, `SeenMaterializer`, `MistIntroduced`, `ParasiteIntro`, `MistGatePassed`, `CitadelGateVO` and `HouseKeyFound`; the second search is in `100100000000`. In another biome a miss removes that biome's flags (the table in RE-081: `DesertIntro`, `TankIntro` and `CDCave` in Crimson Wastes, for instance) and sets none.
  - **A forced seed that is not in the save's story-state folder is such a miss.** The fallback then helps only if the seed happens to be in the fallback folder; otherwise the load never finishes (RE-004). The profile has been changed and marked dirty either way.
  - **With `HMQ.LevelGenFlagFallback 0`** the rewrite and the second search are skipped (`0x18035a922`): a miss then only fails the load.
- **Not read:** when the dirty profile is written (a save during the endless loading screen would keep the change); whether anything sets the removed flags again.
- **Status:** read in code. Untested, and a test would change the profile it runs on: use a copy.
- **For reproducible play:** force a seed only when it is known to be in the folder of the save's current flags, and set `HMQ.LevelGenFlagFallback 0` while a seed is forced.
- **For the editor:** a profile whose flags name a folder that was never shipped would be rewritten by the game in the same way.
- **Reproduce:** `sh scripts/fn.sh DLL 0x18035a7b0 0x2e0` (set `ALL=1`), `0x1803678d0 0x1e0`, `0x180530230 0x100`, `0x180548790 0x2a0`, `0x180536f70 0x70`; `python3 -I scripts/pe.py DLL u64 0x1809b3d38` (slot `+0x268` of the profile class's virtual table at `0x1809b3ad0`) gives `0x18053ce00`, which calls `UHMQSaveGame::MarkAsDirty`; `pe.py DLL prop MissingLayoutFallbackFlags`; the eleven `BC_*` biome configs with the asset reader.
- **Date:** 23 Dec 2026.

### RE-084

- **Question:** where is each layout-folder flag set? A flag set in a room changes the folder of the next load, not of the biome it is set in.
- **Answer** (every literal `SetPersistentGameplayFlag(…, '<flag>', true)` in the bytecode of all 5,582 Blueprint packages and of the 2,558 maps' level scripts):

  | Folder flag (biome) | Set by |
  |---|---|
  | `FirstPlay` (AlienForest) | the level script of `AF_Brute_01` |
  | `FirstTimeSecondPlay` (AlienForest) | `AF_ExitDesert_00`, `AF_Reward_opened`, `AF_Tiny_02`, `AF_Tiny_03`, `AF_Vistadrop_00`, `CD_Start_02` |
  | `AltFireIntroduced` (AlienForest) | `BP_AltfireDoorParasite` |
  | `SeenMaterializer` (AlienForest) | `AF_Prologue_02_MaterializerTutorial` |
  | `MistIntroduced` (AlienForest) | `BP_Cinematic_DashUpgradeIntro`, `BP_DesertElevator`, `BP_MistElevatorNode` |
  | `ParasiteIntro` (AlienForest) | `CD_Start_02` |
  | `MistGatePassed` (AlienForest) | `AF_Reward_opened` |
  | `CitadelGateVO` (AlienForest) | `AF_ExitCitadel_00` |
  | `HouseKeyFound` (AlienForest) | `BP_ColPer_HouseKey`; also the internal boot menu |
  | `BladeIntro`, `ChaserIntro`, `ActComplete02` (AlienForest) | no literal set found |
  | `FirstPlayInSwamp` (Swamp) | `AF_Introduction_Chaser`, `SW_Connector_01` |
  | `CitadelFirstplay` (Citadel) | `BP_RoomSpawner_CitadelMainpath` |
  | `DesertIntro` (CrimsonDesert) | `CD_Connector_Gate_01`, `CD_Desert_Connector_03` |
  | `TankIntro` (CrimsonDesert) | `CD_Connector_Gate_01` |
  | `CDCave` (CrimsonDesert) | `CD_GateLoop_Low_01` |
  | `IceFirstPlay` (IceComplex) | `IC_Start_00` |
  | `UR_FirstPlay` (UnderwaterRuins) | `UR_Start_00` |
  | `EyeOfTruthIntro` (UnderwaterRuins) | no literal set found |

- **What it shows:**
  - The first-visit flags of IceComplex and UnderwaterRuins are set by the biome's own start room, so after that biome's layout was chosen: the first visit loads folder `0`, later visits folder `1`.
  - Several Overgrown Ruins flags are set in Crimson Wastes rooms (`ParasiteIntro` and `FirstTimeSecondPlay` in `CD_Start_02`). They change the folder of the next Overgrown Ruins load.
  - Nothing in the door or the biome entry sets a folder flag (RE-079).
- **Not covered:** a flag set through a variable (a Blueprint with a flag-name property filled in per placed instance, such as `BP_ColPer_FlagBase`), by a sequence, or by native code. That is where `BladeIntro`, `ChaserIntro`, `ActComplete02` and `EyeOfTruthIntro` must be set.
- **Status:** read in files. Which room sets a flag in play is not checked in game.
- **Method:** a text search of the bytecode dumps (`scripts/bp-index.py` describes them).
- **Reproduce:** dump every Blueprint package and every map with the asset reader's `--bytecode`, then `grep -l -E "Set(Persistent)?GameplayFlag\([^)]*'<flag>', true" <dumps>`.
- **Date:** 23 Dec 2026.

### RE-085

- **Question:** how is the template part of a layout folder picked, in code? (RE-048 has it from play; the rooms session transcribed the sets into [`../rooms/scripts/templates.json`](../rooms/scripts/templates.json).)
- **Answer.** This reading agrees with that table set for set, and adds the path:
  - **The native side only dispatches.** `ALevelGenBaseActor::PickTemplateIndex`, `GetNumberOfTemplateSets`, `GetNumberOfTemplatesInSet`, `PopAllTemplateSets` and `SetTemplateByIndex` look their Blueprint implementation up by name and call it through `ProcessEvent` (`0x1806b7030`, `0x1806b6810`, `0x1806b6860`, `0x1806b7080`, `0x1806b70c0`). `ULevelGenCache::GetTemplates` calls them once per set (`0x180357520`), only when no seed is locked (RE-005). So the pick is Blueprint code, and a hook on it fires.
  - **The Blueprint side is in each biome's generator** (`BP_AngenLevelGen_<Biome>`): `GetTemplateSet(Index)` returns the set for the current flags, and nothing in challenge mode; `PickTemplateIndex` returns -1 for an empty set, which is the `x` of the folder name (`GetTemplateString`, `0x180357450`). Citadel's generator has no sets.
  - **The decks are in the profile** (`BP_SaveGame.PickLevelGenTemplate`): one array per biome and set. An empty deck is refilled with the whole set, shuffled, and the profile is marked dirty. The pick is the deck's first entry; it is removed later, by `PopAllTemplateSets` after a successful load (`0x18035b1ff`).
  - **A stale deck entry is skipped:** if the deck's first entry is not in the current set, `PickTemplateIndex` pops it and picks again (`m 609`–`m 697`). A flag change that swaps the set therefore empties the old deck one entry at a time.
  - **The shuffle** is the engine's `Array_Shuffle` (`ShuffleLevelGenElements` `m 220`), so it draws from the same `rand()` as the rest (RE-082).
  - **The index in the folder name** is the entry's position in the set as the Blueprint lists it. Overgrown Ruins, set 1: `Well` 0, `Flat` 1, `Hex` 2, `MoodInteract` 3, `Tower` 4; without `BladeIntro` the set is `Flat` 0, `Hex` 1, `Tower` 2.
- **Status:** read in code. The decks' behaviour is confirmed in game by the rooms session (RE-048); the hook and the stale-entry rule are untested.
- **Reproduce:** dump `Maps/Generators/BP_AngenLevelGen_AlienForest` and `Gameplay/Game/BP_SaveGame` with `--bytecode` and read `GetTemplateSet`, `PickTemplateIndex`, `PickLevelGenTemplate`, `PopLevelGenTemplate`, `ShuffleLevelGenElements`; `python3 -I scripts/atlas.py skel atlas.json 0x1806b7030 0x180357520`.
- **Date:** 23 Dec 2026.

### RE-086

- **Question:** how does a room pick its sublevel variant ("dressing"), in native code? (RE-053 has the data side from the rooms session.)
- **Answer** (`ULevelGenRoomSublevelSelectorBase`, read in outline):
  - **The data** is reflected. The selector has `SublevelDressings` (an array of `FLevelDressing`), `DressingSelectionMethod` (`OncePerBiome` 0, `EveryRoomLoad` 1, `None` 2), `DressingSelectionChance`, `bRandomDressing` and `bDifferentRoomEachLoad`. A dressing has `LevelName`, `DressingType` (`SingleVariation` 0, `AlwaysLoadInAllowedBiomes` 1, `MultiVariation` 2), `AllowedInBiomes` (a bit mask), `RequiredGameplayFlags`, `ForbiddenGameplayFlags`, the same two for game-instance flags, and `OccurrenceWeight`.
  - **Allowed** means the flag conditions hold (`FLevelDressing::AreFlagConditionsMet`, `0x180385d20`: required flags set and forbidden ones not, read from the persistent flags) for the current biome.
  - **The pick** (`PrepareForLevelLoads`, `0x1803a1fe0`) happens once per selector until it is reset. A `rand()` roll in percent is compared with `DressingSelectionChance` (`0x1803a21f6`–`0x1803a220c`): above it the room gets no dressing. Otherwise `GetNextSingleVariationSublevelDressingIndex` (`0x1803958a0`) names one of the allowed single-variation dressings; with `bRandomDressing` it is drawn by `OccurrenceWeight` through `UTouristHelperLibrary::GetFullRandomInt`, which is `rand()` again.
  - **No repeat:** with `bDifferentRoomEachLoad` the previous pick goes into a used list and is left out next time; the list starts again when everything was used. The list is written to and read from the save (`SaveSublevelSelectorDataToSaveGame`, `LoadSublevelSelectorDataFromSaveGame`, not read).
  - **So a forced layout seed does not fix the variant** (RE-082): both draws are `rand()`.
- **Not read:** the path without `bRandomDressing`, the time-travel dressings, the two save functions.
- **Status:** read in code, in outline. "A new pick each run" is confirmed in game by the rooms session (RE-053).
- **Reproduce:** `python3 -I scripts/atlas.py sheet atlas.json ULevelGenRoomSublevelSelectorBase`; `atlas.py skel atlas.json 0x1803a1fe0 0x1803958a0 0x180385d20`; `atlas.py enum atlas.json EDressingSelectionMethod EDressingType`.
- **Date:** 23 Dec 2026.

### RE-087

- **Question** (the parent session, for the user): is `tourist__levelgen_fixed_seed`, the debug settings' seed box, registered anywhere, and what does reading an unregistered tweakable return?
- **Answer:** it is registered nowhere, and an unregistered tweakable does nothing.
  - **A tweakable is a static object native code registers**, one per name: for example `0x180021080` registers `tourist__player__aiming__use_override_profile` with a pointer to its value and a type byte (1 bool, 2 int, 3 float).
  - **The Blueprint accessors only look names up** (`FindTweakable`, `0x180601f00`). `SetTweakableValueInt` (`0x1805ffd60`) stores the value and reports `OutState` 0 for an int entry; with no entry, or one of another type, it stores nothing and reports 1. `GetTweakableValueInt` (`0x1805f3a30`) returns the value, or the caller's default with `OutState` 1. The bool setter (`0x1805ffc90`) and the float getter (`0x1805f39d0`) have the same shape.
  - **The file does not add names:** the loader of `Tweakables.xml` (`0x1805f9750`) looks each entry up and skips one it cannot find (read in outline).
  - **`tourist__levelgen_fixed_seed`** is in none of the 250 binaries (ASCII or UTF-16), not in `Tweakables.xml` and in no config. Three Blueprints name it: the debug settings menu (set and get), `WBP_DebugVoiceChatSettingsMenu` (get) and `BP_AngenLevelGen`, which reads it with default 0 and calls `SetRandomSeed` only for another value (`m 266`–`m 411`). So the box stores nothing and the generator never gets a seed from it. The seed that works is `HMQ.LevelGenCacheForcedSeed` (RE-004).
  - **Also dead in the debug settings:** `tourist__player__focus_aim__override__active` and `tourist__toggle_capture_mode` (not registered); `tourist__player__hide_god_mode` (registered, never read: all five references to its storage are in its own registration, `0x1800223e0`); and the console variable `HMQDrawDebug.PlayerAimInput` (no `HMQDrawDebug.` name is in any binary).
  - **Alive:** the aim profile override (`0x1803daf80` reads it), climber mode (`0x1803ea420`), and the three ledge tweakables (`UPlayerMovementComponent::CanWalkOffLedges`, `GetLedgeMove`, `UpdateTweakables`).
- **Method:** the accessors printed with `atlas.py skel`; each name searched in every binary and in the unpacked `Tweakables.xml`; readers found by the address of each registered value in the full listing; Blueprint users with `bp-index.py`.
- **Status:** read in code.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1805f3a30 0x1805ffd60`; `grep -c levelgen Tweakables.xml` (0); a search of `Binaries/Win64/*.dll` for the name in ASCII and UTF-16; `python3 -I scripts/bp-index.py pkg bp.json WBP_DebugSettingsMenu`. Per control: [`developer-menus.md`](developer-menus.md), "The debug settings".
- **Date:** 23 Dec 2026.

### RE-088

- **Question** (the parent session; open since 22 Dec): what does a Debug Start Menu button do when its map does not ship?
- **Answer:** no map is loaded; the game handles the failed travel as a disconnect and loads the boot map again. In a world without a net driver the same click crashes.
  1. The button shows the loading screen, pops every screen and calls `OpenLevel`, which sets a travel to `<map>?listen` (engine `0x18068e300`, `0x18068e4d4`).
  2. The engine's URL constructor cannot find the map (asset registry, then `SearchForPackageOnDisk`, engine `0x180b51d46`) and marks the URL invalid (`0x180b51e97`). `UEngine::Browse` stops with "Invalid URL" and broadcasts a travel failure of type 2 (`0x180b24d52`–`0x180b24ec4`); `TickWorldTravel` adds one of type 11 (`0x180b47f97`). `LoadMap` is not reached, so the world is not torn down.
  3. `UEngine::HandleTravelFailure` (engine `0x180b35810`) notifies the game instance (the game does not override `HandleTravelError`), cancels a pending net game and calls the disconnect dispatch (`0x180b25c20`) with the world and its net driver: first the delegate the engine's `AGameMode::InitGame` binds (`0x18068960e`, a virtual call of `HandleDisconnect`), then the game instance's online session.
  4. `ATouristGameMode::HandleDisconnect` (`0x180502a80`) calls the engine's own handler, which aborts the match. `UTouristOnlineSessionClient::HandleDisconnect` (`0x18053b6f0`, our name) lets the engine set a travel to `?closed`, pops every screen and replaces the travel with `boot?listen?disconnected?ReturningFromMP` (`+0x229`).
  5. The boot map loads. Its level script calls `ATouristGameMode::OnBootLevelReady(WBP_BootMenu_C)` (`0x18050d630`): the loading screen is asked to hide, the level scripts are reset, a new boot screen is pushed. The boot runs as at launch.
  - **The loading screen** (`SHMQLoadingScreen`, HMQScreen module) waits for a map load: `OnPostLoadMap` (`0x18002d2e0`) moves it out of its first state, and it leaves once a hide is asked for and nothing locks it (`TickScreen`, `0x180039a2f`–`0x180039a9f`). That is why it clears here, and why it never clears after Start from Clipboard, which loads nothing. The states in between are read in outline.
  - **The condition:** `ATouristGameMode::HandleDisconnect` reads the driver's name with no null check (`+0x4b`), where the session handler checks (`+0x2c`). Every map is opened with `listen` (`LocalMapOptions=?listen?`; `UGameInstance::StartGameInstance`, engine `0x18069ab80`; the listen call in `LoadMap`, `0x180b3e0d8`), so a world normally has a driver. `UTouristSocialManager::SetConnectionStatus` (`0x1804dc0e0`) destroys it when the status goes from connected to not (`+0x20e`) and listens again on reconnect (`+0x110`); the status starts as not connected and is written nowhere else. **With no driver: access violation reading `0x190` at `0x180502acb`.**
- **Not read:** whether the listen call succeeds on a given machine (the Epic driver falls back to plain IP when its online subsystem is missing, `UNetDriverEpic::InitListen`, read in outline); the engine's time-out for Join Game's pending connection; `ShouldRemainInMapOnNetworkError`'s conditions.
- **Method:** the engine functions printed with `fn.sh` (they match stock 4.25 where compared), the game's with `atlas.py skel`; the Boot map's script from its dump; the configs from the unpacked paks.
- **Status:** read in code; untested in game. A new boot screen object was seen on 22 Dec at 21:26:44 UTC, which this path and the game's own Exit to Main Menu both produce; the record does not say which.
- **Reproduce:** `sh scripts/fn.sh Returnal-Engine-Win64-Shipping.dll 0x180b35810 0x50`; `… 0x180b24af0 0xa00` (Browse); `python3 -I scripts/atlas.py skel atlas.json --full 0x180502a80 0x18053b6f0 0x18050d630 0x1804dc0e0`. In game: launch 1 of [`developer-menus.md`](developer-menus.md); `bootmenu_info` of `BootMenu` 0.2.0 prints the net driver.
- **Date:** 23 Dec 2026.

### RE-089

- **Question** (open since 22 Dec, RE-059): why did the developer boot menu draw Resume in a folder with no resume point?
- **Answer:** by the code it only draws Resume when a resume point is valid, and the files of that run show one was saved before the menu's second showing.
  - `DevShowMenu` (`WBP_BootMenu`, `m 3440`) ends by reading the validity save in memory: no object, or `bSuspendAndResumeDataValid` false, and it hides the button (`m 3582`–`m 3683`, `SetVisibility(2)`). The game's own showing takes the same path (`m 2844`). The button is a `UFocusHoveringButton` with no visibility binding, so nothing else moves it.
  - A validity save the game creates starts with flag, failure count and version zero (its constructor, `0x1804eb8d0`). The flag is set by `SaveSuspendData` and by the application-reactivated handlers, which the PC build does not call (RE-078).
  - The mod's log has two showings: 21:22:19 UTC and, on a new boot screen object, 21:26:44. The three saves the game wrote at 21:26:54 hold a validity file with `SusResSaveVersion`, which only `SaveSuspendData` writes (`0x1804d8562`), and a profile whose deck `AFLevelGenTemplates1` has one entry taken, which only a level generation leaves (RE-085). The folder had no validity file before the run. So a cycle was started and a resume point saved between the two showings.
- **So:** Resume hidden at the first showing, shown at the second. The one screenshot fits the second; which showing it is from is not on record.
- **Method:** the ubergraph as `offset: statement` (`bp-trace.py`), the natives with `atlas.py skel`, the kept files of the layout session (`bootmenu-test/UE4SS.log`, `devmenu/base/*.sav`).
- **Status:** read in code; it fits the files. Not confirmed in game: a first showing in a folder without a resume point has not been looked at since.
- **Reproduce:** launch 1 of [`developer-menus.md`](developer-menus.md): `bootmenu`, then `suspend_info` (`mods/SuspendInfo`) prints the button's visibility and the flag.
- **Date:** 23 Dec 2026.

### RE-090

- **Question** (open since 22 Dec): what does Reset Save Game reset, and does it account for the 2,992-byte profile that run left?
- **Answer:** it resets all three saves in place, and it accounts for that profile on every point that can be checked.
  - The button calls `TouristGameplayStatics.ResetSaveGame(self, false)` and `StoreSaveGame(self)` (`WBP_MainMenu`, `m 28593`). `ResetSaveGame` (`0x1805139a0`) calls the game instance's reset with mask 7: profile, suspend, validity (`0x180513840`). With `bResetSettings` false each save runs its own `ResetGameData`; with true each would be replaced by a new object of its class. `StoreSaveGame` (`0x180518a10`) marks the profile dirty.
  - **Profile:** `BP_SaveGame`'s `ResetGameData` calls the native reset (`0x180545280`: game data cleared, settings kept), then clears `ForestIntroDateTime`, `ShipIntroDateTime` and `ShipIntroCounter`. Its other Blueprint variables, the template decks among them, are not touched.
  - **Validity:** flag and failure count cleared, the save marked dirty, `OnSaveGameReset` broadcast; `SusResSaveVersion` kept (`0x180513600`).
  - **The 22 Dec files agree:** a profile with settings and the settings wizard's marks, no flag but `MalignantKeyMigrated` (which the game adds itself), and still `AFLevelGenTemplates1 = [Hex, Flat]`; an empty suspend save; a validity file holding only the version; all three written in the same second, 21:26:54 UTC.
- **Not recorded:** the click itself. Not read line by line: which members the native reset counts as settings.
- **Status:** read in code; it fits the files.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1805139a0 0x180513840 0x180513600`; `bp-index.py pkg bp.json BP_SaveGame`. In game: the last step of launch 1 in [`developer-menus.md`](developer-menus.md).
- **Date:** 23 Dec 2026.

### RE-091

- **Question** (RE-075 left it open): which of the boot screen's three paths does the developer menu's Benchmark button end in?
- **Answer:** the normal boot.
  - The button calls `BenchmarkManager.StartBenchmark(None)` (`m 9210`). `StartBenchmark` (`0x1805c9620`) stores the class as the screen to return to, pops every screen, opens the benchmark map, and sets `bBenchmarkLaunchedFromSettings` only for a class other than `WBP_VideoBootSettings_C` (`0x1805c9834`). With no class it sets nothing.
  - `EndBenchmark` (`0x1805a9e90`) with no stored class only stops the measuring (`0x1805a9ee2`). The result screen leaves by clearing `bWantsToReturnToBootGraphicSettings`, `PopAllScreens` and `OpenLevel('Boot')` (`WBP_BenchmarkResult`, `m 7959`–`m 8071`).
  - Back on the boot screen (`m 7609`–`m 7952`) both flags are clear, so neither `ReturnFromBenchmark` nor the boot video settings run: the boot goes on as at launch.
  - `ReturnToBoot` (`0x1805c3c40`), the one function that clears the profile's `bGraphicSettingsDone`, is called only by `WBP_VideoBootSettings`. The button writes nothing to the profile.
- **Not read:** which input of the result screen takes which exit; the half of `EndBenchmark` that reopens a stored screen.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1805c9620 0x1805a9e90 0x1805c3c40`; `python3 -I scripts/bp-index.py who bp.json StartBenchmark`. In game: launch 2 of [`developer-menus.md`](developer-menus.md), only if the button matters.
- **Date:** 23 Dec 2026.

### RE-092

- **Question** (RE-079 left it open): which streaming states of the destination's boot layers does a teleport wait for?
- **Answer:** all boot layers shown. The switch is booked for the next tick when the boot layers' `Visibility` state becomes `Present`.
  - **The states** (`EStreamingAspect`: `Load` 0, `Visibility` 1; `EStreamingAspectState`: `Away` 0, `Transitioning` 1, `Present` 2). For one streaming level (`RequeryStreamingAspectState_Impl1`, `0x1802d2eb0`): `Away` when it is not wanted and not there, `Present` when it is wanted and there, `Transitioning` in between. "There" is a loaded level for `Load` and `IsLevelVisible` for `Visibility`. A level listed in `InitiallyHiddenLevels` that is loaded and rightly hidden counts as `Present` for visibility.
  - **Combined** (`RequeryStreamingState`, `0x1802d2fc0`): per aspect the state every level shares, or `Transitioning` as soon as two differ. An environment keeps two such states: its boot layers (`+0x118`: `BootLayers` and `BootLayers_Transient`) and all its levels (`+0x168`: those and `GlobalSublevels`).
  - **Reported** (`ReportStreamingState`, `0x1802ac9b0`): `UpdateLevelStreamingStates` is bound to each level's four streaming events (`RegisterAllLevelStreamingHooks`, `0x1802d0fa0`) and requeries both states. Each change is broadcast as (caller, aspect, old, new); a direct jump between `Away` and `Present` is sent as two changes through `Transitioning`.
  - **What the transition manager does with them.** Boot layers (`0x1802d0360`): `Visibility` → `Present` books `SwitchToPendingBiome` for the next tick (`0x1802b3c70`, which checks that the environment's config is still the pending destination). For a destination made with `bInitiallyHidden` it is `Load` → `Present` instead. All levels (`0x1802d0130`): `Visibility` → `Away`, or `Load` from `Present` to `Transitioning`, forces a garbage collection on the next tick; `Load` → `Away` runs the fully-unloaded handler (`0x1802cc2a0`), which shuts the environment down and starts the next queued load request.
  - **Shown or not** (`ShouldBeLoadedAndVisible`, `0x1800fdb00`): an environment has a load count (`+0x110`) and a visible count (`+0x114`). It is shown while the load count is above zero and the visible count is above zero. One made with `bInitiallyHidden` (`LoadAndShowBiome_Async`'s parameter, kept at `+0x1d0`) starts its visible count at -1 and counts as shown at zero. An entered biome is never made initially hidden (the entry passes false, `0x1802ba601`).
- **Not read:** the fully-unloaded handler's queue and the replicated records it writes on a server; `BootDestinationEnvironment` line by line.
- **Status:** read in code.
- **Reproduce:** `python3 -I scripts/atlas.py enum atlas.json EStreamingAspect EStreamingAspectState`; `atlas.py skel atlas.json --full 0x1802d2eb0 0x1802d0360 0x1802b3c70 0x1800fdb00`; the sheet [`classes/biomes.md`](classes/biomes.md).
- **Date:** 23 Dec 2026.

### RE-093

- **Question:** what does a biome's boot environment load, and when does it let go of it?
- **Answer** (`UBiomeBootEnvironment`, every function read but two helpers):
  - **What it creates** (`Init`, `0x1802ccd50`, and its helper `0x1802ad180`). One streaming level instance per entry of the config's `BootLayers` and `BootLayers_Transient`, and of its `GlobalSublevels` unless those will be inherited. An entry (`FBootLayerConfig`: `Level`, `bShouldStartVisible`, `RequiredGameTag`, `IgnoredGameTag`) is skipped when its required tag is set and not among the game's tags, or its ignored tag is among them. An entry with `bShouldStartVisible` off goes into `InitiallyHiddenLevels`. Each instance (`LoadLevelInstance_Deferred`, `0x1802cf4d0`) is a `ULevelStreamingDynamic` at the start room transform, created not loaded, not visible and not blocking.
  - **Loading and showing are counted.** `LoadedCount_Increment` tells every level to load; `VisibleCount_Increment` from zero shows the boot layers except the initially hidden ones, and the global sublevels while `ShowGlobalSublevels` is on.
  - **Transient boot layers leave after the generator has booted.** `TransientBootLayers_HideAndUnload_Permanent_Async` (`0x1802dbc60`) is called from the transition manager's generator-booted callback (`0x1802ad3f0`): each transient layer loses its streaming events, is hidden and told to unload, and moves to `UnloadedBootLayers_Transient`. From then on it does not count in the environment's states.
  - **Global sublevels are moved, not reloaded, when the next biome can inherit them.** `CanInheritGlobalSublevels` (`0x1802b3fe0`) is true when the console variable `BiomeBootEnvironment.EnableInheritGlobalSublevels` is on (default on, registered as a cheat variable, `0x18001ae40`), a biome is current, and one of the new config's `InheritableGlobalSublevels` is the same package as one of the current environment's global sublevels. At the switch (`0x1802b9600`) `InheritGlobalSublevels` (`0x1802cc960`) then takes each matching level over: `ULevel::ApplyWorldOffset` by the difference of the two start positions, the new start transform on the streaming level, and the level changes lists. The old environment's shutdown no longer unloads it.
  - **Unloading waits when the landscape is busy.** `RequestUnloadAllLevels(bNow)` (`0x1802d3480`) uses `UnloadDelay`, or `BusyLandscapeUnloadDelay` when a loaded level's runtime landscape is busy (`AHMQRuntimeLandscape`, its counter at `+0x4b8`). With a delay it starts a timer and comes back with `bNow`; without one it tells every level not to be loaded and forces a garbage collection on the next tick.
  - **The end.** `Shutdown` gives the bin back, removes the streaming events and removes the levels from the world; `Shutdown_Force_Async` does that once everything reports unloaded.
- **Not read:** `UnregisterAllLevelStreamingHooks` line by line; the numbers in an instance's name; `GetLevelPackageNameToLoad`'s suffix; what `UTouristGameplayStatics::GetGameTags` returns.
- **Status:** read in code.
- **Reproduce:** `python3 -I scripts/atlas.py sheet atlas.json --notes classes/notes.tsv UBiomeBootEnvironment`; `atlas.py skel atlas.json --full 0x1802b3fe0 0x1802cc960 0x1802d3480 0x1802dbc60`.
- **Date:** 23 Dec 2026.

### RE-094

- **Question:** what do the biome manager's remaining functions do, and is there anything in them a mod should know?
- **Answer:** three things.
  1. **A static `OverrideBiome` that nothing sets.** `UBiomeManager::SetOverrideBiome` and `GetOverrideBiome` are static and Blueprint-callable; no shipped Blueprint or level script calls either. While it is set, `EnterBiome` (`0x1802b9259`) and `SetCurrentBiome` (`0x1802d6675`) record that biome as current in place of any real biome they are given; the config and the boot environment passed in stay as they are. `Initialize` (`0x1802cd090`) enters the override at once, but only in boot mode 0 (`SingleRoomPIE`). So it relabels the current biome; it does not change what is loaded.
  2. **Four getters ignore their argument.** `GetBiomeBootEnvironment(Biome)`, `GetBiomeConfig(Biome)`, `GetBiomeLevelGen(Biome)` and `GetBiomeMap(Biome)` return the current biome's object (`+0x178`, `+0x180`, `+0x188`, `+0x190`) whatever biome is passed.
  3. **One getter can crash.** `GetBiomeLevelNameFromId` (`0x1802c3540`) looks the biome up in a table of room-name prefixes built at start-up (`AF_`, `SW_`, `CI_`, `CD_`, `UR_`, `IC_`, `NM_`, `DM_`, `TT_`) and throws for a biome that has none. `GetBiomeDisplayNameFromId` answers `<UNKNOWN: name>` instead.
  - Also: `GetCurrentBiome` is `+0x170`, the previous biome `+0x171`, `GetCurrentBiomeState` `+0x172`; `GetPerBiomeComponentsTag` is the name `BiomeComponents`.
- **Not read:** which biome each prefix belongs to (the table's keys); the six plain name getters beyond their calls.
- **Status:** read in code. Nothing here is tried from a mod.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x180637bc0 0x180639240 0x1802c3540`; `python3 -I scripts/bp-index.py who bp.json SetOverrideBiome` (0 calls).
- **Date:** 23 Dec 2026.

### RE-095

- **Question:** how does a room get loaded, shown, hidden and unloaded?
- **Answer** (`ALevelGenRoomStreamingActor`, one actor per room; 82 of its 83 functions read, 19 of them in part):
  - **Two counts decide** (`GetDesiredTargetState`, `0x180354220`). An active count (`+0x3bc`) and a visible count (`+0x3c0`). Visible count above zero: the room should be `Visible` (2). Else active count above zero: `Hidden` (1), which means loaded and not shown. Else `Unloaded` (0). `IncrementActiveCount`, `DecrementActiveCount`, `Show` and `Hide` change one count and react; `bNeverDecrementActiveCount` and `bNeverDecrementVisibleCount` block the way down.
  - **One step at a time** (`ReactToPotentialNewDesiredState`, `0x180361ed0`). The state (`+0x3d4`) only moves to its neighbour, through a transition (`+0x3d5`: 1 loading, 2 showing, 3 hiding, 4 unloading), and nothing new starts while one runs. Each transition sets the levels' should-be-loaded or should-be-visible and ends in the matching level event: `OnLevelLoaded` → `Hidden`, `OnLevelShown` → `Visible`, `OnLevelHidden` → `Hidden`, `OnLevelUnloaded` → `Unloaded`, each only when every level of the room has got there, and each reacts again.
  - **Ten events** a mod can bind: `OnRoomBeginLoad`, `OnRoomLoaded`, `OnRoomBeginShow`, `OnRoomShown`, `OnRoomBeginHide`, `OnRoomHidden`, `OnRoomBeginUnload`, `OnRoomUnloaded`, `OnRoomBeginShutdown`, `OnRoomShutdown` (`+0x300` to `+0x390`).
  - **The levels.** A room is a list of chunks (`StreamingHandles`, `FLevelChunk`): the main level and each sublevel, every one a `ULevelStreamingDynamic` with a unique instance name, and for some a LOD level. At a load the room's sublevel selector picks the variant (`PrepareForLevelLoads`, RE-086) and answers per chunk whether to load it (`ShouldLoadLevel`) and later whether to show it (`ShouldShowLevel`). Chunks marked `NeverLODs` stay out of this: they are loaded once and leave only at shutdown.
  - **Co-op.** With `Tourist.Online.UseLevelStreamingNetworkActor` (default on) the server writes each answer into a replicated cache entry (`FLevelLoadNetworkCacheEntry`: room, level name hash, `bLoadLevel`, `bShowLevel`, `bFullyCalculated`) and a client takes it from there, and a load waits until the network actor says the room can load (`BeginLoad`, `0x180342510`). `Tourist.Online.ClientLevelLoadDelay` (default 0) delays a client's loads.
  - **Force reload.** `TriggerForceReload` makes the desired state `Unloaded` until the room has unloaded; then the counts decide again. The overseer's `ReloadRoom` and `ResetAndReloadRoom` use it. With the engine's `s.ForceGCAfterLevelStreamedOut` off, a room wanted again while it unloads is taken back without a reload (`HandleReloadingWithNoImmediateGC`, `0x180357e70`).
  - **`IsLoaded` is not "loaded".** As compiled it is true only above `Hidden`, the same as `IsShown` (`0x1803595a0`). A loaded, hidden room answers false.
  - **Who changes the counts.** The generator: `LoadInitialAndAlwaysVisibleRooms`, `ActivateConnectingRooms`, `DeactivateConnectingRooms`, `OnPlayerRoomChanged`, `OnStreamFocusSpatialCellChanged`, by a heuristic (`EStreamingHeuristic`: `Everything` 0, `TwoDeepConnections` 1, `Distance` 2, the default; generator `+0x338`). Also `ARoomOverseer::SpawnCategory`, and `TouristGameplayStatics.ModifyRoomActiveCountAtLocation`, which the mist elevator's Blueprint uses to keep a room in.
  - **The in-game map** (`ULevelGenMapIngame`) answers which room something is in: `GetActorRoomIndex` goes by the actor's level and gives -1 for an actor in the persistent level; `GetPositionRoomIndex` goes by position through a bounds tree; `GetRoomIndexByName` ignores case; `GetRoomStreamingActorByIndex` gives the actor above.
- **Not read:** the generator functions that change the counts (about 13 KB: which rooms each heuristic keeps); `Setup`, `SetupLevelChunk`, `SetupLevelLODs`, `DoBeginLoad`, `BeginShow` and `OnLevelShown` line by line; `AreAllRoomsShown`; the map's geometry (`ULevelGenMap`: 15 of 21 functions).
- **Status:** read in code. Nothing here is tried from a mod.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x180354220 0x180361ed0 0x180342510 0x180357e70`; the sheet [`classes/level-gen-rooms.md`](classes/level-gen-rooms.md); `python3 -I scripts/atlas.py enum atlas.json ERoomState EStreamingHeuristic`.
- **Date:** 23 Dec 2026.

### RE-096

- **Question** (RE-095 left it open): what decides which rooms are loaded, and does the game have its own switches for it?
- **Answer:** the generator decides by a heuristic, and fifteen plain console variables steer it.
  - **Three heuristics** (`EStreamingHeuristic`, kept at generator `+0x338`): `Everything` 0 asks for every room at once (`0x18036bd10`); `TwoDeepConnections` 1 loads the initial rooms and then follows the player's room (`0x18036bed0`); `Distance` 2, the default, does that and also registers the players' streaming focus with a spatial grid, whose cell changes load and drop rooms by distance (`0x18036b9b0`, `OnStreamFocusSpatialCellChanged`).
  - **The initial rooms** (`LoadInitialAndAlwaysVisibleRooms`, `0x18035a1b0`): rooms whose layout entry has `bShouldInitialLoad`; rooms that contain boot layers; with the always-visible switch, rooms tagged `AlwaysShow`; with the root-rooms switch, rooms without a parent that are not tagged `NotInitialLoaded`. Each gets a reason name the room keeps (`InitialLoadReason`).
  - **After that** `OnPlayerRoomChanged` (`0x18035efa0`) lets go of the initial holds and calls `ActivateConnectingRooms` for the room entered and `DeactivateConnectingRooms` for the room left.
  - **The switches**, all registered by the game module with flags 0 (not cheat) and set in no shipped config:

    | Variable | Default | Read by | What it is |
    |---|---|---|---|
    | `HMQ.LevelGenStreaming_Debug_Heuristic` | 2 | the generator's `BeginPlay` | 0 `Everything`, 1 `TwoDeepConnections`, 2 `Distance` |
    | `HMQ.LevelGenStreaming_Debug_Distance` | 14000 | `BeginPlay`, and live in `UpdateStreamerPositionInternal` | "Distance of a room from player needed to start streaming it", for `Distance` |
    | `HMQ.LevelGenStreamingHeight` | 6750 | the same two | height of the player's streaming volume |
    | `HMQ.LevelGenStreamingPlayerForwardPercent`, `…PlayerWidthPercent` | 75, 40 | live | how much of the volume lies ahead and to the sides |
    | `HMQ.LevelGenStreaming_Debug_PlayerRadiusMethod` | 0 | live | not read |
    | `HMQ.LevelGenStreaming_Debug_NeverUnloadRooms` | 0 | `BeginPlay` → every room's `Setup` | by its name the room's `bNeverDecrementActiveCount`: a room once loaded stays loaded |
    | `HMQ.LevelGenStreaming_Debug_NeverHideRooms` | 0 | the same | by its name `bNeverDecrementVisibleCount`: a room once shown stays shown |
    | `HMQ.LevelGenStreaming_Debug_LoadInAlwaysVisibleRooms` | 0 | `BeginPlay` (`+0x33a`) | rooms tagged `AlwaysShow` are loaded with the initial rooms |
    | `HMQ.LevelGenStreaming_Debug_TreatRootRoomsAsInitial` | 0 | `LoadInitialAndAlwaysVisibleRooms` | rooms without a parent count as initial rooms |
    | `HMQ.LevelGenStreaming_Debug_LoadAllAfterInitial` | 0 | `FinishedLoading` | every room is marked for loading after the initial load |
    | `HMQ.LevelGenStreaming_Debug_LODBehavior` | 1 | `BeginPlay`, the room's `Setup` | not read |
    | `HMQ.LevelGenStreaming_Debug_TeleportHack` | 0 | `ATeleport::EnableTeleport`, `DisableTeleport` | not read |
    | `HMQ.LevelGenStreamingDressingHack` | 1 | the room's `SetupLevelChunk` | not read |
    | `HMQ.LevelGenStreaming_Debug_PlayerRadiusMethodInCombat` | 0 | nothing | dead |

  - **Timing.** The five that `BeginPlay` copies (`0x180342740`) are fixed for a biome once its generator has begun play: a change applies to the next biome entered. The never-unload and never-hide switches reach the rooms at their `Setup`, in `ActivateStreamingBehavior` (`0x18033ccdb`).
- **Not read:** `ActivateConnectingRooms`, `DeactivateConnectingRooms` and `OnStreamFocusSpatialCellChanged` line by line (about 6.7 KB: how deep "connecting" goes, how cells map to rooms); `UpdateStreamerPositionInternal`; which of the two never-switches lands in which room flag (taken from the names).
- **Status:** read in code; untested. A plain console variable can be set from the console or from an `Engine.ini` line, as `HMQ.LevelGenCacheForcedSeed` is (RE-004, RE-005, confirmed in game for that one).
- **Reproduce:** `python3 -I scripts/cvars.py "$G/Returnal-Returnal-Win64-Shipping.dll" atlas.json HMQ.LevelGenStreaming`; `python3 -I scripts/atlas.py skel atlas.json --full 0x180342740 0x18035a1b0`; the names in the initialiser at `0x18001d5c0`.
- **Date:** 23 Dec 2026.

### RE-097

- **Question:** which console variables does the game itself have?
- **Answer:** 240 in the game module, listed in [`console-variables.tsv`](console-variables.tsv) with type, default, flags and help text (`scripts/cvars.py`). 150 start with `Tourist.`, 47 with `HMQ.`, 11 with `SuspendAndResume.`, 10 with `Returnal.`.
  - **36 are marked cheat** (flags `0x1`). **The console refuses them in this build:** `FConsoleManager::ProcessUserConsoleInput` returns "not handled" for an object with the cheat flag (Core `0x18007e6c4`). An ini entry for one is skipped unless the caller allows cheating (`OnSetCVarFromIniEntry`, Core `0x180184592`); which callers allow it is not read (in stock UE 4.25 only a developer file that a shipping build does not load). They are registered and can be read by name: the boot screen reads `SuspendAndResume.AutoResume` that way and the game does resume. The level-generation ones (RE-096, RE-004) are not marked.
  - **`SuspendAndResume.*`, all cheat:** `AutoResume` (1), `InitialAutoSaveMode` (1: "0 = None, 1 = OnPlayerRoomChanged, 2 = OnWentToBackground, 4 = OnWentToSuspend, 7 = All"), `InvalidateOnBackground` (1), `InvalidateOnDeactivate` (1), `AllowRevalidate` (1), `SaveParity` (1), `MaxSafeLocationDistance` (500), `CombatRange` (10000), `BiomeWaitCutoff` (3), `ResumeWaitDelay` (1), `TeleportStreamingVolumeSize` (5000). Their readers are not traced yet; they belong to the open questions of RE-078.
  - **Also:** `BiomeBootEnvironment.EnableInheritGlobalSublevels` (cheat, RE-093); `Tourist.Online.UseLevelStreamingNetworkActor` and `…ClientLevelLoadDelay` (RE-095); `Returnal.Player.DisabledWhileWaitingForLevelGen` (1), `Returnal.Player.RemotePlayerSuitType` (2).
- **Limits of the extractor:** it reads the first 0x110 bytes of each static initialiser that registers a variable; three variables come out without a type and one string variable without its flags. Variables registered by other modules (the engine's, the `HMQ*` modules') are not in the list.
- **Status:** the list is read from the module; the console's refusal of cheat variables is read in the Core module. Which variables do anything is known only for those a finding names.
- **Reproduce:** `python3 -I scripts/cvars.py "$G/Returnal-Returnal-Win64-Shipping.dll" atlas.json > console-variables.tsv`.
- **Date:** 23 Dec 2026.

### RE-098

- **Question** (RE-078 left it open): what writes the pending saves, what happens to them when the game ends, and what is in a resume point?
- **Answer:**
  - **One place writes saves: the game instance's tick** (`0x1805194f0`, our name `UTouristGameInstance::Tick`). The three saves' changed events only note a priority (`+0x6b0`) and a mask (`+0x6b1`: 1 profile, 2 suspend, 4 validity). The tick writes when no write is running and the wait is over: at once for priority 4, or when nothing was saved yet; otherwise once a delay by priority has passed since the last save: **1 second for priority 3, 30 seconds for priority 2, 300 seconds for anything lower** (`+0x69c`, `+0x6a0`, `+0x6a4`, set in the constructor, `0x18077cea0`).
  - **Nothing starts a write at exit.** The write function (`0x180503630`: each save's `WriteToMemory`, then the platform write as a task-graph task, `0x1805142d0`) has one caller, that tick; `WriteToMemory` has no other user; and the game instance's own `Shutdown` (`0x180516180`) starts no write. So a change still waiting for its delay when the process ends is lost, whether the game ends by the console `quit`, a closed window or a crash. Whether a write already handed to the task graph still finishes at exit is not read.
  - **Profile and resume point travel together** ("parity", `SuspendAndResume.SaveParity`, default 1, cheat-marked). When the mask holds the profile or the suspend save, the tick first asks `ShouldPostponeSaving` (`0x1804dcbf0`): with a valid resume point on record and no new one possible right now (any reason of RE-078's table), the save waits and only a pending validity save goes out. Otherwise it makes a new resume point (`CreateResumePoint`, when `ShouldCreateResumePointDuringSaving`, `0x1804dc9d0`) and writes both. So the profile on disk never runs ahead of the resume point on disk.
  - **A room change is what usually triggers it.** `Initialize` (`0x1804c81b0`) sets the auto-save mode from `SuspendAndResume.InitialAutoSaveMode` (1: on a player room change; the bits for background and suspend have no code on PC). `OnPlayerRoomChanged` → `AutoSave(2)` (`0x1804b07c0`) marks the profile dirty with priority 2; the tick does the rest. So after a room change the new resume point is written once 30 seconds have passed since the last save, not at once.
  - **What a resume point holds** (`SaveSuspendData`, `0x1804d8490`; the suspend save's `FSuspendAndResumeData`, 1,104 bytes), each block filled by its owner:

    | Block | Filled by |
    |---|---|
    | `ProgressManagerData` | the progress manager |
    | `SublevelSelectorData` (per room) | each room's sublevel selector: the variant in use (RE-086) |
    | `PersistenceBiomeData` | the master overseer (`SavePersistenceDataToSaveGame`) |
    | `BiomeTransitionData` | the biome manager: biome, layout path and seed (RE-080) |
    | `PlayerStateData` | the player character |
    | `AngenRoomActivationData` | the room activation manager |
    | `LevelGenMapData` | the doors, and the respawn information of despawnable actors |
    | `HouseData` | the house manager |
    | `CycleFlags` | the game instance's cycle flags |
    | `SocialGhostManagerData` | the social ghosts |

    plus `ResumePointCreationTime`.
  - **A resume in order** (RE-078 has the checks): the boot screen calls `ResumeStarted` (failure count up, player invulnerable) and `LoadPlayerSuspendData` (cycle flags, player), then enters the biome from the saved transition data; the transition screen calls `LoadWorldSuspendData` (fog override at the saved spot, houses, ghosts); the player is teleported to the saved location with `SuspendAndResume.TeleportStreamingVolumeSize` (5000) as the area that must be loaded first; when the entry has finished the boot screen calls `ResumeCompleted` (failure count 0, invulnerability off, `OnResumeCompleted`) and shows the resumed notice (`WBP_BootMenu` `m 7254`–`m 7346`).
  - **The eleven variables:** `InitialAutoSaveMode`, `SaveParity`, `CombatRange`, `MaxSafeLocationDistance`, `TeleportStreamingVolumeSize` are read as above; `AutoResume` is read only by the boot screen, by name; `InvalidateOnBackground`, `InvalidateOnDeactivate` and `AllowRevalidate` only matter to handlers nothing fires on PC; `BiomeWaitCutoff` and `ResumeWaitDelay` have no reader. All eleven are cheat-marked (RE-097).
- **What this means for the open launch of RE-078:** nothing new. That folder's files on disk already had the flag and the launch still began a new cycle, so a save lost at exit is not the explanation.
- **Not read:** the write task itself (`0x1804f1370`) and what happens to it at exit; the rest of the tick.
- **Status:** read in code.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1805194f0 0x180503630 0x1804dcbf0 0x1804dc9d0 0x1804b07c0`; `python3 -I scripts/atlas.py sheet atlas.json --notes classes/notes.tsv USuspendAndResume`; `python3 -I scripts/cvars.py DLL atlas.json SuspendAndResume.`.
- **Date:** 23 Dec 2026.

### RE-099

- **Question:** what happens, in order, between a restart request and the new cycle?
- **Answer:**
  1. **The request** is `TouristGameInstance.RestartGame(ManualRestart, ForceBiome, ForceBiomeConfig)` (`0x180513b30`). Native callers: the game-over screen being dismissed (`ATouristPlayerController::ServerOnDismissGameOver_Implementation`), the pause menu's Restart Cycle (`UPauseMenu::RestartGame`) and the invite-joining screen. Blueprint callers: four cinematics, the ship's time travel and the challenge manager. It posts statistics for a manual restart (and resets the saves outside the normal SKU mode, RE-017), clears the suspend data if a resume point is valid, empties the cycle flags, sets a forced restart biome or config on the biome manager, and calls the game mode.
  2. **The game mode** (`ATouristGameMode::RestartGame`, `0x180513a20`) broadcasts the game instance's restart event (`USuspendAndResume::OnRestartGame` listens: the resumed-cycle mark goes off). In FastBoot, the shipped mode, it sets the game state's state to 4 and calls `BiomeRestartGamePrepare`; in the other boot modes it reopens the current level (`ReloadLevel`, `0x180512f60`).
  3. **Prepare** (`0x1804f0a30`): the transition screen starts for the restart biome's config. On a generated map a repeating timer then waits until the biome state is 2 (`BiomeRestartGameTimer`, `0x1804f1100`).
  4. **Start** (`0x1804f0e20`): the game state resets the level, and the restart biome is entered with `EnterBiome_Async(config, …, 'None')` (or the biome loader's `PerformBiomeTransition` in transition system 1). From here it is the entry of RE-079.
  5. **When the new biome starts booting** (`HandleBiomeStateChanged`, `0x180502640`): the match state is set and `StartMatch` called, the screen fades in, the game state's state becomes 2.
  - **The restart biome is used up.** `GetRestartBiome(true)` and `GetRestartBiomeConfig(true)` (`0x1804fe930`, `0x1804fe990`) clear the biome manager's override after reading it, unless it is the Tower (13 or 14). So a restart biome set by a Blueprint or a debug menu holds for one restart; the Tower's holds until something else sets it. Without an override the rule of RE-007 picks the biome.
- **Not read:** the challenge branch of the prepare step; `HandleMatchHasEnded`, `RestartPlayer`, `FinishRestartPlayer` and the two actor sweeps line by line; the three native callers themselves.
- **Status:** read in code.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x180513a20 0x1804f1100 0x1804fe930`; `atlas.py skel atlas.json --brief 0x180513b30 0x1804f0a30 0x1804f0e20`; `python3 -I scripts/bp-index.py who bp.json RestartGame`.
- **Date:** 23 Dec 2026.

### RE-100

- **Question:** does the game have its own way to fix the generator's seed?
- **Answer:** yes, two switches on the game instance, both reflected, used in the shipped content only by the debug widget `WBP_MegaDebug`.
  - **Fixed dungeon seed:** `DefineFixedDungeonSeed(NewSeed)` stores a number (`+0x4fc`), `EnableFixedDungeonSeed(bEnable, bSticky)` turns it on (`+0x4f8`, `+0x4f9`); `GetFixedDungeonSeed` and `IsDungeonSeedFixed` read them back. Off by default.
  - **Fixed level-generation parameters:** `EnabledFixedLevelGenParameters(Params, bEnable, bSticky)` stores a whole `FLevelGenParameters` (`bInitialized`, `RandomSeed`, `InventoryData`, `GameState`); `IsLevelGenParametersFixed` and `ConsumeFixedLevelGenParameters` belong to it. The offline generation tool sets these (`AOfflineLevelGenManager::UpdateSeedAndParameters`).
  - **Where they are used** (`ATouristGameState::UpdateLevelGenParameters`, `0x1805526d0`, called when a game state initialises and at each generation start, RE-079): fixed parameters win and replace everything; else the fixed dungeon seed replaces the seed and the rest comes from the profile (`UpdateLevelGenParametersFromSave`, `0x180552820`: inventory and persistent game state). A switch that is not sticky is turned off by the first use.
  - **Without them** the seed is drawn when a game state initialises: `UTouristHelperLibrary::GetFullRandomInt` (`0x1805e4360`), three calls of `rand()` (`PostInitializeComponents`, `0x18054154b`). After a map is generated the game state takes over the generator's own seed (`OnMapGenerated`, `0x18053ec9e`).
  - **What the seed feeds:** `GetLevelGenerationSeed()` is what `BP_AngenLevelGen` passes to `SetRandomSeed` (RE-082): the generator's stream. That is live generation, and in challenge mode the pick of the layout file and layout. A story biome loaded from the layout cache picks with `rand()` or the forced-seed variable (RE-004), so this seed does not pin a cached layout.
- **Not read:** `ConsumeFixedLevelGenParameters` and the parameter copy line by line. `WBP_MegaDebug`'s use is in RE-105: a check box calls `EnableFixedDungeonSeed(checked, true)` and a text field `DefineFixedDungeonSeed`.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1805526d0 0x180552820 0x1805e4360 0x18077de40`; `python3 -I scripts/bp-index.py who bp.json EnableFixedDungeonSeed`.
- **Date:** 23 Dec 2026.

### RE-101

- **Question:** what can put text on screen in this build from a UE4SS Lua mod (asked by SpeedrunKit for a toggled overlay)?
- **Answer:** a game widget added to the viewport. The HUD canvas, on-screen debug messages and the debug HUD are all dead.
  - **The HUD canvas: no.** The game's HUD is `ATouristHUD` (`AHMQHUD`, then the engine's `AHUD`), with the Blueprint children `BP_HUD_C` (`Gameplay/Game/BP_HUD`) and `BP_BenchmarkHUD_C` (`UI/Benchmark/BP_BenchmarkHUD`). It does not override the draw call: slot `+0x6d0` of its virtual table (`0x1809cebc8`) is `AHMQHUD::DrawHUD`, a plain jump to the engine's `AHUD::DrawHUD` (`0x1807009a0`), which ends in `ReceiveDrawHUD` (`0x180c30cd0`: `FindFunctionChecked`, then `ProcessEvent`). No Blueprint of the game implements `ReceiveDrawHUD` (none of the 5,582 dumps), and `ProcessEvent` returns before calling anything when a function is not native and has no script (CoreUObject `0x180204aaa`–`0x180204af4`: flag `0x400`, else script length `+0x68` equal to zero). So no reflected function runs while the canvas is valid, and a hook on `ReceiveDrawHUD` has nothing to fire on. That `AHUD::DrawText` and `DrawRect` draw nothing outside that moment is the engine's documented behaviour (`IsCanvasValid_WarnIfNot`, `0x1807162c0`), not read here.
  - **On-screen debug messages: no.** `UKismetSystemLibrary::PrintString` and both `UEngine::AddOnScreenDebugMessage` overloads are the engine's shared empty function (`0x1803010c0`, one `ret`). What the debug settings menu prints after a click ([`developer-menus.md`](developer-menus.md)) goes through `PrintString`, so it never shows either.
  - **The game's debug HUD: no.** `ToggleDebugHUD` is empty (RE-027), and `DebugHUDWidgetClass` (`+0x458`) is written by the constructor and read by nothing.
  - **A game widget: yes.** `WBP_BorderHeadingText_C` (`/Game/UI/Common/WBP_BorderHeadingText`): parent is the plain `UserWidget`, and its tree is one `TextBlock`, `TextWidget`, at the root. Functions: `SetText(Text)`, `SetFontSize(FontSize)`, `SetFontFamily(Font)`, `SetShadowOffset(ShadowOffset)`, `SetShadowColorAndOpacity(LinearColor)`. Variables: `HeadingText`, `FontSize`, `Bold`, `ShadowOffset`, `ShadowColorAndOpacity`; `PreConstruct` applies them. `SetFontSize` also pads a parent `BorderSlot`; with no parent the cast fails and it ends there. Twenty packages use the class, among them the HUD's `WBP_PlayerInfo`, `WBP_PlayerHealth_Rectangle` and `WBP_EnemyHealth_Rectangle`, so it is loaded whenever the HUD is.
  - **The stock functions around it exist** in the UMG module (each has its exec thunk exported): `WidgetBlueprintLibrary:Create`, `UserWidget:AddToViewport`, `SetPositionInViewport`, `SetAlignmentInViewport`, `Widget:SetVisibility`, `SetRenderOpacity`, `RemoveFromParent`, `TextBlock:SetText`, `SetFont`, `SetColorAndOpacity`, `PanelWidget:AddChild`, `VerticalBox:AddChildToVerticalBox`.
  - **Other small text widgets:** `WBP_DecorationText_C` (`UI/HUD`: one `TextBlock_72` in a canvas panel; `SetText`, `SetWidgetStyle`), `WBP_Watermark_Name_C` (`UI/Watermark`: an image and the text `PlayerName_Watermark`; `SetText`).
  - **Fonts** (cooked `Font` assets): `/Game/UI/Fonts/` holds `SourceCodePro-SemiBold_Font`, `SourceCodePro-Bold_Font`, `Decima_20Mono_Font`, `Decima_20Pro_Font`, `Erbaum-Medium_Font`, `CourierNew_Font`, `arial_Font`, `ChildsPlayAgeSevenOT_Font`, `RogueIcons_Font` and `DebugTextFont` (137 KB inside the asset, so probably a baked font), and fifteen more under `Localization/`; the engine's are `/Engine/EngineFonts/Roboto` and `RobotoDistanceField`. `WBP_BorderHeadingText` uses `Decima_20Pro_Font`, and `Erbaum-Medium_Font` when `Bold`.
  - **Messages the game shows by itself** (static, reflected, on `TouristHUD`; each has one or two callers in the shipped content): `HUDShowNotificationMessage(WorldContextObject, Message, bLargeComms)` (`0x1805b3480`, a comms notification of the HUD's `MessageNotificationClass` or `LargeMessageNotificationClass`), `HUDShowOverlayNotification(WorldContextObject, Message, Duration)` (`0x1805b3530`, the overlay's `ShowOverlayCommsMessage`, which `WBP_OverlayHUD` implements with a comms frame), `HUDLogMessage(WorldContextObject, Message, Type)` (`0x1805b2fc0`; `EHUDLogMessageType` Generic 0, Important 1, Warning 2). These come and go; they are not a standing overlay.
  - **Text at a place in the world:** the engine's `AHUD:AddDebugText` kept its body in this build (`0x1806eedc0`), and `AHUD::PostRender` draws the list every frame while the HUD has a player (`0x180718673` calls `DrawDebugTextList`, `0x180700390`). The text hangs on an actor in the world, not at a screen position.
  - **The game's own performance overlay** is `WBP_HUDPerformance_C` (`UI/HUD/Performance`; FPS, CPU, GPU, latency, RAM and VRAM text blocks, Windows only, shown by a profile setting). Its tick rewrites its values, so it is a model for placement, not a canvas for other text.
- **Hypotheses (engine and UE4SS knowledge, not read):** one text block shows several lines when the text has line breaks; a widget tree can be built at run time (a bare `UserWidget`, its `WidgetTree`, a `TextBlock` as `RootWidget`), which the widget above makes unnecessary.
- **Not read:** `IsCanvasValid_WarnIfNot`; the look and life of the three messages; `AddDebugText` in use and whether the debug canvas exists here.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/pe.py "$G/Returnal-Engine-Win64-Shipping.dll" export 'PrintString'` and `export 'AddOnScreenDebugMessage'` (three symbols, one address); `python3 -I scripts/pe.py "$G/Returnal-Returnal-Win64-Shipping.dll" iat 0x1808a8570`; `grep -l ReceiveDrawHUD <bpdump>/*.txt` (nothing); `python3 -I scripts/bp-index.py pkg bp.json WBP_BorderHeadingText`; `python3 -I scripts/atlas.py skel atlas.json --brief 0x1805b3480 0x1805b3530 0x1805b2fc0`.
- **Date:** 23 Dec 2026.

### RE-102

- **Question:** does the game keep a cycle timer, and when does it start, stop and carry over?
- **Answer:** yes, "gameplay time", kept by the game state's `ProgressManager` (`ATouristGameState +0x448`) as two world times: start (`+0x430`) and end (`+0x434`, −1 while it runs).
  - **Reading it:** `UTouristGameplayStatics::GetGameplayTime(WorldContextObject)` (`0x1804fac40`): end minus start once stopped, else now minus start, never below 0; 0 without a game state (`0x18040e550`).
  - **Which clock:** the world's float at `+0x5f8`. The engine's own HUD code reads `TimeSeconds` at `+0x5f0`, so by the engine's field order this is `RealTimeSeconds`, which neither pauses nor dilates. **Hypothesis** until seen in game: the timer keeps running in the pause menu.
  - **Start** (`0x180427540`): called by `UTouristGameplayStatics::GameplayIntroVideoFinished` (which `BP_AFSWCinematicSelector` and `BP_TTCinematicSelector` call once the screen is no longer fading) and by `USuspendAndResume::ResumeCompleted`. It marks gameplay active (`+0x439`) and sets start to now, except when the game instance has the flag `RestartGameContinueCycle` or the game state is a resumed cycle (`+0x73d`): then the clock is left alone and the flag cleared. Either way it broadcasts `OnGameplayStarted` (`+0x1e0`).
  - **Stop** (`0x18040b4b0`): called by `UTouristGameInstance::RestartGame`, `ATouristGameState::OnRep_CurrentGameState` (two places) and `UPauseMenu::ExitToMainMenu`. Only when the clock runs. Without `RestartGameContinueCycle` it sets end to now, zeroes the four room totals (`+0x418` to `+0x424`) and calls the game state's `ResetCycle`, a Blueprint event that `BP_GameState` implements. Either way it broadcasts `OnGameplayEnded` (`+0x1f0`).
  - **Carried across a resume:** `UProgressManager::OnBiomeStateChanged` (`0x180419010`), on Running with a usable resume point, sets start to now minus the saved elapsed time, next to the saved room sets. The suspend save keeps them in `FProgressManagerSaveData`: `GameplayStartTime`, `GameplayEndTime`, `bResetGameplayTimePending`, `CurrentPlayerRoomIndex`.
  - **Challenge mode restarts it:** `ChallengeModeBegin` (`0x1804047b0`) sets start to now; `ChallengeModeEnd` (`0x180404800`) arms a restart for the next biome that reaches Running (`+0x438`, saved as `bResetGameplayTimePending`).
  - **The game shows it itself.** `USessionTimeWidget::DelayTick` (`0x1805a8040`) writes it as `%02d:%02d:%02d.%d` (hours, minutes, seconds, tenths) into `TextBlock_Time` of `WBP_SessionTime`, which sits in `WBP_HUDBase` and is hidden by the profile's `UIHidableElements.bHideSessionTime` (`HideSessionTime`; the HUD and two settings screens refer to it). The game-over screen's cycle time is the same getter (`WBP_PlayerLevelStats.SetCycleTime`).
- **Not read:** which restarts set `RestartGameContinueCycle`; the default of `bHideSessionTime`. The states that stop the clock are GameOver and LevelComplete (RE-107).
- **Status:** read in code; untested. The pause behaviour is a hypothesis.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1804fac40 0x18040e550 0x180427540 0x18040b4b0 0x1805a8040`; `python3 -I scripts/bp-index.py who bp.json GetGameplayTime`; `python3 -I scripts/pe.py "$G/Returnal-Returnal-Win64-Shipping.dll" str 0x180981dc8`.
- **Date:** 23 Dec 2026.

### RE-103

- **Question:** which reflected getters give the values a runner watches: integrity, Obolites, proficiency, deaths and the room the player is in?
- **Answer:** all are plain reads of a field, reachable from the player character or through a static function.
  - **Integrity:** `UHealthComponent::GetHealth()` (`+0x2ac`) and `GetMaxHealth()` (`+0x31c`), both floats; also `GetHealthPercent`, `GetRawMaxHealth`, `GetDefaultMaxHealth`. The component is the character's `HealthComponent` (`ATouristCharacter +0x668`). Its events: `OnHealthChanged` (`+0x1c8`), `OnMaxHealthChanged` (`+0x1d8`). How the HUD scales the floats is not read.
  - **Obolites (candidate name):** `UInventory::GetMoney()` (`0x180395050`) returns entry 5 of the inventory's `Keys` array (`+0x2b0`), which is `EInventoryKeyType::Currency`. The inventory is the player character's `Inventory` (`APlayerCharacter +0xee8`); it broadcasts `OnMoneyAmountChanged` (`+0x1e0`). `GetKeyAmount(KeyType)` reads the others: DoorKey 1, BossKey 2, Fragment 3, BiomeKey 4, Currency 5, SkillNodeCurrency 6, SkillNodeKey 7.
  - **Proficiency:** the player character's `ProficiencyComponent` (`+0x1060`): `GetLevel()` (`Level`, `+0x180`), `GetLevelPoints()`, `GetMaxLevel()`, `GetUltimateMaxLevel()`, `IsMaxLevel()`; the properties `LevelPoints` (`+0x188`) and `LevelPercent` (`+0x190`); the events `OnLevelChanged` (`+0x168`) and `OnPointsChanged` (`+0x158`). `APlayerWeapon::GetProficiencyLevel()` (`0x180572ff0`) returns the owner's same number. **The level a weapon is made at** is that level, plus 1 (85%) or 2 (15%) for an `Improved` pickup and plus 3 in a shop, capped at the maximum (RE-064).
  - **Deaths:** `UTouristGameplayStatics::GetPlayerDeathCount(WorldContextObject, Biome)` (`0x1804fd570`) reads the profile's stat `Death` for biome 0 and `Death_<biome name>` for a biome, from the profile's `Stats` (`+0x438`); biome 14 gives 0. It only reads. Nine Blueprints use it.
  - **The room:** `UTouristGameplayStatics::GetLocalPlayerRoomIndex(WorldContextObject)` (`0x1804fbcf0`) returns the progress manager's local room (`+0x258`): −1 without a game state, 0 in single-room mode. `UProgressManager::GetLocalPlayerRoom()` reads the same field; `APlayerCharacter::GetCurrentRoomIndex()` reads the character's own copy (`+0x128c`).
  - **The room's name:** `UTouristHelperLibrary::GetRoomNameByIndex(WorldContextObject, RoomIndex)` (`0x1805f3170`) returns the current biome map's `GetRoomName` as a name, or one of `<none>`, `<No biome>`, `<GameState was not valid>`, `<WorldContextObject was not valid>`, `<Single room PIE>`. The map's other queries are in RE-095.
  - **Room counters** on the progress manager: `GetTotalExploredRooms`, `GetTotalClearedRooms`, `GetBiomeExploredRooms`, `GetTotalCombatRoomActivations`.
  - **Time:** RE-102.
- **Not read:** whether the room index is the index in the layout file's room list (RE-045) or in the placed map; `GetRoomNameByIndex` between its fallbacks.
- **Status:** read in code; untested. "Obolites" for `Currency` is a candidate until a value is compared in game.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1804fbcf0 0x180572ff0 0x180395050 0x1800d5e20 0x1800d8050 0x1804fd570`; `python3 -I scripts/atlas.py enum atlas.json EInventoryKeyType`.
- **Date:** 23 Dec 2026.

### RE-104

- **Question:** which reflected functions fire on a death and on a cycle's start and end, so a mod can count them without the hook CutRooms and TheiaFight already use (`HandlePlayerDeath`)?
- **Answer:** the game's own bookkeeping points, each called through reflection.
  - **What a hook sees** (the rule behind the list): a handler bound to a dynamic delegate (the binding leaves a `&Class::Function` text in the module, and a broadcast runs each handler through `ProcessEvent`); a net event, which native code calls through a generated stub that calls `ProcessEvent` (for example `0x1807b1000`); a Blueprint event that has a script. A net-multicast hook was seen working in game (RE-074).
  - **Death, counted by the game:** `ATouristPlayerState:MulticastRecordLastCharacterDeath()` (net multicast, no parameters, body at `0x180417b80`). `ATouristGameState::OnPlayerDeath` calls it (`+0x89e`, further down than its `TriggerGameOver` call); it adds to the stats `Death` and `Death_<biome>` (RE-103) and marks the profile dirty. By its name it also records where the death happened; that part is not read.
  - **Death, as it is handled:** `USuspendAndResume:OnPlayerDeath(Character, DamageEvent)`, bound when the local player is possessed (`0x1804cd8c0`) to the player character's `OnDeathHandling` (`+0x2eef0`), which `APlayerCharacter::HandlePlayerDeath` broadcasts (`+0x8f0`): it fires inside the function the other mods hook. `ATouristPlayerState:ServerOnCharacterDeath(DeathLocation)` is a net event that the controller's `HandlePlayerDeath` and `OnCharacterDeath` call; it leads to the game state's death handling (RE-107). `UPlayerHUDInfo:Death(DamagedActor, DamageEvent)` is bound in `AttachToTarget`; to which delegate is not read.
  - **Cycle start and end:** `ATouristHUD:GameplayStarted()` and `ATouristHUD:GameplayEnded()`, bound in the HUD's `BeginPlay` (`0x1805a3bf0`) to the progress manager's `OnGameplayStarted` (`+0x1e0`) and `OnGameplayEnded` (`+0x1f0`), RE-102. `GameplayStarted` also fires after a resume and after a continue-cycle restart; inside the hook `GetGameplayTime` near zero marks a fresh cycle, since the clock is set before the broadcast.
  - **Cycle end, clock stopped:** `BP_GameState_C:ResetCycle` (`/Game/Gameplay/Game/BP_GameState`), the Blueprint event the stop calls when the cycle does not continue.
  - **Restart:** `USuspendAndResume:OnRestartGame()`, bound in `Initialize` to the game instance's restart event (`+0x318`, RE-099); `ATouristPlayerController:ServerOnDismissGameOver()`, the net event behind the game-over screen's dismissal.
  - **Room and biome, from the same `BeginPlay`:** `ATouristHUD:PlayerRoomChanged(PlayerState, NewRoomIndex, OldRoomIndex)` on the progress manager's `OnPlayerRoomChanged` (`+0x170`); `ATouristHUD:BiomeStateChanged(Biome, NewBiomeState)` on the biome manager's `OnBiomeStateChanged` (`+0x150`).
- **Not read:** whether a second life (a revive) reaches `ATouristGameState::OnPlayerDeath`; who calls the two `HandlePlayerDeath` functions; the delegate behind `UPlayerHUDInfo:Death`.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x1805a3bf0 0x1804cd8c0 0x180417b80`; `python3 -I scripts/pe.py "$G/Returnal-Returnal-Win64-Shipping.dll" find-str '&ThisClass::GameplayStarted'`; `grep -l '^== Export [0-9]*: ResetCycle (Function)' <bpdump>/*.txt`.
- **Date:** 23 Dec 2026.

### RE-105

- **Question:** what is "Mega Debug", how was it opened in development, and what would its controls do in this build?
- **Answer:** it is the developers' in-game debug menu, a widget that still ships whole. Nothing in the retail build can show it, and about half of what it calls is compiled to nothing.
  - **Where it lives:** `UI/DebugUI/WBP_MegaDebug` (plain `UserWidget`) is a child, `WBP_MegaDebug_Widget`, of the screen `UI/DebugUI/WBP_DebugUIBase` (an `HMQScreenWidget`). `BP_HUD` names that screen as its `DebugHUDWidgetClass`, so both classes load with the HUD. Its panels: the debug settings menu itself (`WBP_SettingsMenu`, class `WBP_DebugSettingsMenu_C`, RE-087), `WBP_MegaDebugBiomeSetup`, `…AimAssist`, `…Entitlements`, `…Interactables`, `…MetaModifiers` (curses, parasites), `…PlayerLoadout`, `…WeaponSpawner`, a voice-chat panel.
  - **How it was opened:** the debug key table in `DefaultInput.ini` binds F6 to `OnRelease OpenDebugMenu` and both stick clicks to `CheckGamepadDebugButtons` (`0x1804f18b0`: both held for `DebugMenuHoldThreshold` seconds, then `OpenDebugMenu`). `UTouristCheatManager::OpenDebugMenu` (`0x18050f400`) finds the controller's `ATouristHUD` and calls `ToggleDebugHUD`. The screen closes the same way: F6, or its close key held, runs `ExitTriggered`, which calls `ToggleDebugHUD` again.
  - **Why nothing shows it here:** `ToggleDebugHUD` is an empty function (`OpenDebugMenu`'s last call goes to the module's shared `ret` at `0x180088090`); `DebugHUDWidgetClass` is read by nothing (RE-101); the engine does not run debug key bindings in this build (RE-106). **Correction:** the cheat manager does not create the widget. The `Create` and `AddToViewport` in `BP_CheatManager` (`m 6666`–`m 6982`) are `ReceivePlayMedia` making a media player.
  - **What a mod can do:** create `WBP_MegaDebug_C` with `WidgetBlueprintLibrary:Create` and add it to the viewport. `Construct` runs the whole set-up once (the lists of collectibles, enemies, notifications, biomes, auto-save modes and debug keys); `NotifyBecomeVisible` fills the spin boxes and gives the first button the focus. `mods/MegaDebug` does this; not run. The developers' own route would be `PushScreenByClass(WBP_DebugUIBase_C)` on the screen manager; how to pop it again is not read.
  - **While it is open** its tick stops the local player's movement every frame. The game is not paused.
- **The controls, by what they call.** "Console" means `ExecuteConsoleCommand`, which needs a cheat manager on the controller (RE-106).

| Control | Calls | In this build |
|---|---|---|
| Rooms list, teleport button; host and client variants | `FillRooms` (the current map's `GetRoomCount`, `GetRoomName`), `TeleportToRoom` (a teleporter's room object data, else `GetRoomTeleportLocation`), `TeleportPlayers` (resets the kill-Z, `NetSetTransform`, sets location and control rotation, spawns `BP_PlayerTeleportPlatform_C`) | every native has a body |
| Switch biome | FastBoot only: `SetRestartBiomeConfig` and the Tower flags (`TTPhase0Complete`…, `TTSkipToP2`, `TTSkipToP3`), then `EnterBiome_Async(config, 2, None)`; with transition system version 1, `BP_BiomeLoader.Perform Biome Transition`. In other boot modes it only prints | alive (RE-079) |
| Fix dungeon seed box, seed field | `EnableFixedDungeonSeed(checked, true)`, `DefineFixedDungeonSeed(n)` | alive (RE-100) |
| Reveal minimap | `AMinimapPainter::ShowAllRooms(true)` | alive (1,688 bytes) |
| Rich, clarity, keys | console `ModifyMoney 9999`, `SetClarity 99`, `ModifyPlayerKeys DoorKey 99` (and the co-op client's `ServerRelay` calls) | alive |
| Clear GEs | removes active gameplay effects tagged `Status` and `Player`, then `CheckUpdate_Swamp_Injured_State` | alive |
| Save suspend data; auto-save boxes | `CreateResumePoint`; `USuspendAndResume::SetAutoSaveMode(flags)` | alive |
| First person; enemies can see; TGGI; minimap update | console `ToggleFirstPersonCharacter`, `ToggleEnemiesCanSee`, `ToggleTGGI`, `ToggleMinimapUpdate` | alive |
| Post-process and SDF toggles | `TogglePostProcessMaterial`, console `Foliage.CullAll`, `r.VolumetricFog`, `NGP.Rendering.Enabled` | the Blueprint part is alive; the variables are the engine's, not read |
| Set controller | `SetPlayerControllerID` on the local controllers | engine function |
| "What is this" mode | flips `bWhatIsThisMode` on the local player characters | sets the property; its reader is not read |
| Last blocked by | toggles the tweakable `tourist__player__debug_last_move_blocked_by` | the name is in the module; its reader is not read |
| **Max abilities, Reset abilities** | console `MaxPlayerAbilities`, `ResetPlayerAbilities` | alive; **writes the profile** |
| **Toggle dev save, Disable dev save** | console `SetDeveloperSaveGame`, `ClearDeveloperSaveGame` | alive; **writes the profile** |
| **Reset save** | `ResetSaveGame(self, false)` | alive; **wipes all three saves** (RE-090) |
| **Ciphers box** | `UpdateThingStatsByName(name, 1, n, 3)` | alive; **writes thing stats** |
| **Start challenge, set tier, cycle tier** | `ChallengeManager.StartChallenge`, `DEBUG_SetTier`, `DEBUG_Randomize` | alive; **touches the daily challenge** |
| God mode; enemy demigod | console `ToggleGodMode`, `ToggleEnemyDemigodMode` | **empty** |
| Demigod, duo demigod, one-shot, infinite ammo, alt-fire, lock-on, weak points, damage numbers | `DebugToggle…` (eight functions) | **empty** |
| Kill all enemies; spawn enemy; drop collectible | `DebugKillAllEnemies`, `DebugSpawnEnemy`, `DebugSpawnCollectible` (the two selectors only store a type) | **empty** |
| Slowdown slider | `TouristSetDebugTimeDilation` | **empty** |
| Notify; map copy and paste | `DebugShowNotification`, `DebugExportMapToClipboard`, `DebugImportMapFromClipboard` | **empty** |
| Entitlement boxes | console `Tourist.PreOrderOverride`, `Tourist.DigitalDeluxeEditionOverride` | **nothing**: the two variables are in none of the 250 binaries (RE-036, re-read) |
| Close | `ToggleDebugHUD` | **empty** |
| Stat buttons | console `Stat none`, `slow`, `Uobjects`, `fps`, `game` | engine; not read |

  - **Feedback is invisible:** the menu's messages ("Failed to find teleport target.", "Ignoring biome switch, not in fast boot mode.") go through `PrintString`, which is empty (RE-101).
- **Not read:** the 63 KB graph of `WBP_MegaDebugBiomeSetup` and the other panels function by function (the weapon spawner is in RE-074); `TeleportToRoom` and `FindTeleporterActor` line by line; the screen-stack route's pop.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/bp-index.py pkg bp.json UI/DebugUI/WBP_MegaDebug` and `… WBP_DebugUIBase`; `grep DebugHUDWidgetClass <bpdump>/Gameplay~Game~BP_HUD.txt`; `python3 -I scripts/atlas.py skel atlas.json --full 0x18050f400 0x1804f18b0`; the control table from the event graph of `<bpdump>/UI~DebugUI~WBP_MegaDebug.txt`.
- **Date:** 23 Dec 2026.

### RE-106

- **Question:** which of the cheat manager's commands still do something, and do the developers' debug keys work?
- **Answer:** most commands kept their code; the god modes and spawners did not; the debug keys cannot fire.
  - **The count.** `UTouristCheatManager` has 158 reflected functions. 127 have code of their own (three of them a single jump). 23 are empty: their thunks read the arguments and call the module's shared `ret` (`0x180088090`). Seven are Blueprint events, of which `BP_CheatManager` implements five (`SetLoadout`, `ReceivePlayMedia` and the three Tower elevator ones). One getter is folded into its thunk.
  - **Empty:** `ToggleGodMode`, `ToggleDemigodMode`, `ToggleDuoDemigodMode`, `ToggleEnemyDemigodMode`, `ToggleOneshotMode`, `SpawnEnemy`, `SpawnCollectible`, `SetInfiniteAmmo`, `ToggleDebugInfo`, `ToggleDebugMusicInfo`, `ToggleFlashLight`, `ToggleRoomEnemyDebug`, `EndTutorial`, `SocialDump`, `DebugVivox`, `JoinEchoChannel`, `LeaveEchoChannel`, `ApplyTestPersistenceSnapshot`, `CaptureTestPersistenceSnapshot`, `MPSetRank`, `MPSetRankProgress`, `MPSetRewardTier`, `MPSetRewardTierProgress`.
  - **With code**, among others: `KillAllEnemies`, `KillAllEnemiesEverywhere`, `DamageAllEnemies`, `KillTouristPlayer`, `DamageTouristPlayer`, `ModifyMoney`, `ModifyPlayerKeys`, `ModifyPlayerHealth`, `ModifyPlayerMaxHealth`, `SetPlayerMaxHealth`, `ModifyProficiency`, `ResetProficiency`, `ModifySanity`, `ModifyAdrenalineLevel`, `SetClarity`, `SetTimeDilation`, `ModifyTimeDilation`, `MultiplyTimeDilation`, `ResetTimeDilation`, `GivePlayerAbility`, `MaxPlayerAbilities`, `ResetPlayerAbilities`, `SwitchPlayerWeapon`, `SpawnActor`, `SpawnLoot`, `SpawnPlayerMetaModifier`, `UnlockItem`, `UnlockAllItems`, `SetPersistentFlag`, `ClearPersistentFlag`, `SetDeveloperSaveGame`, `ClearDeveloperSaveGame`, `StartCinematic`, `PlayMedia`, `ToggleFog`, `ToggleHUD`, `ToggleFirstPersonCharacter`, `ToggleDebugCameraWithTeleport`, `ToggleEnemiesCanSee`, `BeginTimelessTower`, `EndTimelessTower`, `UpdatePlayerCheckpoint`, `TriggerCrash`. Having code is not the same as working: none of these is read here beyond its size.
  - **The debug key table ships.** `DefaultInput.ini` has 67 `DebugExecBindings`: F6 opens the debug menu, Q the god modes, E kills enemies, Z and X change sanity and proficiency, M money, D damage, the keypad the debug camera and player starts, F10 `ToggleDebugInputKeys`, and so on.
  - **The engine does not run them.** `UPlayerInput::GetBind`, `ExecInputCommands`, `Exec` and `GetExecBind` are not in this build's engine at all (no export of a class that exports everything else), and `UPlayerInput::SetBind` is the shared empty function (`0x1803010c0`). The game module only marks bindings disabled (`UpdateDebugInputBindings`, and the player controller's `BeginPlay` for a co-op client: every key but F10); no code in it runs one (the only two readers of the table, `PlayerInput +0x120`).
  - **The game's switch is beside the point.** `InitDebugSettings` (`0x180507030`) reads `[Debug] bDebugKeysEnabled` from the editor's per-project ini, which a retail build does not have, and falls back to false. `ToggleDebugInputKeys` (`0x180519fb0`) flips it, **writes it to that ini** and reports through the empty on-screen message; `UpdateDebugInputBindings` (`0x18051b1c0`) only marks each binding enabled or disabled. `CheckDebugModeEnabled` and `IsDebugModeEnabled` report the same flag (`+0xac`).
  - **So** the commands that kept their code are reachable from the console when a cheat manager exists (UE4SS's `CheatManagerEnablerMod` makes one), and through a mod's own key binds; never through the shipped key table.
- **Not read:** the body of any command; `BeginTutorial`, whose code is a shared 16-byte function; where the three jump stubs lead; whether the retail build creates a cheat manager by itself.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/alive.py "$G/Returnal-Returnal-Win64-Shipping.dll" atlas.json TouristCheatManager DebugGameplayStatics`; `python3 -I scripts/atlas.py skel atlas.json --full 0x180772ab0 0x18060cbd0 0x18065d280 0x180507030 0x180519fb0`; `grep -c DebugExecBindings <unpacked>/Returnal/Config/DefaultInput.ini`; `python3 -I scripts/pe.py "$G/Returnal-Engine-Win64-Shipping.dll" export '@UPlayerInput@@'`.
- **Date:** 23 Dec 2026.

### RE-107

- **Question:** what are the game state's states, who sets them, and what does each change do?
- **Answer:** six states, `EGameState`: None 0, Lobby 1, Game 2, GameOver 3, Restarting 4, LevelComplete 5, kept in `CurrentGameState` (`ATouristGameState +0x450`). Only the authority sets it, and every change runs `OnRep_CurrentGameState` (`0x18053fe80`) and then the Blueprint event `OnCurrentGameStateChanged`.
  - **Who sets what.**
    - `SetCurrentGameState(NewState)` (`0x180547da0`, reflected): called by `ATouristGameMode::HandleBiomeStateChanged` and `ATouristGameMode::RestartGame` (RE-099), and from the Blueprints `BP_BiomeGate` and `WBP_SystemMenu`.
    - `TriggerGameOver()` (`0x180551dd0`, reflected): GameOver. Called only by `OnPlayerDeath`; no Blueprint calls it. It also clears the resumed-cycle mark (`+0x73d`); its last call, a game-mode virtual (`+0x938`), is the module's empty function.
    - `OnFinishLevel` (`0x18053ea10`): LevelComplete, after storing `bContinueNextLevelImmediately` (`+0x73c`) and telling the game mode (`ATouristGameMode::OnFinishLevel`). `BP_BiomeGate` calls it.
    - `NotifyGameStarting()` (`0x18053de80`): Game. From GameOver it then calls the game mode's `RestartGame`, from LevelComplete `StartNextLevel`, from anything else `StartMatch`. `OnPlayerReadyAtLobby` calls it once every active player state passes two checks (`+0x549`, `+0x54a`); the three game-mode Blueprints call it too (`BP_GameMode`, the benchmark's and the offline generator's).
  - **GameOver and LevelComplete** stop the cycle clock (RE-102), mark the profile dirty at priority 3 (`0x18053ce50`), and send the level-end statistics (`PostLevelEndStats` with `game_over` or `level_complete`). Outside challenge mode they also update every player state (`0x18041f6d0`, not read). LevelComplete on the authority with `bContinueNextLevelImmediately` dismisses the game-over screen at once (`ATouristPlayerController::OnDismissGameOver`). A co-op client tells the social manager it is restarting.
  - **Restarting** binds `HandleGameTransitionScreenFinish` to the transition screen, starts it for the restart biome's config, and arms a timer (`BiomeRestartGameTimer`, `0x18052f1a0`) that in FastBoot calls `ResetLevel`.
  - **In `BP_GameState`** (`OnCurrentGameStateChanged`): Game removes the game-over screens (`HideGameOverScreens`: `WBP_GameOver_C`, `WBP_ChallengeGameOver_C`). GameOver and LevelComplete pop all screens, wait for a running cinematic, and push `WBP_GameOver_C` with its `LevelComplete` set for state 5; in challenge mode they fade and push `WBP_ChallengePost_C` instead.
  - **Death to game over.** `ATouristPlayerState::ServerOnCharacterDeath` (net event; its implementation `0x180422c20` is slot `+0x778` of the player state) hands over to `ATouristGameState::OnPlayerDeath` (`0x18053f3a0`), which acts only on the authority and only in state Game. It walks the players and their health components, calls `TriggerGameOver`, then the player state's `MulticastRecordLastCharacterDeath` (RE-104). `ATouristGameMode::Logout` calls it too.
  - **Cycle and biome reset** are Blueprint events. `ResetCycle` (called when the clock stops, RE-102): clears `TTPhase0Complete`, `TTPhase1Complete`, `TTPhase2Complete` and `TT_ForcedProficiencyRoom`, zeroes the counters `FlowerPoppyCollectCount`, `AudioLogCollectCount` and `TTPhaseCount`, ends the Tower, resets the Tower difficulty stepping and releases the critical transition lock. `ResetBiome(bComplete)` (called by the progress manager at a biome's Shutdown, and by `Reset`): clears `BossStarted`, with `bComplete` also `AFSWCinematicTriggered`, and releases the lock. `Reset()` (`0x1805451e0`) is `UMasterOverseer::ResetAllBiomeData` and `ResetBiome(true)`.
  - **The game state's own biome handler** (`OnBiomeStateChanged`, `0x18053e260`): at the first Booting outside the single-room boot mode it sets up the game instance's managers once (collectibles, loot, activities, suspend and resume; `0x180507510`); at Shutdown it broadcasts `OnCancelLocalPlayerInteraction` and `OnCancelLocalPlayerCinematics`; at Running the authority serialises the generated map for clients. It also switches saving off and on (RE-108), then calls the Blueprint's `ProcessBiomeStateChanged`, which in a Tower biome loads and activates the difficulty data.
  - **Map complete.** `CompleteTimer` (`0x180530590`) polls `CheckMapComplete` (the Blueprint adds "the runtime landscape is not busy"); with no completion lock held (`LockMapCompletion`, `UnlockMapCompletion`: a counter at `+0x5d4`) it sets the flag `IsMapComplete` reads (`+0x5c8`) and, in FastBoot, unlocks the loading screen. `IsGameplayReady` (`0x18053be80`) is false while the transition screen is up; otherwise true in the single-room boot mode, that flag in Shelter, and in FastBoot true while the biome is Booting or Running.
- **Not read:** `OnPlayerDeath` line by line (its co-op conditions), `PostLevelEndStats` (4.6 KB of statistics), `ResetLevel`, `StartPlayers` and `PostInitializeComponents` beyond their calls, the map serialisation for clients (`SerializeGeneratedMap`, `ReceiveGeneratedMapData`, `DefaultTimer`), `StartNextLevel`.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x180547da0 0x180551dd0 0x18053de80 0x18053e260 0x180530590`; `--brief 0x18053fe80`; `python3 -I scripts/bp-index.py pkg bp.json Gameplay/Game/BP_GameState`; `python3 -I scripts/atlas.py enum atlas.json EGameState`.
- **Date:** 23 Dec 2026.

### RE-108

- **Question:** when does the game refuse to schedule a save, and what are the profile's `InitialInventoryData` and `InitialGameState`?
- **Answer:** saving is switched off while a set of names on the game instance is not empty, and the two `Initial…` blocks are the backup of a "transient save": a stretch in which the profile's inventory and game state are borrowed and afterwards put back.
  - **The switch.** The game instance keeps a set of names at `+0x4a8`. `UTouristGameplayStatics::SetSavingDisabledWithId(WorldContextObject, Id, bDisabled)` (`0x180515550`, reflected) adds or removes one (`0x180515420`). The three functions that note a pending save (`OnSaveGameChanged`, `OnSusResSaveGameChanged`, `OnSusResValidSaveGameChanged`, RE-098) return at once while the set holds anything, or while a flag at `+0x4a0` is set. So a change made then is not scheduled, and is written only if something marks the save dirty again later.
  - **`GameState`:** the game state adds it when a biome reaches Shutdown and removes it when a biome reaches Running (`0x18053e260`; not in the single-room boot mode). No save is scheduled between biomes.
  - **`TransientSave`:** added and removed by `0x180515940`, which the daily challenge calls at `ChallengeStart` and `ChallengeEnd` and a co-op client reaches when it receives the host's save state (`ATouristPlayerController::ClientReceiveSaveState`, through `0x180544350`).
  - **What a transient save does to the profile.** Starting one (`0x18054cd10`) copies `InventoryData` (`+0x238`) into `InitialInventoryData` (`+0x338`) and `GameState` (`+0x2f0`) into `InitialGameState` (`+0x3f0`), and sets an unreflected mark (`+0xab0`). Ending it (`0x180545d10`) copies both back and clears the mark. A daily challenge therefore leaves inventory, flags, tutorials and biome lists as they were.
  - **Flags that survive it.** `UTouristSaveGame::SetFlag` (`0x180548790`) adds the flag to `GameState.GameplayFlags`; during a transient save it also adds it to the backup when the name starts with `SunOrnamentFound`, `clarity_used`, `MaxAdrenalineCompleted`, `FieldMedic`, `CoopBoss`, `CoopElite`, `CurseMastery__BP_ColKey_SanityLoss_C` or `consumable_used__`, or contains `xenoglyph` or `BP_ColCur_Clarity_C`. A new flag marks the profile dirty at priority 3 and broadcasts the flag-changed event. `GetFlagNonTransient` (`0x180538bd0`) reads the backup's flags during a transient save and the live ones otherwise.
  - **For the editor:** in a profile written outside a challenge or a co-op session the two `Initial…` blocks are leftovers of the last one (or absent), and the game overwrites them at the next. `InventoryData` and `GameState` are the ones the game reads.
- **Not read:** who sets the flag at `+0x4a0` (its address is handed out in `0x1805042c0`); the co-op client's path line by line; whether a profile can be written while the mark is set, which would leave the borrowed state in the file.
- **Status:** read in code; untested.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x180515550 0x180515940 0x18054cd10 0x180545d10 0x18050e070 0x180538bd0`; `--full 0x180548790` for the flag list; `python3 -I scripts/pe.py "$G/Returnal-Returnal-Win64-Shipping.dll" str 0x1809aeac8`.
- **Date:** 23 Dec 2026.

### RE-109

- **Question:** the Blueprints set "flags" through several functions. Which kinds are there, where does each live, and which reach a save file?
- **Answer:** five stores, three of them in the profile, one in the suspend file and one in memory only.

| Kind | Functions (static, on `TouristGameplayStatics` unless said) | Where it lives | Saved in |
|---|---|---|---|
| Persistent gameplay flag | `SetPersistentGameplayFlag(Flag, bClientToServer, bServerToClient)`, `ClearPersistentGameplayFlag`, `GetPersistentGameplayFlag`, `GetPersistentGameplayFlagNonTransient`, `OncePersistentGameplayFlag` | the profile's `GameState.GameplayFlags` (`+0x328`), a list of names | `SaveProfile.sav` |
| Cycle flag | `SetCycleFlag(Flag, bEnabled)`, `HasCycleFlag`, `OnceCycleFlag` | a set of names on the game instance (`+0x610`); a restart empties it (RE-099) | the suspend file's `CycleFlags` |
| Game-instance flag and counter | `SetGameInstanceFlag`, `SetGameInstanceCounter` and their getters (the HMQ library; `UHMQGameInstance::SetFlag`, `HasFlag`, `OnceFlag`, `SetCounter`, `GetCounter`, `ModifyCounter`) | a set (`UHMQGameInstance +0x1d0`) and a name-to-number map (`+0x220`) | **neither file**, by this reading: the suspend data has no block for them. They last as long as the process |
| Tutorial flag | `SetTutorialFlag(Flag)`, `GetTutorialFlag`, `OnceTutorialFlag`, `GetSecondsSinceTutorialFlag`, `IsTutorialNew`, `ClearTutorialNewFlag` | the profile's `GameState.Tutorials` (`+0x318`): entries of name, UTC time stamp and `bNew` | `SaveProfile.sav` |
| Thing statistic | `UpdateThingStats(Thing, Count, SavePriority)`, `UpdateThingStatsByName(ThingName, ThingType, Count, SavePriority)`, `GetThingStats`, `GetThingStatsCount`, `GetThingStatsCountByName`, `SetThingStatsUpdatedFlag`, `ClearThingStatsNewFlag` | the profile's `Stats.ThingStats` (`+0x450`): entries of name, type, time stamp, two data-point lists, `Counter`, `bNew`, `bUpdated` | `SaveProfile.sav` |

  - **Persistent flags** go through `UTouristSaveGame::SetFlag` and `ClearFlag` (RE-108 for the transient rules). In co-op the two booleans decide whether a client forwards the change to the server and the server to the client. `OncePersistentGameplayFlag` reports true the first time and sets the flag.
  - **Tutorial flags:** setting one adds the entry with the current UTC time and `bNew` true, or refreshes the time of an existing one, and marks the profile dirty at priority 3 (`0x180553dd0`). `OnceTutorialFlag` does nothing while a certain screen is up (`HasScreenByClass`; which screen is not read). `GetSecondsSinceTutorialFlag` is now minus the stored time.
  - **Thing statistics** (`0x180553ac0`): a count of 0 does nothing, and **nothing is counted in challenge mode**. The entry is found by name or added, its counter raised, the profile marked dirty at the priority given, and a change event broadcast. Types (`EPersistentThingType`): Unknown 0, Item 1, Device 2, Enemy 3, EnemyBoss 4, Death 5, RoomExplored 6, Currency 7, Curse 8, Parasite 9, WeaponKill 10. The death counts of RE-103 are entries of this list named `Death` and `Death_<biome>`; the editor does not touch `Stats`.
  - **Game-instance flags seen so far:** `RestartGameContinueCycle` (RE-102), `AFSWCinematicTriggered`, `BossStarted`, `TTPhase0Complete` to `TTPhase2Complete`, `TT_ForcedProficiencyRoom`, and the counters `FlowerPoppyCollectCount`, `AudioLogCollectCount`, `TTPhaseCount` (RE-107). The sublevel selector's rows can require or forbid them next to gameplay flags (RE-086).
- **Not read:** whether anything copies game-instance flags or counters into a save by another path (the Tower's saved data, `TimeslessTowerData`, is a candidate); the data points of a thing statistic (`0x18053cfe0`) and their pruning; the co-op relays.
- **Status:** read in code; untested. "Neither file" for the game-instance flags is a hypothesis until a save written mid-Tower is compared.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --full 0x180514d30 0x1805147d0 0x18050f240 0x180553dd0 0x180553ac0`; `python3 -I scripts/atlas.py enum atlas.json EPersistentThingType`; `python3 -I scripts/pe.py "$G/Returnal-HMQGame-Win64-Shipping.dll" export 'UHMQGameInstance@@'`.
- **Date:** 23 Dec 2026.

### RE-110

- **Question:** what makes a room "wake up" and spawn its enemies, and who decides when it is cleared?
- **Answer:** four parts in a chain, all on the game state or in the room's sublevel. Read by each function's calls, not line by line.
  - **1. The room activation manager** (`UAngenRoomActivationManager`, the game state's `RoomActivationManager`, `+0x438`) holds the set of active rooms (`ActiveRooms`, `+0x1c0`) and the rooms that were ever activated (`SpawnedRooms`, `+0x170`). `ActivateRoom(WorldContextObject, RoomIndex, ActivationEventType)` (`0x1800b8a50`, reflected) needs the master overseer to call the room game-ready. The first time a room is activated it spawns the room's locator actors (`ULevelGenMapIngame::SpawnLocatorActors`) and wakes the room's activation components; every time it re-evaluates deactivations and broadcasts `OnRoomActivated` (`+0x150`). The event types (`ERoomActivationEventType`): PlayerActivation 0, AdjacentActivation 1, ArenaActivation 2, ManualActivation 3, Deactivation 4.
    - A player entering a room activates it (`SetLocalPlayerRoom`, `0x1800f9c50`). A room that becomes game-ready activates itself or its neighbours across open areas (`OnRoomGameReady`, `ActivateAdjacentOpenAreas`, through `FOpenAreaConnectome::SolveConnectome`).
    - `UpdateRoomDeactivations` (`0x180106450`, 3.3 KB, not read) deactivates rooms no player is connected to and broadcasts `OnRoomDeactivated` (`+0x160`).
  - **2. The master overseer** (`UMasterOverseer`, the game state's `MasterOverseer`, `+0x440`) keeps one record per room (`FRoomPersistenceData`) in its biome data (`BiomeMaps`, `+0x198`). When a biome reaches Running (`HandleBiomeStateRunning`, `0x1801d3f80`) it builds the records and binds itself to six of every room streaming actor's events (RE-095): loaded, begin show, shown, begin hide, hidden, begin shutdown. A room is **game-ready** from `OnRoomShown` (`SetRoomGameReady`, which broadcasts `OnRoomGameReady` and places the room's extra actors) until `OnRoomBeginHide`.
    - It counts enemies per room (`AdjustRoomEnemyCount`, `OnRoomEnemyCountChanged`), and on a kill (`OnEnemyKilled`, `0x1801dea10`) takes the enemy off the room's threat list; with none left it calls `UProgressManager::SetRoomCleared`.
    - `bAllEnemySpawnsBlocked` (`+0x150`) and each record's `bAllSpawnsBlocked` block spawning (`BlockEnemySpawnsForAllRooms`, `AreAllSpawnsblocked`, the room overseer's `SetRoomEnemySpawningBlocked`).
  - **3. The room overseer** (`ARoomOverseer`, an actor in the room's sublevel; 30 Blueprint classes derive from it, `BP_RoomSpawner` and its biome, arena and wave variants, `BP_TheiaEnemySpawner`, `BP_RoomOverseerEmpty`). It initialises only in the biomes on its `ActiveBiomes` list (`InitializeOverseer`, `0x1804ca840`), binds `RoomActivated` to its `RoomActivation` component and `RoomCleared` to the progress manager's `OnRoomCleared`.
    - On activation `Spawn` (`0x1804dd980`) collects the room's spawner spheres and areas (dropping those outside the room: "Not in room bounds."), notes the activation type as handled in the room's record, calls the Blueprint event **`HandleSpawning(ActivationEventType)`**, and raises the progress manager's combat-room counters (`0x180412410`: `CombatRoomActivations`, `TotalCombatRoomActivations`).
    - The Blueprint fills categories and asks for spawns: `AddCategorySpawn(Category, SpawnActor, MaterializerSpawnInfo, MinAmount, MaxAmount, SelectionWeight)`, `SetCategoryWeight`, `SpawnRandomCategory`, `SpawnCategory`, and a dozen `RemoveSpawners…` functions (by percent, by distance to the player, keep the furthest). `CategorySpawns` (`+0x420`) holds `FCategorySpawnInfo` entries: category, actor class, minimum, maximum, weight.
    - Cleared: `IsRoomClear` (`0x1804cb6d0`) is no enemies in the room and none waiting to spawn, by the enemy manager. `RoomCleared` schedules a completion timer whose callback is the Blueprint event `AllEnemiesKilled()`; `SetCompletionDisabled(true)` holds it back.
  - **4. Lockdown** is a component on the spawner Blueprint (`URoomLockdownControlComponent`: `EnableLockdown(bForce)`, `DisableLockdown`, `bAutoLockdown`, `bLockdownWhenPlayerSeen`, `EnabledInBiomes`); the progress manager keeps which rooms are locked (RE-102's class). Not read.
- **Hook points this gives a mod** (all through reflection): `RoomOverseer:HandleSpawning` and `:AllEnemiesKilled` as implemented per Blueprint class, the delegates `OnRoomActivated` and `OnRoomDeactivated` of the activation manager, `OnRoomGameReady`, `OnRoomGameUnready` and `OnRoomEnemyCountChanged` of the master overseer.
- **Not read:** `SpawnCategory` (5.3 KB), `SpawnRandomCategory`, `Respawn` and the spawner-removal functions; `UpdateRoomDeactivations`; the connectome; lockdown; the enemy manager.
- **Status:** read in code, in outline; untested.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --brief 0x1800b8a50 0x1801d3f80 0x1804dd980 0x1804ca840 0x1801dea10`; `python3 -I scripts/bp-index.py children bp.json RoomOverseer`.
- **Date:** 23 Dec 2026.

### RE-111

- **Question:** how does a room keep its state (opened things, dead enemies) when it is streamed out, and what of it reaches the suspend file?
- **Answer:** the master overseer snapshots the room's "despawnable" actors when the room leaves and puts them back when it returns.
  - **Capture.** At `OnRoomBeginHide` (`0x1801e3bf0`), if the room is really hiding, it takes the room's actors (`GetRoomActors`) and stores those with a `UDespawnableActorComponent` into the room's snapshot (`CaptureRoomActorsIntoExistingRoomSnapshot`; `StoreActorInRoomSnapshot`, `0x1801ed6c0`, calls the component's `Despawn`), then destroys despawnable orphans. A deactivated room is despawned the same way after a timer (`StartRoomDeactivationTimer`, `OnRoomDeactivatedTimer`), unless it became active again.
  - **One snapshot per sublevel variant.** A snapshot (`FRoomSnapshot`: room index, name, the despawned actors, a fingerprint) is looked up by the room's sublevel fingerprint (`GetRoomSublevelFingerprint`), so a room whose variant changes does not get another variant's actors.
  - **Restore.** At `OnRoomActivated` (`0x1801e3840`) for a shown room: `RestoreRoomStateFromSnapshot` (`0x1801e7030`) applies the snapshot to the room's actors (`RestoreActorFromSnapshot` calls the component's `Respawn`).
  - **To the suspend file.** `SavePersistenceDataToSaveGame` (`0x1801e7e70`) captures every room, then writes the active biome's `FBiomeData` into the suspend data's `PersistenceBiomeData`: the biome, the two encounter-template decks (RE-112), the biome difficulty, and the room records with their snapshots. The activation manager adds its `SpawnedRooms` (`AngenRoomActivationData`), the progress manager its room sets (RE-102).
  - **From the suspend file.** After a biome is Running, when a resume is under way: `LoadPersistenceDataFromSaveGame` (`0x1801dd150`), only if `IsSaveGameResumePointUsableForCurrentlyRunningBiome` (`0x1801dc4f0`) agrees. That test compares the saved biome with the active one and the saved room names with the current map's, room by room: **a resume point is only applied to the same layout it was made on.** It then reloads the rooms, restores never-LOD actors and the actors that were alive in rooms that never unloaded.
  - **A biome change wipes it.** `OnBiomeChanged` (`0x1801de470`) destroys all non-persistent actors (`ATouristGameMode::NukeAllNonPersistentActors`) and resets the biome data; `ResetAllBiomeData` does the same on a cycle reset (RE-107).
- **Not read:** the snapshot contents (`FDespawnedActorInfo`) and what a despawnable component saves; the fingerprint; `GetRoomActors` (3.4 KB); the tracked-actor ticks.
- **Status:** read in code, in outline; untested.
- **Reproduce:** `python3 -I scripts/atlas.py skel atlas.json --brief 0x1801e3bf0 0x1801e3840 0x1801e7030 0x1801e7e70 0x1801dd150 0x1801dc4f0`.
- **Date:** 23 Dec 2026.

### RE-112

- **Question:** how does the base room spawner (`BP_RoomSpawner`) choose what a combat room spawns?
- **Answer:** from a per-biome deck of encounter templates, scaled by how many combat rooms were already activated, with plain random draws. Read in outline from a 20 KB event graph.
  - **Only a player's entry counts.** `HandleSpawning` acts on `PlayerActivation` (0) and returns for every other type.
  - **The ramp.** `ActivatedRoomIndex` is `GetNumberOfActivatedRooms(true)`: the progress manager's `CombatRoomActivations` (`+0x200`), which the suspend file keeps. Amounts step up with it; for example, before `BladeIntro`, the proximity melee spawner asks for 4 to 5 in the first four combat rooms, 6 in the fifth and 7 after.
  - **Categories** (names passed to the native functions): `GroundMelee`, `GroundMeleeSmall`, `GroundMeleeGroup`, `GroundRanged`, `Flying`, `MeleeSponge`, `GameplayModifier`.
  - **The template deck.** The graph declares cards 0 to 6 allowed (`UMasterOverseer::DefineAllowedTemplateCards`), takes the unused ones (`GetUnusedTemplateCards`) and draws one with `RandomInteger`. A template that does not fit is discarded and another drawn (`DiscardTemplate`, which marks the card used); the one that runs is marked used (`UseTemplateCard`). The decks live in the master overseer's biome data (`UsedTemplateCardDeck`, `AllowedTemplateCardDeck`), so an encounter type does not repeat until the deck is freed (`FreeTemplateCards`), and a resumed cycle continues the same deck (RE-111).
  - **Templates seen:** chaser and turret (once `AltFireIntroduced`), teleporter and spore wizard (large rooms only), teleporter and turret (after `MistGatePassed`, not in large rooms), spawning over time, a ground melee group (with an enemy obelisk at 25% once `BladeIntro` is set and more than two combat rooms were activated), an elite (20%, `BladeIntro`, large rooms, after more than four), and a crystal lizard (10%, `BladeIntro`).
  - **Story flags steer it:** `BladeIntro`, `AltFireIntroduced` and `MistGatePassed` are read as persistent gameplay flags (RE-109), so the profile changes what spawns.
  - **Randomness:** `RandomInteger`, `RandomIntegerInRange` and `RandomBoolWithWeight` of the engine's math library, not the generator's stream. **Hypothesis:** like the trait roll (RE-067), encounters do not repeat with a fixed layout seed.
  - **These are not the layout template decks.** The profile's template decks (RE-048, RE-085) pick a layout's variant folder; these cards pick an encounter and live in the suspend file.
- **Not read:** which card number is which template; the other 29 spawner Blueprints (each biome, arena and wave has its own); `SpawnTurretChasers`; the enemy classes per category beyond the two seen (`BP_ForestChaserLarge_C`, `BP_ForestTurret_C`).
- **Status:** read in code, in outline; untested.
- **Reproduce:** `python3 -I scripts/bp-index.py pkg bp.json Gameplay/Spawner/Roomspawners/BP_RoomSpawner`; the event graph of `<bpdump>/Gameplay~Spawner~Roomspawners~BP_RoomSpawner.txt` from `m 12836` (`HandleSpawning`), `m 5717` (the draw) and `m 17843` to `m 19454` (the templates); `python3 -I scripts/atlas.py skel atlas.json --full 0x180412410`.
- **Date:** 23 Dec 2026.

### RE-113

- **Question:** where is a room's shape as the in-game map draws it, where do its own actors stand, and how does a layout's room matrix take room space to world space? (Asked by the rooms session for the layout viewer.)
- **Answer:** every room has a room info asset with a baked map mesh in the room's own space; the room's levels use the same space; a layout's matrix is the engine's row-vector matrix.
  - **The room info asset** (`UAngenRoomInfo`, class `LevelGenRoomInfo`, one per room at `Maps/Metadata/META_<Room>.uasset`) holds, besides the doors, locators, sublevel lists and selector the rooms session already reads:
    - `MinimapTriangles`, `MinimapTrianglesNormals`, `MinimapTrianglesColors`, `MinimapTrianglesIndices` (`+0x198` to `+0x1c8`): an indexed 3D mesh. `ULevelGenMap::SetupRoomInstance` reads it through `ULevelGenRoomInfo::GetMinimapTriangles` (`0x1803556a0`) into the placed room's `MinimapMesh` (`FLevelGenMapRoomInstance +0xe8`), which is what the minimap painter has to draw from.
    - `Triangles`, `TraversalTriangles` (`+0xe0`, `+0xf0`) and `Volumes`, `TraversalVolumes` (`+0x100`, `+0x140`): the room volume, as triangles and as convex plane sets.
    - `LandscapeVertices` and their properties.
  - **Where it comes from:** the room's main level holds one `LevelGenRoomVolume` and several `LevelGenMinimapVolume` actors (both `ALevelGenVolumeBase`: `TriPositions`, `Volumes`, `AABBMin`, `AABBMax`). The offline tool's `ULevelGenRoomInfo::ExtractFromWorld` collects them (`0x180325760`, `0x180324e50`).
  - **One space.** The asset's numbers are the level's own coordinates: the first corner of `META_AF_Tiny_03`'s `Triangles` is the level's room-volume corner times its brush component's scale plus its location, to the centimetre. A room's sublevels are streamed with the room's transform (RE-095), so the main level, every sublevel and the asset share that space. In 28,386 actor positions read from 1,416 levels, 19 lie outside their room's bounds.
  - **Two vertex colours.** In `META_AF_Tiny_03`, 699 of 12,507 vertices are green (0, 255, 0) and the rest black, each with alpha 127 or 255. Seen from above, the green triangles are the ground between the doors, and the doors of the room info sit on that area's edges (two rooms rendered); the black ones are pillars, branches and walls. **Hypothesis:** green is the ground the in-game map highlights. What the alpha values mean is not read.
  - **Outlines** (`scripts/room-outlines.mjs`): for 497 room info assets, the area under the green triangles (414 rooms have one), the same per height band where the ground is split by 3 m or more of height (167 rooms), the area under the other upward-facing triangles (402), and the room volume's outline (482). 76 assets have no map mesh at all: scenery pieces, blockers, test rooms, Tower parts and a few arenas (`CI_Boss_00`, `NM_Theia_00`); their volume outline is the fallback.
  - **Actors** (`scripts/room-actors.mjs`): an actor's place is its root component's `RelativeLocation`, composed with what it is attached to. For the classes of the rooms session's `CONTENT_RULES`: 29,560 actors in 1,016 levels of 425 rooms, and the counts per level and class equal that session's own table in every level both have. The 1,174 door slots (`BP_AngenRoomDoor_C`) have no root component left in the cooked level; their transforms are the room info's `Doors`.
  - **Room to world.** A layout's room record has 16 floats, the engine's `FMatrix` in row order. `world = x·row0 + y·row1 + z·row2 + row3`, that is `wx = x·m[0] + y·m[4] + z·m[8] + m[12]`, `wy = x·m[1] + y·m[5] + z·m[9] + m[13]`, `wz = x·m[2] + y·m[6] + z·m[10] + m[14]`. Checked on the layouts themselves (`scripts/room-transform-check.ts`): each used door is stored in room space and in world space, and in four Overgrown Ruins layouts all 243 doors land within 0.015 cm; the transposed reading fits only rooms that are not turned. In those layouts rooms are turned about Z only, by any angle. The engine's axes are left-handed with Z up: drawing x to the right and y **downwards** gives the view from above, unmirrored.
- **Not read:** how the minimap painter draws the mesh (colours, alpha, reveal); `ExtractFromWorld` line by line; whether the minimap volumes clip the mesh; the convex plane sets.
- **Status:** read in the game's files, with one call read in code; the transform **confirmed on data**. That the green area looks like the in-game map is for the runners to judge.
- **Reproduce:** `node scripts/room-outlines.mjs READER.mjs <unpacked>/Returnal/Content OUT.json`; `node scripts/room-actors.mjs READER.mjs <unpacked>/Returnal/Content ROOMS_META.json ../rooms/scripts/build.py OUT.tsv`; `tsx scripts/room-transform-check.ts LAYOUTS-M.ts FILE.biolayout` (its header says how to make the reader copy). `READER.mjs` is the asset reader (`uasset.mjs`). The outputs of 23 Dec are in `.claude/tmp/2026-12-23-room-shapes/out/` (git-ignored: 12.7 MB and 4.2 MB).
- **Date:** 23 Dec 2026.

### RE-059

- **Question:** how can the developer boot menu (RE-015) be shown with the game's own functions?
- **Answer:** two steps.
  1. Keep the boot screen idle. Normally it starts the game at once, and after that its buttons return without doing anything (`Launching`, `m 6573`). A launch option with a biome the menu has no case for, such as `-BootBiome=CrimsonCity`, makes `ProcessBoot` stop with nothing started. **Confirmed in game** (RE-014: biome 0, nothing loaded, the console still usable).
  2. Call the screen's own event `DevShowMenu` (`WBP_BootMenu`, `m 9863` → `m 3440`–`m 3908`). It shows `Overlay_DeveloperMenu`, rebuilds the navigation, hides the resume button when there is no valid suspend data, focuses the start button, and pushes `WBP_MainMenu` if `TouristProjectSettings.BootMenuType` is 2. **Confirmed in game** (below). The engine's console command for calling an event by name (`KISMETEVENT`) is not in this build: the string is in neither the Engine nor the Core DLL. So this takes a mod.
- **The buttons** (their events in the same ubergraph): start (`StartGame(false)`, `m 3088`), resume (`StartGame(true)`, `m 6177`), Overgrown Ruins, Citadel, Crimson Wastes, Echoing Ruins, Fractured Wastes, Abyssal Scar (`DebugBootBiome(1, 3, 4, 2, 7, 5)`, `m 5444`–`m 5529`), Nightmare and Debug_Minimal (`m 6160`, `m 4769`), the Tower phases (`DebugTTBiome`), benchmark (`m 9210`), main menu (`PushScreenByClass(WBP_MainMenu_C)`, `m 9868`). Each biome button first sets `HMQ.LevelGenCacheEnabled` from the checkbox, which starts unticked when the cache is on (`m 6231`).
- **The mod:** [`mods/BootMenu`](mods/BootMenu/README.md), 0.1.0: the console command `bootmenu` (or F11) finds the live `WBP_BootMenu_C` and calls `DevShowMenu`; `bootmenu_info` only prints.
- **In game** (22 Dec 2026, 23:16–23:27, layout-newgame §I; launch line `-fullscreen -BootBiome=CrimsonCity -saveddirsuffix=RETest`): `bootmenu_info` printed `Launching = false`, boot menu state 0; `bootmenu` printed `DevShowMenu called`, and a panel titled "Developer Boot Menu" appeared ([screenshot](../layout-newgame/bootmenu/developer-boot-menu.webp)): START GAME, the six biomes, Timeless Tower Phase 2 and Phase 3, a "Disable OLG" checkbox, Debug Start Menu, Debug Biome, Nightmare, Benchmark, Resume. The mouse works on it. Checked here: the UE4SS log lines and both screenshots.
  - **Refuted detail:** Resume was shown although the folder had an empty suspend file and no validity file. The code hides the button unless `bSuspendAndResumeDataValid` is set (`m 3582`–`m 3683`), and that flag is off by default: the game-written validity files in `saves/` store it as 1, the test folder's final one does not have it. Why the button showed is open. **Read again on 23 Dec (RE-089):** the files show a resume point was saved between the two showings of that run, so the screenshot fits the second showing and the code is not refuted.
  - **"Disable OLG"** (read in code after the test): before each launch button the menu runs `CheckBoxToOLG`, which sends `HMQ.LevelGenCacheEnabled 0` when the box is ticked and `HMQ.LevelGenCacheEnabled 1` when it is not (`WBP_BootMenuInternal.SetOLGState`). So ticked means live level generation instead of the cached layouts (RE-004).
  - The user pressed several buttons, in both menus; which ones is not recorded. The test profile ended as a reset one (2,992 bytes, from 8,901), which fits the "Reset Save Game" button of RE-070 but is not proof of it. It was the separate `Saved_RETest` profile; the live save did not change.
- **Not known:** whether mouse or gamepad can press the buttons (with a boot option the screen skips its cursor set-up, `m 8337`). `WBP_MainMenu` is RE-070: a developer level list with a button that wipes the save.
- **Status:** **confirmed in game**: both steps. The buttons are not tested one by one.
- **Date:** 22 Dec 2026.

## Reproducible play: what is known

| Goal | The game's own mechanism | Status | Needs |
|---|---|---|---|
| The same layout for a new cycle | `HMQ.LevelGenCacheForcedSeed <seed>` before the cycle starts (RE-004, RE-005) | confirmed in game (C, D2) | either a console (UE4SS, RE-020) or one line in the user `Engine.ini`: `[ConsoleVariables]` `HMQ.LevelGenCacheForcedSeed=<seed>` (F2, F3). While the line is there it applies to every biome load (RE-005). |
| The same layout from a save | the suspend file's `LayoutPath` + `LayoutSeed`, for a cycle suspended in its start room (RE-046) | confirmed in game | no mod; PS5 untested |
| The same variant folder | the template decks in `SaveProfile.sav` (RE-048) | confirmed in game | no mod |
| The same file and layout from the profile alone | not possible (RE-006) | read in code | |
| The same room variants (hazards) | unknown: a new pick each run (RE-053); its random source is not read | open | |
| Every room of a biome loaded from the start, or rooms that never unload | the console variables `HMQ.LevelGenStreaming_Debug_Heuristic 0` or `HMQ.LevelGenStreaming_Debug_NeverUnloadRooms 1`, set before the biome is entered (RE-096) | read in code; untested | a console, or an `Engine.ini` line as for the forced seed |
| A launch that starts in Echoing Ruins, from a save | the flag `SwampMode` (RE-010), with `ActComplete01` so a restart agrees (RE-009) | read in code; T1 not run | no mod |
| A launch that starts in a chosen biome | the launch option `-BootBiome=<biome>` (RE-012) | confirmed in game, six biomes; it writes story flags into the profile | no mod |
| A separate profile and config for a test, with the live save untouched | the launch option `-saveddirsuffix=<name>` (RE-019) | confirmed in game (layout-newgame §H) | no mod. The new folder has default settings |
| The developer boot menu | `-BootBiome=CrimsonCity` to keep the boot screen idle, then the screen's own `DevShowMenu` (RE-059) | confirmed in game (layout-newgame §I) | mod `BootMenu` 0.1.0; use a separate profile, a button wipes the save (RE-070) |
| A launch that starts in a chosen biome on a chosen layout | that launch option plus the `Engine.ini` line above (RE-012, RE-004) | confirmed in game, six biomes (F2, F3) | no mod, no save edit |
| The same traits on a picked-up weapon | not from a seed (RE-067). The game's own override: list the traits on `BPC_DebugWeaponSpawner` before the weapon sets itself up (RE-068) | read in code; untested | a mod that adds the component and calls `AddTrait` (RE-069) |
| Chosen trait odds per weapon, the same on every machine | edit the weapon's row of `GunTraitSpawnDataTable` for the instant of its roll, around `MulticastSetupWeaponForPlayer` (RE-074) | confirmed in game (23 Dec); the draw itself stays random | mod SpeedrunKit 0.1.0 (`returnal-mods`) |
| The same traits on the weapon in hand, from a save | the suspend file's `PlayerWeapon.Traits`, restored without a roll (RE-066) | read in code; untested | no mod |
| A profile edit that survives a daily challenge | edit `InventoryData` and `GameState`; the challenge backs both up at its start and restores them at its end, apart from a short list of flags (RE-108) | read in code; untested | no mod |
| Every trait of a weapon available, none locked (alt-fires still wait for their biome, RE-077) | the tweakable `tourist__weapons__traits__disable_locked_traits` (RE-068, RE-061) | read in code; untested | one call from a mod, or an edited `Tweakables.xml` in a patch pak (hypothesis) |

## Mods

| Mod | Does | Status |
|---|---|---|
| [`mods/BootMenu`](mods/BootMenu/README.md) 0.2.0 | calls the boot screen's own `DevShowMenu` (RE-059); `bootmenu_info` also prints the world's net driver (RE-088) | 0.1.0 works in game (22 Dec 2026, layout-newgame §I); the net-driver line of 0.2.0 is not run yet. Not installed at the moment |
| [`mods/SuspendInfo`](mods/SuspendInfo/README.md) 0.1.0 | the console command `suspend_info` prints the validity and suspend saves as held in memory, the game's reasons why no resume point can be made, and whether the developer menu's Resume button is hidden (RE-078). Getters only | not run yet |
| [`mods/MegaDebug`](mods/MegaDebug/README.md) 0.1.1 | the console command `megadebug` (F2) creates the game's own Mega Debug widget and adds it to the viewport, and takes it away again; `megadebug_info` prints what it can see (RE-105) | written 23 Dec 2026; not run, not installed. 0.1.1 moved the key off F9, which CutRooms uses |

A mod added for a finding goes in `mods/<Name>/` with its `Scripts/main.lua`, `enabled.txt`, a version, and install steps written for someone who has never seen this repo. It may call the game's functions and print; it may not write files, saves or flags. The existing read-out mod is LayoutCheck 1.0.0 (`biome_cache`, `biome_info`, `biome_enter`); since 23 Dec 2026 it lives in its own repository, `returnal-mods/LayoutCheck`, not in this one. BootMenu stays here, next to the findings it serves (the user's decision, 23 Dec 2026).

## Open

- RE-010 and RE-009: T1 and T2 are set aside (edited profiles); the launch rule stays `read in code`.
- RE-014: Tower phase 1 by its launch options (the button is confirmed); a boot option from a profile with `PistolIntro` (the default gun is predicted); why the Tower could not be entered in the `-TTBoot=1` run; why the live generator never finishes for Debug_Minimal.
- RE-012: why only the Swamp boot can be suspended.
- RE-088, RE-089, RE-090: one launch settles what the reading leaves (`developer-menus.md`, last section). RE-091: a second, only if the Benchmark button matters. RE-088 also leaves Join Game's time-out and `ShouldRemainInMapOnNetworkError` unread.
- RE-071: demo mode in game, in a separate save folder; the `Beta` tag's test; the one native caller of `GetSKUTags`.
- RE-079: none of the hook points is tried from a mod; a co-op client. (The states a teleport waits for: RE-092.)
- RE-092, RE-093: `BootDestinationEnvironment` line by line; the fully-unloaded handler's queue; what the game tags are.
- RE-094: the prefix table's keys; whether `OverrideBiome` does anything useful from a mod.
- RE-095, RE-096: `ActivateConnectingRooms`, `DeactivateConnectingRooms` and `OnStreamFocusSpatialCellChanged` line by line; the set-up and load functions of a room; whether a streaming switch works when set from the console or `Engine.ini`; a mod binding the room events.
- RE-097: which ini callers allow a cheat variable; variables of the other modules.
- RE-098: the write task and what happens to it at exit.
- RE-113: how the minimap painter draws the mesh and what its two colours and alpha values mean; a look by the runners at whether the outlines match the in-game map.
- RE-110 to RE-112: read in outline only. Unread: `SpawnCategory` and the spawner-removal functions, `UpdateRoomDeactivations`, lockdown, the enemy manager, what a despawnable saves, the other 29 spawner Blueprints and which card is which template. Untested: that encounters differ on a fixed layout seed.
- RE-109: whether game-instance flags and counters reach a save by another path (compare a save written mid-Tower); the statistics' data points.
- RE-107, RE-108: nothing tried in game. Unread: the death handler's co-op conditions, `ResetLevel`, `StartPlayers`, the map serialisation for clients; who sets the second save gate (`+0x4a0`); whether a profile can be written during a transient save.
- RE-099: the restart's unread functions; an in-game check that a forced restart biome holds for one restart only.
- RE-101 to RE-104 (asked by SpeedrunKit for its overlay): nothing is tried in game. First to settle there: the widget route (create, add to viewport, set text), whether the timer runs during pause, and that `Currency` is the Obolite count. Unread: the comms messages' look, the revive path, `UPlayerHUDInfo`.
- RE-105, RE-106: one launch with `mods/MegaDebug` settles whether the menu builds and takes input outside the screen stack, and whether the room teleport works. Unread: the panels (biome set-up is 63 KB), the screen-stack route's pop, the body of every cheat command, whether the retail build makes a cheat manager by itself.
- RE-081: the listing order behind the force-identical pick; `GetFlagNames`.
- RE-082: what picks loot; whether room dressing and spawns use the generator's stream in challenge mode.
- RE-083: when the dirty profile is written after a miss; an in-game test, on a copy of a profile.
- RE-084: the setters of `BladeIntro`, `ChaserIntro`, `ActComplete02` and `EyeOfTruthIntro`.
- RE-064: the co-op re-roll's condition (`0x18053c140`).
- RE-078: whether a cycle left with the console `quit` resumes (the reading says yes, one observation says no); why the 23 Dec launch in `Saved_RETest` did not resume; what writes pending saves at exit; which reason stops Suspend Cycle in the `-BootBiome=` starts (all readable with `mods/SuspendInfo`); whether a game closed without the quit dialog resumes.
- RE-064 to RE-069: seen in game so far are when the roll runs, the tier count at two levels and the table edit (SpeedrunKit, 23 Dec). Not watched: the odds, levels above 1, the locked rule, the debug spawner, what each switch does on its own.
- RE-067: whether `-FixedSeed` repeats trait rolls.
- RE-074: the challenge reading the table; the debug spawner's cautions.
- RE-003: the generator's thread; whether `-FixedSeed` changes anything observable.
- RE-004: where a resume hands the saved path and seed to the generator actor.
- RE-005: what a forced seed left in `Engine.ini` does at the next biome door.
- RE-053: what draws a room's sublevel variant.
- PS5: none of this is checked there.
