# MegaDebug 0.1.1

A UE4SS Lua mod for Returnal PC that shows the in-game developer menu the game ships with, "Mega Debug". It creates the game's own widget with the engine's stock widget functions and adds it to the viewport. No hooks, no files, no save or flag writes of its own.

**Status: not run yet** (written 23 Dec 2026 from the reading in [`../../README.md`](../../README.md), RE-105 and RE-106). Every call is wrapped, so a call that fails prints a line and nothing else changes.

**0.1.1 (23 Dec 2026):** the key is F2 instead of F9, which is CutRooms' "back to base" key. Keys the other mods hold: F5, F8, Shift+F8 and F9 (CutRooms), F7 (TheiaFight), F6 (SpeedrunKit's planned overlay), Insert (BPModLoaderMod), Ctrl+J, Ctrl+H and Ctrl+Num5 to Num9 (UE4SS's dumps), F3 (LineTraceMod, off). 0.1.0 was never run.

## Why a mod is needed

The menu is the widget `UI/DebugUI/WBP_MegaDebug`, a child of the HUD's debug screen `UI/DebugUI/WBP_DebugUIBase`. In development F6, or both sticks held down, ran the cheat command `OpenDebugMenu`, which asked the HUD to toggle that screen. In the retail build both ends are gone: the engine does not run debug key bindings, and the HUD's `ToggleDebugHUD` is an empty function. No launch option, config line or console command shows the menu.

## What the menu offers

Read from the Blueprint, not seen in game. RE-105 has the full table with what each control calls.
- **Still working, by the reading:** teleport to a room picked from a list; switch biome (in a fast-boot game); the fixed dungeon seed; reveal the minimap; money, clarity and key buttons; clear status effects; create a resume point; the auto-save modes; first-person view; the enemies-cannot-see toggle; the debug settings panel (RE-087); loadouts, meta modifiers, interactables and the weapon spawner panels.
- **Empty in this build:** god mode and every demigod or one-shot toggle, kill all enemies, spawn enemy, spawn collectible, slow motion, infinite ammo, alt-fire toggle, floating damage numbers, the notification test, map copy and paste, the entitlement boxes, and the menu's own close button.
- **Writes to the save:** Reset Save (wipes all three saves), the two developer-save buttons, Max and Reset abilities, the ciphers box (thing stats), Start Challenge and the challenge tier buttons.

## Install

With the game closed:
1. UE4SS must already work (see `research/cut-content/README.md`, section E06).
2. Copy this `MegaDebug` folder into `Returnal/Binaries/Win64/ue4ss/Mods/`.
3. For the buttons that run console commands (money, keys, clarity, abilities, first person), a cheat manager must exist: UE4SS's stock `CheatManagerEnablerMod` makes one (it is on in this machine's `mods.txt`).

## Use

1. Launch with a separate save folder (`-saveddirsuffix=<name>`) and Steam offline: several buttons write to the save.
2. Start a cycle. The menu needs a player in a biome.
3. Open the console with `~` and type `megadebug`, or press F2. The same command or key takes the menu away again; the menu's own close button does nothing in this build.
4. `megadebug_info` prints the player controller, whether the menu's class is loaded, whether a cheat manager exists, and changes nothing.

While the menu is up it stops the player's movement every frame; the game is not paused.

`UE4SS.log` shows `[MegaDebug] loaded` at start and a line for each command.

## Remove

With the game closed, delete `ue4ss/Mods/MegaDebug`.

## Not known yet

- Whether the widget builds and takes input when it is created outside the game's screen stack. The other route, pushing `WBP_DebugUIBase_C` through the screen manager (`PushScreenByClass`), is the developers' own, but how to pop it again is not read.
- Whether the mouse reaches the buttons; keyboard and gamepad focus is set by the menu itself.
- What each working control does in practice. One launch that opens the menu and tries the room teleport settles the first two points.
