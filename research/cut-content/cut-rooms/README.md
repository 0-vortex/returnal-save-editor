# CutRooms

Opens Returnal's cut rooms on PC: maps that are still in the game's files, but that no shipped layout ever places. Version 0.1.0 has **not been tested in game yet**.

## Which rooms

The rooms workbook ([`../../rooms/rooms.xlsx`](../../rooms/rooms.xlsx), Rooms sheet) lists 80 rooms that no shipped layout uses. Only 16 of their maps are in the game's paks; the other 64 cannot be opened. Two of the 16 are left out:

- `NM_Theia_00`, the Theia fight. [TheiaFight](../theia-fight/) handles it.
- `DM_Corridor_01`, which crashed the game when it was opened during this research.

That leaves 14:

| # | Room | What it is | Opened before |
|---|---|---|---|
| 1 | `AF_Showpiece_Large_04` | Overgrown Ruins showpiece, an exterior setpiece | no |
| 2 | `AF_Showpiece_Small_02` | Overgrown Ruins showpiece | no |
| 3 | `AF_Showpiece_Small_04` | Overgrown Ruins showpiece | no |
| 4 | `IC_AscendingEnd_00` | Fractured Wastes version of a Crimson Wastes room | no |
| 5 | `IC_CaveEnd_00` | Fractured Wastes version of a Crimson Wastes room | no |
| 6 | `IC_EaglesNest_Cave_00` | Fractured Wastes version of a Crimson Wastes eagle nest | no |
| 7 | `IC_Proto_Branch_Bonus` | Fractured Wastes prototype bonus room | no |
| 8 | `WindTest_MN` | Crimson Wastes prototype, a wind test | yes, it loaded |
| 9 | `DM_Start_01` | Debug Minimal, the test biome's start room | yes, it loaded |
| 10 | `DM_Corridor_02` | Debug Minimal test corridor | no |
| 11 | `AF_Vista_06_Benchmark` | The PC benchmark's vista scene | no |
| 12 | `AF_Benchmark_Boot` | The PC benchmark's boot map | yes, it loaded |
| 13 | `NM_Start_Cine` | Nightmare ending set; may play the ending and credits | no |
| 14 | `NM_Theia_Cine` | The bridge ending with Theia in it; plays the ending and credits | yes |

"Opened before" means opened with the console `open` command during this research, without this mod.

## Use

- Install [UE4SS](https://github.com/UE4SS-RE/RE-UE4SS) 4.0.0, then copy the `CutRooms` folder into `Returnal/Binaries/Win64/ue4ss/Mods/`. To uninstall, delete the folder.
- During a run:
  - **F8** opens the next room and **Shift+F8** the previous one.
  - **F9** takes you back to base from a cut room.
  - In the UE4SS console, `cutroom` lists the rooms, `cutroom <number or name>` opens one, and `cutroom base` goes back to base.
- When you die in a cut room, you go back to base and a new cycle starts.
- Wait about 10 seconds between rooms. Opening a map right after another load crashed the game in the Theia tests.

## What it does

- It opens the room's map with `open`, the same as the console command.
- Once the room is up, it loads into it the room's own sublevels and its biome's sky and atmosphere: the sublevels from the room's `META_*` file, without its LOD levels, and the sky and atmosphere from the biome config's global sublevels. That is how TheiaFight lights the Theia arena.
- A death sends you to `/Game/Maps/System/Boot`, the map the whole game runs in. The game's own restart does nothing in a map opened this way.
- It writes no files and changes no save data.

## Not known yet

- Whether each room loads, is lit, and has a floor and a place to spawn. Showpieces are backdrops, so they may have no floor.
- Whether Shift+F8 triggers only the previous-room binding.
- What happens to your current cycle when you leave it for a cut room. Back up your `SaveGames` folder first.
