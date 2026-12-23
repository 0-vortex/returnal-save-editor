# Seed sheet: five layouts per biome for a fresh-profile start (22 Dec 2026)

**How to start one** (README section F, tested on PC):
1. Use a profile with no suspended cycle; the tests used a fresh one.
2. Add the launch option `-BootBiome=<biome>`.
3. Add this to `Engine.ini` (user config, `Saved/Config/WindowsNoEditor/`):
   ```ini
   [ConsoleVariables]
   HMQ.LevelGenCacheForcedSeed=<seed>
   ```

There's no Suspend Cycle in such a start, so play it in one go and leave with the console `quit`. Remove both settings before normal play.

**Careful: a seed the game can't find may rewrite your profile's story flags** (RE-083: read in the game's code, untested).
- If the forced seed isn't in the folder of the save's story state, the game falls back. It removes that biome's story flags from the profile and searches again.
- In Overgrown Ruins that drops `BladeIntro`, `ActComplete02`, `FirstTimeSecondPlay`, `AltFireIntroduced`, `SeenMaterializer`, `MistIntroduced`, `ParasiteIntro`, `MistGatePassed`, `CitadelGateVO` and `HouseKeyFound`, and sets `FirstPlay` and `ChaserIntro`.
- It happens with a seed on a save that isn't fresh (another story state). It also happens with the `Engine.ini` line left in when the next biome loads, because the seed is then looked up in that biome too.
- So:
  - use these seeds on a fresh profile, as first visits;
  - add `HMQ.LevelGenFlagFallback=0` under the same `[ConsoleVariables]` line, so a miss only fails the load (also untested);
  - back up the save folder first.

**Where the seeds come from:**
- Each is from the first-visit folder of its biome, the story state a fresh profile has. The six seeds tested in F3 came from these same folders and all hit.
- Tested in game: Overgrown Ruins `1011824799` and Echoing Ruins `1848330459`. The other picks are untested one by one.
- Only seeds below 2^31 are listed, because larger values weren't tested.

**What the columns measure** (from the decoded layout files, `catalog-shipped.tsv`):
- **Distance:** room centre to room centre along the doors, not an actual running line.
  - Derelict Citadel and Abyssal Scar use the first-visit route: tower activation for the Citadel, the Delphic Visor for the Scar.
  - In Crimson Wastes the teleporters, and in the Citadel the link to the boss, count as one room and no distance.
- **Fights:** enemies are not in the layout files. "Fewest/most rooms" (to the boss, or in the whole layout where that count is the same everywhere) is only a proxy.
- **Reward rooms:** rooms whose type or name says reward.
- **Health / Max HP:** pickups the layout places. Enemy drops and chest contents aren't included.
- **Fractured Wastes:** it has no boss room. Every first-visit layout has the same key tour (58 rooms, out and back, an estimate), and most have 11 max-HP pickups. So its picks use secret rooms and health instead.

### Overgrown Ruins (`-BootBiome=AlienForest`, folder `000000000000`, 85 layouts with seeds below 2^31)

| Best for | Seed | Layout | Rooms | Rooms to the boss | Metres to the boss | Reward rooms | Health | Max HP |
|---|---|---|---|---|---|---|---|---|
| Shortest walk to the boss | `1011824799` | `x2x/2055692206` #19 | 66 | 21 | 2,611 | 10 | 16 | 4 |
| Fewest rooms to the boss (fewest fights, proxy) | `913796526` | `x0x/1868047099` #27 | 70 | 21 | 2,670 | 11 | 15 | 5 |
| Most rooms to the boss (most fights, proxy) | `1877529220` | `x0x/1868047099` #22 | 62 | 29 | 3,907 | 7 | 14 | 4 |
| Most reward rooms | `657586983` | `x2x/2055692206` #3 | 77 | 29 | 3,541 | 11 | 23 | 4 |
| Most max-HP pickups | `952561673` | `x2x/2055692206` #39 | 75 | 24 | 3,035 | 10 | 16 | 7 |

### Crimson Wastes (`-BootBiome=CrimsonDesert`, folder `000`, 98 layouts with seeds below 2^31)

| Best for | Seed | Layout | Rooms | Rooms to the boss | Metres to the boss | Reward rooms | Health | Max HP |
|---|---|---|---|---|---|---|---|---|
| Shortest walk to the boss | `1061790627` | `xx1/431388891` #13 | 36 | 19 | 2,237 | 8 | 24 | 11 |
| Fewest rooms in the layout (fewest fights, proxy) | `208932074` | `xx1/431388891` #33 | 34 | 19 | 2,333 | 6 | 22 | 12 |
| Most rooms in the layout (most fights, proxy) | `1355189917` | `xx1/431388891` #90 | 36 | 19 | 2,928 | 7 | 17 | 9 |
| Most reward rooms | `1178201890` | `xx1/431388891` #84 | 36 | 19 | 2,304 | 8 | 23 | 12 |
| Most max-HP pickups | `2026957382` | `xx1/431388891` #16 | 35 | 19 | 2,595 | 6 | 31 | 17 |

### Derelict Citadel (`-BootBiome=Citadel`, folder `0`, 93 layouts with seeds below 2^31)

| Best for | Seed | Layout | Rooms | Rooms first-visit route | Metres first-visit route | Reward rooms | Health | Max HP |
|---|---|---|---|---|---|---|---|---|
| Shortest walk to the boss | `1890367152` | `1270383722` #54 | 38 | 14 | 2,775 | 10 | 16 | 10 |
| Fewest rooms in the layout (fewest fights, proxy) | `1876927809` | `1270383722` #149 | 34 | 14 | 3,186 | 7 | 19 | 11 |
| Most rooms in the layout (most fights, proxy) | `1634165371` | `1270383722` #19 | 39 | 14 | 3,305 | 11 | 15 | 10 |
| Most reward rooms | `2055800240` | `1270383722` #85 | 39 | 14 | 2,806 | 11 | 18 | 11 |
| Most max-HP pickups | `1845299137` | `1270383722` #60 | 35 | 14 | 3,066 | 8 | 24 | 12 |

### Echoing Ruins (`-BootBiome=Swamp`, folder `0`, 161 layouts with seeds below 2^31)

| Best for | Seed | Layout | Rooms | Rooms to the boss | Metres to the boss | Reward rooms | Health | Max HP |
|---|---|---|---|---|---|---|---|---|
| Shortest walk to the boss | `1848330459` | `x01/366605227` #36 | 40 | 12 | 1,488 | 6 | 5 | 9 |
| Fewest rooms in the layout (fewest fights, proxy) | `2000476379` | `x20/3941070822` #4 | 35 | 12 | 1,543 | 5 | 2 | 7 |
| Most rooms in the layout (most fights, proxy) | `1384901357` | `x00/1376983005` #36 | 40 | 12 | 1,543 | 6 | 5 | 9 |
| Most reward rooms | `1642164470` | `x00/1376983005` #44 | 39 | 12 | 1,602 | 6 | 9 | 9 |
| Most max-HP pickups | `1519535056` | `x20/3941070822` #6 | 39 | 12 | 1,498 | 6 | 7 | 9 |

### Fractured Wastes (`-BootBiome=IceComplex`, folder `0`, 107 layouts with seeds below 2^31)

| Best for | Seed | Layout | Rooms | Secret rooms | Reward rooms | Health | Max HP |
|---|---|---|---|---|---|---|---|
| Fewest rooms in the layout (fewest fights, proxy) | `738403463` | `00/1499394565` #29 | 37 | 1 | 5 | 28 | 11 |
| Most rooms in the layout (most fights, proxy) | `1460889133` | `01/979900107` #23 | 41 | 2 | 8 | 33 | 9 |
| Most secret rooms | `1545278828` | `01/979900107` #29 | 41 | 2 | 8 | 30 | 11 |
| Most reward rooms | `1983163158` | `01/979900107` #37 | 40 | 1 | 8 | 35 | 11 |
| Most health pickups | `1108192972` | `10/1448409657` #5 | 40 | 2 | 7 | 37 | 11 |

### Abyssal Scar (`-BootBiome=UnderwaterRuins`, folder `00`, 87 layouts with seeds below 2^31)

| Best for | Seed | Layout | Rooms | Rooms first-visit route | Metres first-visit route | Reward rooms | Health | Max HP |
|---|---|---|---|---|---|---|---|---|
| Shortest walk to the boss | `116114111` | `x/3588142762` #125 | 44 | 16 | 3,589 | 7 | 12 | 12 |
| Fewest rooms to the boss (fewest fights, proxy) | `1048395287` | `x/3588142762` #51 | 42 | 16 | 3,590 | 8 | 21 | 12 |
| Most rooms to the boss (most fights, proxy) | `1016787607` | `x/3588142762` #95 | 39 | 20 | 5,219 | 5 | 19 | 12 |
| Most reward rooms | `2129832801` | `x/3588142762` #43 | 45 | 16 | 4,349 | 9 | 21 | 11 |
| Most max-HP pickups | `634903616` | `x/3588142762` #53 | 42 | 16 | 3,707 | 5 | 26 | 12 |

