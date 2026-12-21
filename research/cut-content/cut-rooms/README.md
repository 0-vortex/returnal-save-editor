# CutRooms

Opens Returnal's cut and test maps that you can actually play in, on PC. They are still in the game's files, but the game never takes you to them.

## Which maps

These are the maps that were opened with the console `open` command during this research, on 20 and 21 Dec 2026, where you spawned and could stand. The notes are what was seen then ([`../README.md`](../README.md), rows E06o, E06p, E06ad, E06q, E06s and E06ai).

| # | Map | What it is |
|---|---|---|
| 1 | `DM_Start_01` | Debug Minimal, the test biome's start room: a Reconstructor, an online orb and a door mesh |
| 2 | `DM_Corridor_01` | Debug Minimal: a test corridor. The first time it was opened, the game crashed in its travel-failure handler; on a later try it loaded |
| 3 | `DM_Corridor_02` | Debug Minimal: a large corridor |
| 4 | `PS5_TestLevel1_HT` | A PS5 test level you can explore |
| 5 | `Social_Empty_Sandbox` | The online-features sandbox |
| 6 | `Hospital_Empty` | A small hospital room. The bed plays a cutscene, once |

Left out:
- The Theia arena (`NM_Theia_00`), because [TheiaFight](../theia-fight/) handles it.
- The endings (`NM_Start`, `NM_Start_Cine`, `NM_Theia_Cine`).
- The benchmark maps. `AF_Benchmark_Boot` starts the game's benchmark, and leaving it while the benchmark runs crashed the game in `UBenchmarkManager::PopulateData`.
- Every map where you fell through: room layers, showpieces, and the Fractured Wastes versions of Crimson Wastes rooms.

## Use

- Install [UE4SS](https://github.com/UE4SS-RE/RE-UE4SS) 4.0.0, then copy the `CutRooms` folder into `Returnal/Binaries/Win64/ue4ss/Mods/`. To uninstall, delete the folder.
- During a run:
  - **F8** opens the next map and **Shift+F8** the previous one.
  - **F9** takes you back to base from one of these maps.
  - In the UE4SS console, `cutroom` lists the maps, `cutroom <number or name>` opens one, and `cutroom base` goes back to base.
- When you die in one of these maps, you go back to base and a new cycle starts.
- Wait about 10 seconds between maps. Opening a map right after another load crashed the game in the Theia tests.

## What it does

It opens the map with `open`, exactly like the console command, and loads nothing else. A death sends you to `/Game/Maps/System/Boot`, the map the whole game runs in, because the game's own restart does nothing in a map opened this way. It writes no files and changes no save data.

## Not known yet

- What happens to your current cycle when you leave it for one of these maps. Back up your `SaveGames` folder first.
