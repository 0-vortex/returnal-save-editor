# BootMenu 0.2.0

A UE4SS Lua mod for Returnal PC that shows the developer boot menu the game ships with. It calls one function of the game's own boot screen, `DevShowMenu`, and nothing else: no hooks, no files, no save or flag writes of its own.

**Status: works in game** (22 Dec 2026, Steam build of 25 Apr 2023, UE4SS 4.0.0; record in [`../../../layout-newgame/README.md`](../../../layout-newgame/README.md) §I). It was installed for that test and removed after it. Use it with a separate profile (`-saveddirsuffix=<name>`): the menu it shows has a button that wipes the save (RE-070). The reading it rests on is in [`../../README.md`](../../README.md), records RE-014, RE-015 and RE-059.

**0.2.0 (23 Dec 2026):** `bootmenu_info` also prints the world's net driver, read-only. That one line is **not run
yet**; it is wrapped so a failed read prints "unreadable" and nothing else changes. 0.1.0 is the version that ran.

## Why a mod is needed

The menu is part of the boot screen (`UI/BootMenu/WBP_BootMenu`). The game shows it only when `IsDeveloperMode()` is true, and in the retail build that function always returns false. No launch option, config line or console command reaches it.

## What the menu offers

Read from the Blueprint, not seen in game:
- a start button and a resume button;
- quick starts for Overgrown Ruins, Crimson Wastes, Derelict Citadel, Echoing Ruins, Abyssal Scar, Fractured Wastes, Nightmare, Debug_Minimal and the three Tower phases. They call the same function as the launch options `-BootBiome=` and `-TTBoot=`;
- a benchmark button and a main-menu button;
- a checkbox that turns the layout cache off (`HMQ.LevelGenCacheEnabled`), which makes the game generate layouts live.

## Install

With the game closed:
1. UE4SS must already work (see `research/cut-content/README.md`, section E06).
2. Copy this `BootMenu` folder into `Returnal/Binaries/Win64/ue4ss/Mods/`.
3. In the Steam launch options, add ` -BootBiome=CrimsonCity` after `%command%` and any options already there.

Step 3 keeps the boot screen idle. Without it the boot screen starts the game by itself at once, and the menu's buttons then do nothing. `CrimsonCity` is a biome name the boot menu accepts but has no biome for, so nothing loads.

## Use

1. Put a throwaway profile in the save folder first, and keep Steam offline. The menu's buttons write story flags into the profile, as the launch options do.
2. Launch. The screen stays on the boot screen with nothing loading.
3. Open the console with `~` and type `bootmenu`, or press F11.
4. `bootmenu_info` prints what the boot screen is doing and changes nothing: the screen object, `Launching`, the
   boot menu state, and the world's net driver (`none` when the world has none; see RE-088 for why that matters).

`UE4SS.log` shows `[BootMenu] loaded` at start and a line for each command.

## Remove

With the game closed, delete `ue4ss/Mods/BootMenu` and take ` -BootBiome=CrimsonCity` out of the launch options.

## Not known yet

- What each button does is read through in [`../../developer-menus.md`](../../developer-menus.md), with the one launch that
  is still needed. The buttons were pressed in game on 22 Dec 2026; which input pressed them is not on record.
