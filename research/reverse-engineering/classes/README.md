# Class sheets

One sheet per area of the game module, for reading it class by class. `build.sh` writes them from the map that `../scripts/atlas.py` builds; nothing here is typed by hand except the two small files below.

| File | Holds |
|---|---|
| [`level-gen-cache.md`](level-gen-cache.md) | `ULevelGenCache`: which layout file is chosen and loaded |
| [`biomes.md`](biomes.md) | `UBiomeManager`, `UBiomeTransitionManager`, `UBiomeBootEnvironment`, `UBiomeConfig` |
| [`level-gen-actor.md`](level-gen-actor.md) | `ALevelGenBaseActor`, `AAngenLevelGenActor`: the generator |
| [`level-gen-rooms.md`](level-gen-rooms.md) | the room sublevel selector, the room streaming actor and the map |
| [`saves.md`](saves.md) | `UTouristSaveGame`, `USuspendAndResume` and the two suspend saves |
| [`game-state.md`](game-state.md) | `ATouristGameState`, `ATouristGameMode`, `UTouristGameInstance` |
| [`menus.md`](menus.md) | what the developer menus call: `UBenchmarkManager`, the tweakable library, `UTouristGameplayStatics` |
| [`hud-progress.md`](hud-progress.md) | the HUD, the progress manager (cycle clock, rooms), proficiency, the session-time widget, the player state |
| [`cheats.md`](cheats.md) | `UTouristCheatManager` (158 commands) and `UDebugGameplayStatics`; which have code is in RE-106 |
| [`rooms-overseers.md`](rooms-overseers.md) | the room activation manager, the master overseer, the room overseer (spawner) and the lockdown component |
| [`bp-biomes.md`](bp-biomes.md) | the Blueprints of the biome doors and of the generator, from the Blueprint index |
| [`bp-generator.md`](bp-generator.md) | the six biome generators' Blueprints, `BP_SaveGame`, `BP_GameState`, `BP_GameInstance` |
| [`bp-menus.md`](bp-menus.md) | the boot screen, the Debug Start Menu, the debug settings and the benchmark result screen |
| [`bp-hud.md`](bp-hud.md) | small text widgets, the session timer, the performance overlay and the overlay HUD |
| [`bp-megadebug.md`](bp-megadebug.md) | the HUD's debug screen, Mega Debug and three of its panels, `BP_CheatManager` |
| [`bp-spawners.md`](bp-spawners.md) | five of the 30 room spawner Blueprints, among them the base `BP_RoomSpawner` |
| [`notes.tsv`](notes.tsv) | what was read: address, `read` or `partly`, what the function does |
| [`bp-notes.tsv`](bp-notes.tsv) | the same for Blueprint functions: `Package:Function`, status, text |
| [`names.tsv`](names.tsv) | names given here to functions the module does not name |

## Reading a sheet

- **Properties:** every reflected property with its byte offset in the object and its type. Exact: they come from the module's own reflection tables.
- **Functions:** the reflected ones with their parameters and flags (`BlueprintCallable`, `Exec`, `Static`, …), then the other methods the module exports for the class.
- **Code** is where the function's body is. For a reflected function it is the call its exec thunk makes; where a thunk makes several, the pick is a guess. `thunk` means the body is in the thunk itself, `Blueprint only` that there is no native code.
- **Calls and names** lists what the function calls and the strings it refers to, from the listing. A name like `sub_180…` is a function the module does not name; `[+N folded]` means the linker merged several identical functions at that address, so the name shown is only one of them.
- **Read** and **What it does** are empty until someone read the function. `read`: all of it. `partly`: the text says what was left out.

## Rebuilding

```bash
python3 -I ../scripts/atlas.py build "$G/Returnal-Returnal-Win64-Shipping.dll" returnal.asm atlas.json
```

```bash
sh build.sh atlas.json bp.json
```

`bp.json` is the Blueprint index: `python3 -I ../scripts/bp-index.py build <dump folder> bp.json`, from the asset reader's dumps of every Blueprint package (`--bytecode`).

`returnal.asm` is the full listing (`objdump -d --no-show-raw-insn`), as in the main README. To read one function:

```bash
python3 -I ../scripts/atlas.py skel atlas.json 0x18035a7b0
```

Addresses are valid only for the build named in the main README.
