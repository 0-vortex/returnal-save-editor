# Community mods and modding resources for Returnal on PC

**Start with [report.md](report.md):** which mods matter and what to change in our code. This file is the full catalogue behind it.

Every Returnal mod and modding resource we could find on 24 Dec 2026, what each one does, and which of our sessions can reuse it. Per-mod technique notes are in [notes.md](notes.md); the Nexus catalogue as a sheet is [nexus-mods.tsv](nexus-mods.tsv).

**Labels.** A mod's "what it does" is what its author reports, unless the "Code read" column says we read it. In [notes.md](notes.md) every claim is marked **[author]** (the author reports it, tried by them in game), **[code]** (read in their code) or **[RE]** (checked by priority reversing, with the finding id).

**Sessions.** SRK: "Speedrunner mod: weapon trait control research" (SpeedrunKit and MegaDebug). Blade: "Infinite Chaos Atropian Blade mod: brainstorm". Priority RE: "Priority reversing". Main: the save editor and the UE4SS setup.

## What other people already solved

| Our problem | Who solved it, and how | Status | For |
|---|---|---|---|
| The developer menu (Mega Debug) without the menu holding the player | Str4ng3us (Nexus 111): one hidden copy of `WBP_MegaDebug_C` (opacity 0, collapsed, z-order -100) whose buttons are called by their `BndEvt__…__DelegateSignature` handlers, so the game's own Blueprint runs while the menu never takes input | [code]; buttons tried one by one in game [author] | SRK (MegaDebug) |
| Buttons of the developer menu that do nothing | Str4ng3us: god mode through the `HealthComponent` (`ChangeGodMode`), one-shot through `HealthComponent:Drain`, spawning through the cheat manager's `SpawnActor` | [code]; RE-164 agrees on the menu route [RE] | SRK (MegaDebug) |
| Giving items, money, keys, abilities | Str4ng3us (`grant.lua`, `UInventory` `AddMoney`); cfemen's Cheat Engine table runs the game's own cheat functions (`SpawnLoot`, `ModifyMoney`, `ModifyPlayerKeys`, `UnlockAllItems`, `MaxPlayerAbilities`) | [code], [author]; the functions are in `classes/cheats.md` [RE] | SRK |
| Text and menus on screen | Str4ng3us: UMG widgets, a mouse-driven menu, a combo-box fallback where setting text failed; neolud (Nexus 101): a category added to the game's own Controls settings from clones of the game's setting widgets | [code] | SRK |
| No sword cooldown | JobesJoestar (Nexus 98): a pak of 17 property values | RE-161 [RE] | Blade |
| No dash cooldown, dash tuning | JobesJoestar (Nexus 97, pak, not read); yakuzadeso (Nexus 49, 50, hidden): dash charges, cooldowns, speed, invulnerability as data, a basic and a phasing (Tower) dash | [author]; the two assets `DA_DashSettings_Basic` and `DA_DashSettings_Phasing`, read at each dash: RE-P010; 97 sets `CoolDown` 0 and `ChargeCount` 999 there: RE-P013 [RE] | Blade |
| Acting during the dash | yakuzadeso (Nexus 7, 8): paks that allow jumping and shooting during the dash | [author]; what blocks each (`GA_Dash`'s blocked tag, `GE_FireWeaponOff`): RE-P011; the paks remove exactly those: RE-P013 [RE] | Blade |
| Weapon trait level-ups | djoole (Nexus 90): a pak that cuts the kill counts 15/45/100 to 2x, 4x or 1/1/1, taking effect at a new cycle | [author]; `KillsToUnlockTraitLevel` in `BP_PlayerWeaponWithTraits`, copied into each rolled trait as `UnlockGoal`: RE-P009, RE-P013 [RE] | SRK |
| Practice start at a set proficiency | djoole (Nexus 91): a pak edit of `DA_ProficiencySettings`; without a pak, `ProficiencyComponent:SetLevel(n)` and the console variable `Tourist.Proficiency.OverrideMaxLevel` | RE-P013, RE-P014 [RE] | SRK |
| Starting weapon | yakuzadeso (Nexus 54): `DefaultGun` on the pawn and both default objects | [code]; names RE-165 [RE] | SRK |
| Teleport, the Tower in co-op | yakuzadeso (Nexus 47, 60): the cheat manager's `Teleport`; fixed Tower coordinates with `K2_SetActorLocationAndRotation` | [code] | SRK |
| A data asset changed in memory | yakuzadeso (Nexus 48): `DA_PlayerTetheringSettings.DefaultSettings` rewritten 10 s after `ClientRestart` | [code] | SRK, Priority RE |
| Engine commands from Lua | ChaddingtonDuck: `KismetSystemLibrary:ExecuteConsoleCommand` (`t.MaxFPS`, `showdebug`, `teleport`, `DestroyTarget`) | [code] | SRK |
| Knowing a button is held, and aim state | neolud (Nexus 101): `APlayerController::InputKey` for presses and releases, `UPlayerInput::GetKeysForAction` for live bindings, `UAltFireComponent.bWantsToAltFireMode` and the aim trigger flags | [code], natively; the Lua equivalents are untested | Blade |
| A ray from the camera (target picking) | ChaddingtonDuck: `KismetSystemLibrary:LineTraceSingle` from `PlayerCameraManager` along its forward vector | [code] | Blade |
| The stats display on Space | yakuzadeso (Nexus 57) calls `ToggleDebugInputKeys()`; RE-163 shows `bDebugKeysEnabled = false` is cleaner | [code], RE-163 [RE] | SRK, Main |
| Multiplayer enemy scaling | yakuzadeso (Nexus 58 Lua, 96 pak): `MultiplayerHealthScaling` 1.4 and `MultiplayerDamageScaling` 1.2 | [author]; on the enemy manager (`BP_EnemyManager`), damage is 1.25 in the shipped game, and a live edit reaches only enemies scaled afterwards: RE-P008 [RE] | SRK |
| Pre-order suits on PC | Thotep (Nexus 38, 44): the PSN link spoofed in the save | used by the editor, confirmed in game (T10) | Main |
| VP9 videos under CrossOver | rogercrocha (GitHub, `returnal-vp9-to-h264`): the same conversion to H.264 as `research/crossover` step 3, for Windows | [code] | Main |
| Suspend-cycle backups | Avit Kori (Nexus 89), dannofx and polybius12 (GitHub): copy the three save files out and back, no parsing | [author], [code] | Main |
| Text drawn in the game, natively | InsideExploit (GitHub, 2023): `Canvas.K2_DrawText` from a hook on the viewport client's draw | [code] | SRK |
| Damage from code | Masi-B (GitHub): the exported `UHealthComponent::ApplyDamage_Internal`; Str4ng3us: `HealthComponent:Drain` from Lua | [code] | Blade |
| Video-based Tower splits | marcinjakubowski (GitHub, 2022): OCR of the Tower's phase, room, score and multiplier | [code] | SRK |

## Downloaded and read

On 24 Dec the user downloaded fourteen files into `~/Downloads/mods`: the Lua mods 53, 55, 56, 58, 59 and 61, No-Intro (65), Str4ng3 v5 (111), and the paks 7, 8, 90, 91, 94 and 97. The Lua and the batch file are read ([notes.md](notes.md)); priority reversing diffed the paks against the originals (RE-P013, `research/reverse-engineering/priority/community-paks.md`), since our rules keep reading game assets in the reverse-engineering sessions.

Nothing else on Nexus is worth a download: the rest are cosmetic and localisation paks, ReShade presets, ini tweaks, Windows tools and closed DLLs (88, 104). 49 and 50 are hidden on Nexus, so their files can't be had; RE-P010 covers what they changed. The open-source DLLs (101, 102, 103) were read on GitHub.

## Nexus Mods (all 111 ids)

[nexusmods.com/games/returnal](https://www.nexusmods.com/games/returnal/mods), read through its public API on 24 Dec 2026. "Updated" is the page's last update. "Code read": **yes** (by whom), **used** (the file is used by the editor), **page** (only the mod page), **binary** (only a DLL to read), **ours**, or **-** (nothing to read). Cosmetic paks are listed for completeness.

| # | Mod | Author | What it does | Type | UE4SS | Updated | Code read | Useful for |
|---|---|---|---|---|---|---|---|---|
| 1 | [Disable TAA and Chromatic Aberration](https://www.nexusmods.com/returnal/mods/1) | yakuzadeso | Turns off TAA and chromatic aberration in Engine.ini. | ini | - | 2023-02-17 | page | - |
| 2 | [Performance boost for potato PC (hidden)](https://www.nexusmods.com/returnal/mods/2) | yakuzadeso | Performance preset for weak PCs: shadows, fog, post-processing off. | ini | - | 2023-03-05 | page | - |
| 3 | [Disable Fog (removed)](https://www.nexusmods.com/returnal/mods/3) | yakuzadeso | Fog off. | ini | - | 2023-02-15 | page | - |
| 4 | [Toggle HUD](https://www.nexusmods.com/returnal/mods/4) | Akelaphobia | F1 to F4 hide groups of HUD shaders (all, all but the minimap, the crosshair). | ReShade ShaderToggler config | - | 2023-02-20 | page | - |
| 5 | [EZ Auto Backup (Including Skip Intro option)](https://www.nexusmods.com/returnal/mods/5) | ai8772 | Save backup manager made for Elden Ring, with an intro-skip option. | Windows tool (AutoHotkey exe) | - | 2024-10-06 | page | - |
| 6 | [No Fog](https://www.nexusmods.com/returnal/mods/6) | yakuzadeso | Fog off. | ini | - | 2023-02-17 | page | - |
| 7 | [Can jump while dashing](https://www.nexusmods.com/returnal/mods/7) | yakuzadeso | Removes Player.Abilities.Jump from GA_Dash's blocked tags; a jump then ends the dash. | pak (1 KB) | - | 2023-02-19 | yes (priority RE, RE-P013) | Blade |
| 8 | [Can shoot while dashing](https://www.nexusmods.com/returnal/mods/8) | yakuzadeso | Removes GE_FireWeaponOff from both dash settings assets, so you can shoot during the dash. | pak (2 KB) | - | 2023-02-19 | yes (priority RE, RE-P013) | Blade |
| 9 | [DLSSTweaks](https://www.nexusmods.com/returnal/mods/9) | emoose | Forces DLAA and picks DLSS presets. | DLL (DLSSTweaks, generic) | - | 2023-02-18 | page | - |
| 10 | [HumbleQuickTweaks4graphics (hidden)](https://www.nexusmods.com/returnal/mods/10) | R457 | Graphics tweaks, RT and non-RT versions. | pak | - | 2023-02-18 | page | - |
| 11 | [Halved Prices](https://www.nexusmods.com/returnal/mods/11) | yakuzadeso | Shop prices halved (after a death). | pak | - | 2023-02-19 | page | - |
| 12 | [Free Shops](https://www.nexusmods.com/returnal/mods/12) | yakuzadeso | Shops free. | pak | - | 2023-02-19 | page | - |
| 13 | [No curses from chests](https://www.nexusmods.com/returnal/mods/13) | yakuzadeso | Chests never curse. | pak | - | 2023-02-19 | page | - |
| 14 | [No curses from parasites (hidden)](https://www.nexusmods.com/returnal/mods/14) | yakuzadeso | Parasites never curse. | pak | - | 2023-02-19 | page | - |
| 15 | [Double Obolites from chunks](https://www.nexusmods.com/returnal/mods/15) | yakuzadeso | Obolite chunks give double. | pak | - | 2023-02-20 | page | - |
| 16 | [No curses from keys](https://www.nexusmods.com/returnal/mods/16) | yakuzadeso | Malignant keys never curse. | pak | - | 2023-02-20 | page | - |
| 17 | [No curses from Obolite chunks](https://www.nexusmods.com/returnal/mods/17) | yakuzadeso | Malignant obolite chunks never curse. | pak | - | 2023-02-20 | page | - |
| 18 | [No curses from items](https://www.nexusmods.com/returnal/mods/18) | yakuzadeso | Cursed items never curse. | pak | - | 2023-02-20 | page | - |
| 19 | [Returnal_Remove_Vignette_Fog (removed)](https://www.nexusmods.com/returnal/mods/19) | Petter Wahlman | Fog and vignette off. | ini | - | 2023-02-20 | page | - |
| 20 | [Disable Vignette](https://www.nexusmods.com/returnal/mods/20) | yakuzadeso | Vignette off. | ini | - | 2023-02-20 | page | - |
| 21 | [RemoteVignette (removed)](https://www.nexusmods.com/returnal/mods/21) | Petter Wahlman | Fog and dust vignette off. | ini | - | 2023-02-20 | page | - |
| 22 | [RemoveVignette](https://www.nexusmods.com/returnal/mods/22) | badeip | Fog and dust vignette off. | ini | - | 2023-02-20 | page | - |
| 23 | [Cheaper Cthonos](https://www.nexusmods.com/returnal/mods/23) | yakuzadeso | Cthonos costs less ether. | pak | - | 2023-02-22 | page | - |
| 24 | [Free Cthonos](https://www.nexusmods.com/returnal/mods/24) | yakuzadeso | Cthonos free. | pak | - | 2023-02-20 | page | - |
| 25 | [Free Reconstructor](https://www.nexusmods.com/returnal/mods/25) | yakuzadeso | Reconstructor free. | pak | - | 2023-02-20 | page | - |
| 26 | [Cheaper Reconstructor](https://www.nexusmods.com/returnal/mods/26) | yakuzadeso | Reconstructor costs 1 ether. | pak | - | 2023-02-20 | page | - |
| 27 | [Better Chronosis (Multiplayer fix) (hidden)](https://www.nexusmods.com/returnal/mods/27) | yakuzadeso | Chronosis stays usable after a co-op disconnect (not after a suspend). | pak | - | 2023-02-22 | page | Priority RE |
| 28 | [Player Tweaks](https://www.nexusmods.com/returnal/mods/28) | yakuzadeso | One resin gives max integrity; a revive heals the partner more. | pak | - | 2023-02-23 | page | - |
| 29 | [Returnal save game 100 percent story done](https://www.nexusmods.com/returnal/mods/29) | X-Ray01 | Story-complete save, some collectibles missing. | save | - | 2023-02-21 | page | Main |
| 30 | [NANITE RESHADE](https://www.nexusmods.com/returnal/mods/30) | LorenzoK84 | ReShade preset. | ReShade preset | - | 2023-02-22 | page | - |
| 31 | [Cheaper Damaged Fabricator](https://www.nexusmods.com/returnal/mods/31) | yakuzadeso | Damaged fabricator cheaper. | pak | - | 2023-02-22 | page | - |
| 32 | [Free Damaged Fabricator](https://www.nexusmods.com/returnal/mods/32) | yakuzadeso | Damaged fabricator free. | pak | - | 2023-02-22 | page | - |
| 33 | [Cinematic Epic (Hidden Graphics Settings better than Epic) (hidden)](https://www.nexusmods.com/returnal/mods/33) | yakuzadeso | Unlocks the hidden Cinematic scalability level under the Epic setting. | ini | - | 2023-02-24 | page | - |
| 34 | [sdfsdf (removed)](https://www.nexusmods.com/returnal/mods/34) | Pionist | First upload of 35. | pak | - | 2023-02-25 | page | - |
| 35 | [Hard Mode - Brutal Mode - Easy Mode](https://www.nexusmods.com/returnal/mods/35) | Pionist | Easy, Hard and Brutal presets: health, weapon damage, prices. | pak (2.6 MB) | - | 2023-02-25 | page | - |
| 36 | [Cutscenes to Scale](https://www.nexusmods.com/returnal/mods/36) | Handbrake | Cutscenes and tutorial videos re-encoded at lower resolutions (game files). | movies | - | 2023-03-04 | page | Main |
| 37 | [R457 Graphics and Fluidity Tweaks](https://www.nexusmods.com/returnal/mods/37) | R457 | Graphics and stability tweaks for co-op. | pak | - | 2023-03-22 | page | - |
| 38 | [A Fresh Save with Pre-Order Suits Unlocked](https://www.nexusmods.com/returnal/mods/38) | Thotep | Fresh save with the pre-order suits: PSN link spoofed in the save. Used by the editor (T10). | save | - | 2023-03-03 | used | Main |
| 39 | [Returnal Simple and Clean Reshade](https://www.nexusmods.com/returnal/mods/39) | LordZannen | ReShade preset. | ReShade preset | - | 2023-03-03 | page | - |
| 40 | [Selene the Selenite](https://www.nexusmods.com/returnal/mods/40) | eddy0566 | Selene skin. | pak, cosmetic | - | 2023-03-04 | - | - |
| 41 | [Selene tribal tattoos](https://www.nexusmods.com/returnal/mods/41) | eddy0566 | Selene skin. | pak, cosmetic | - | 2023-03-05 | - | - |
| 42 | [Subtle Reshade](https://www.nexusmods.com/returnal/mods/42) | dragoncosmico | ReShade preset. | ReShade preset | - | 2023-03-05 | page | - |
| 43 | [Selene Black Ninja](https://www.nexusmods.com/returnal/mods/43) | eddy0566 | Selene skin. | pak, cosmetic | - | 2023-03-07 | - | - |
| 44 | [Pre-Order Suit Unlocker (wastebinned)](https://www.nexusmods.com/returnal/mods/44) | Thotep | Batch file and hex script that spoof the PSN link in an existing save; files removed. | save-edit script (XVI32) | - | 2023-03-09 | page | Main |
| 45 | [Nude Mod (wastebinned)](https://www.nexusmods.com/returnal/mods/45) | I found it | Removed. | pak, cosmetic | - | 2023-03-10 | - | - |
| 46 | [Metroid Other M Zero Suit Samus Mod](https://www.nexusmods.com/returnal/mods/46) | User619 | Character replacement. | pak, cosmetic | - | 2023-03-11 | - | - |
| 47 | [Teleport Key](https://www.nexusmods.com/returnal/mods/47) | yakuzadeso | F1 calls the cheat manager's Teleport (to the crosshair). | UE4SS Lua | 2.5.1 | 2023-03-27 | yes (us) | SRK |
| 48 | [Custom Tethering Settings - Can be toggled on and off in-game](https://www.nexusmods.com/returnal/mods/48) | yakuzadeso | F2/F3/F4 rewrite the distances in DA_PlayerTetheringSettings. | UE4SS Lua | 2.5.2 | 2023-03-12 | yes (us) | SRK |
| 49 | [Better Dash - Fully customizable Modular and All in one versions (hidden)](https://www.nexusmods.com/returnal/mods/49) | yakuzadeso | Dash charges, duration, cooldowns, speed 3000, post-dash invulnerability 0.2, as data values. | UE4SS Lua | 2.5.1 | 2023-03-12 | page (hidden, no download) | Blade |
| 50 | [Infinite Dash - Fully customizable Modular and All in one versions (hidden)](https://www.nexusmods.com/returnal/mods/50) | yakuzadeso | Dash with no cooldown and endless charges and duration. | UE4SS Lua | 2.5.1 | 2023-03-12 | page (hidden, no download) | Blade |
| 51 | [Metroid Dread Samus Power Suit Mod](https://www.nexusmods.com/returnal/mods/51) | User619 | Character replacement. | pak, cosmetic | - | 2023-03-26 | - | - |
| 52 | [A TRIBUTE TO STAR TREK](https://www.nexusmods.com/returnal/mods/52) | eddy0566 and user619 | Character replacement. | pak, cosmetic | - | 2023-03-27 | - | - |
| 53 | [Spawn with Extra Lives and-or gain Extra Lives on X amount of kills - Fully Customizable](https://www.nexusmods.com/returnal/mods/53) | yakuzadeso | Extra lives: full heal at zero health, more lives every X kills (hook on AdrenalineComponent:OnEnemyKilled); E revives a co-op client. | UE4SS Lua | 2.5.2 | 2023-04-04 | yes (us) | SRK, Blade |
| 54 | [Custom Starting Weapons - Fully Customizable](https://www.nexusmods.com/returnal/mods/54) | yakuzadeso | Starting weapon through DefaultGun; in-game names mapped to classes. | UE4SS Lua | 2.5.2 | 2023-04-05 | yes (main session) | SRK |
| 55 | [Custom Health amount - Fully Customizable](https://www.nexusmods.com/returnal/mods/55) | yakuzadeso | Sets the player's health; the health bar can draw wrong. | UE4SS Lua | 2.5.1 | 2023-04-03 | yes (us) | SRK |
| 56 | [Custom FOV - Hotkeys and fully customizable](https://www.nexusmods.com/returnal/mods/56) | yakuzadeso | FOV from the script or plus/minus hotkeys, past the menu's range. | UE4SS Lua | 2.5.1 | 2023-04-03 | yes (us) | SRK |
| 57 | [Disable Debug Info](https://www.nexusmods.com/returnal/mods/57) | yakuzadeso | Turns off the debug keys that UE4SS's CheatManagerEnablerMod arms. | UE4SS Lua | 2.5.1 | 2023-04-05 | yes (main session) | SRK, Main |
| 58 | [Custom Enemy Health and Damage Scaling for Multiplayer - Fully customizable](https://www.nexusmods.com/returnal/mods/58) | yakuzadeso | Sets MultiplayerHealthScaling and MultiplayerDamageScaling on the enemy manager and its defaults (RE-P008). | UE4SS Lua | 2.5.2 | 2026-05-25 | yes (us) | SRK |
| 59 | [Heal and-or increase max health on X amount of kills - Fully customizable](https://www.nexusmods.com/returnal/mods/59) | yakuzadeso | Heal and/or raise max health every X kills (same kill hook as 53). | UE4SS Lua | 2.5.2 | 2023-04-05 | yes (us) | SRK, Blade |
| 60 | [Tower of Sisyphus in Multiplayer](https://www.nexusmods.com/returnal/mods/60) | yakuzadeso | F11/F12 teleport to and from the Tower by fixed coordinates; F5 puts a co-op client at the host. | UE4SS Lua | 2.5.2 | 2023-04-06 | yes (us) | SRK |
| 61 | [Random Starting Weapons](https://www.nexusmods.com/returnal/mods/61) | yakuzadeso | Random starting weapon. | UE4SS Lua | 2.5.1 | 2023-04-08 | yes (us) | SRK |
| 62 | [Lighting Adjust Returnal LUT Reshade. v3.3 (removed)](https://www.nexusmods.com/returnal/mods/62) | Jonathan | Removed. | ReShade LUT | - | 2023-05-02 | page | - |
| 63 | [Harley Quinn Classic Mod](https://www.nexusmods.com/returnal/mods/63) | User619 | Character replacement. | pak, cosmetic | - | 2023-04-27 | - | - |
| 64 | [Quality of Life Changes (removed)](https://www.nexusmods.com/returnal/mods/64) | thunderlasso | Removed. QoL bundle; one file was an "Obolite Timer Standalone". | pak | - | 2023-05-05 | page | SRK |
| 65 | [No-Intro (Skip Startup - Splash Videos)](https://www.nexusmods.com/returnal/mods/65) | Gametism | Writes three MoviePlayer lines into the user Game.ini (no startup movies, skippable, no waiting) and marks it read-only. | batch script | - | 2026-02-11 | yes (us) | Main |
| 66 | [Obolite Improvements (removed)](https://www.nexusmods.com/returnal/mods/66) | thunderlasso | Removed; became 67. | pak | - | 2023-05-05 | page | - |
| 67 | [Improved Obolites](https://www.nexusmods.com/returnal/mods/67) | thunderlasso | Obolites collected from range once adrenaline level 1 was reached; longer expiry. | pak | - | 2024-08-09 | page | Priority RE |
| 68 | [Double Proficiency](https://www.nexusmods.com/returnal/mods/68) | thunderlasso | Double (or 5x) proficiency from items. | pak | - | 2023-10-10 | page | SRK |
| 69 | [Metroid Samus Power Suit Mod](https://www.nexusmods.com/returnal/mods/69) | User619 | Character replacement. | pak, cosmetic | - | 2023-05-07 | - | - |
| 70 | [Mega Man X Dive X Ultimate Armor Mod](https://www.nexusmods.com/returnal/mods/70) | User619 | Character replacement. | pak, cosmetic | - | 2023-05-11 | - | - |
| 71 | [Returnal Metroid Samus Power Suit Alt Mod](https://www.nexusmods.com/returnal/mods/71) | User619 | Character replacement. | pak, cosmetic | - | 2023-05-17 | - | - |
| 72 | [Returnal Metroid Samus Power Suit Alt 2 Mod](https://www.nexusmods.com/returnal/mods/72) | User619 | Character replacement. | pak, cosmetic | - | 2023-05-21 | - | - |
| 73 | [Returnal Metroid Samus Power Suit Alt 3 Mod](https://www.nexusmods.com/returnal/mods/73) | User619 | Character replacement. | pak, cosmetic | - | 2023-05-25 | - | - |
| 74 | [Metroid Samus Power Suit Alt 4 Mod](https://www.nexusmods.com/returnal/mods/74) | User619 | Character replacement. | pak, cosmetic | - | 2023-05-30 | - | - |
| 75 | [Mass Effect 3 EDI Mod](https://www.nexusmods.com/returnal/mods/75) | User619 | Character replacement. | pak, cosmetic | - | 2023-06-11 | - | - |
| 76 | [Overwatch 2 Tracer Mod](https://www.nexusmods.com/returnal/mods/76) | User619 | Character replacement. | pak, cosmetic | - | 2023-06-15 | - | - |
| 77 | [Returnal 100 percent Save file with all Scout Logs and Xenoglyph Ciphers](https://www.nexusmods.com/returnal/mods/77) | Sivesh92 | 100% save with all scout logs and ciphers. In the editor's saves. | save | - | 2023-10-21 | used | Main |
| 78 | [Mass Effect 3 Tali Mod](https://www.nexusmods.com/returnal/mods/78) | User619 | Character replacement. | pak, cosmetic | - | 2023-11-24 | - | - |
| 79 | [Anthro Dragon](https://www.nexusmods.com/returnal/mods/79) | DeathClawDC | Character replacement. | pak, cosmetic | - | 2023-12-25 | - | - |
| 80 | [Translucent Pre-Order Suit Visor](https://www.nexusmods.com/returnal/mods/80) | GhostyFace | Translucent visor on the pre-order suits. | pak, cosmetic | - | 2024-01-18 | - | - |
| 81 | [RTN - SPF (removed)](https://www.nexusmods.com/returnal/mods/81) | xowny | Removed; performance and stutter ini (a copy is on GamePressure). | ini | - | 2024-08-28 | page | - |
| 82 | [Slow motion (removed)](https://www.nexusmods.com/returnal/mods/82) | WindSpirit | Removed; slow motion from an engine setting. | ini | - | 2024-08-19 | page | - |
| 83 | [Vibrant Returnal](https://www.nexusmods.com/returnal/mods/83) | fromsoftserve | ReShade preset. | ReShade preset | - | 2025-02-20 | page | - |
| 84 | [Yorha 2B (multiplayer ready)](https://www.nexusmods.com/returnal/mods/84) | CodeBreakerUmbra | Character replacement with a co-op variant. | pak, cosmetic | - | 2025-04-29 | - | - |
| 85 | [No-HUD-No-Effects](https://www.nexusmods.com/returnal/mods/85) | Gametism | Hotkeys hide the HUD, fog, rain, loot beams, tracers and trails. | ReShade ShaderToggler config | - | 2026-04-02 | page | - |
| 86 | [Input Switch sound removed (Gyro aim beeping no more)](https://www.nexusmods.com/returnal/mods/86) | MechaChao | Silences the input-switch beep (one sound in UI_Global.bnk). | audio pak | - | 2025-05-23 | page | - |
| 87 | [Surveys and Find Release achievements saves collection](https://www.nexusmods.com/returnal/mods/87) | Nemik42 | Survey-achievement saves for biomes 1-3 and 5-6, and a "Find Release" save. | saves | - | 2025-09-29 | page | Main |
| 88 | [Chronosis Coop Rejoin](https://www.nexusmods.com/returnal/mods/88) | greywater | Unlocks the red Chronosis; End opens the lobby from anywhere. | DLL (version.dll proxy, binary) | - | 2026-01-01 | binary | Priority RE |
| 89 | [Returnal Suspend Manager](https://www.nexusmods.com/returnal/mods/89) | Avit Kori | Backs up and restores the suspend-cycle saves by file copy. | Windows tool (exe) | - | 2026-01-12 | page | Main |
| 90 | [Weapon Traits Level Up Fast](https://www.nexusmods.com/returnal/mods/90) | djoole | KillsToUnlockTraitLevel 15/15/45/100 cut to 7/7/22/50 (or 4x, or 1) in BP_PlayerWeaponWithTraits (RE-P009). | pak | - | 2026-10-09 | yes (priority RE, RE-P013) | SRK |
| 91 | [Start Biome 1 with 15 proficiency](https://www.nexusmods.com/returnal/mods/91) | djoole | DA_ProficiencySettings: biome 1 starts at proficiency 15 with no cap (RE-P014). | pak (2 KB) | - | 2026-04-04 | yes (priority RE, RE-P013) | SRK |
| 92 | [Hael](https://www.nexusmods.com/returnal/mods/92) | Lilotty | Character replacement. | pak, cosmetic | - | 2026-04-08 | - | - |
| 93 | [fps boost](https://www.nexusmods.com/returnal/mods/93) | Hamoudimods | Performance config. | ini | - | 2026-05-09 | page | - |
| 94 | [easy game](https://www.nexusmods.com/returnal/mods/94) | nwangzwnmejin | 435 values in 30 packages: trait kills, recoil, spread, reload window, fire rates, alt-fire, 291 trait numbers. | pak | - | 2026-05-26 | yes (priority RE, RE-P013) | SRK, Blade |
| 95 | [Artifact Curse Parasite Mod](https://www.nexusmods.com/returnal/mods/95) | nwangzwnmejin | Artifacts 2x, curse and parasite downsides 0.5x, consumables last 10x longer. | pak | - | 2026-05-26 | page | - |
| 96 | [Singleplayer enemy scaling for multiplayer](https://www.nexusmods.com/returnal/mods/96) | yakuzadeso | MultiplayerHealthScaling 1.4 and MultiplayerDamageScaling 1.25 (its page says 1.2) set to 1.0 (RE-P008). | pak | - | 2026-05-25 | page | SRK |
| 97 | [No Dash Cooldown](https://www.nexusmods.com/returnal/mods/97) | JobesJoestar | Dash CoolDown 0, ChargeCount 999, and the shooting block removed (includes 8). | pak (3 KB) | - | 2026-06-19 | yes (priority RE, RE-P013) | Blade |
| 98 | [No Sword Cooldown](https://www.nexusmods.com/returnal/mods/98) | JobesJoestar | No sword cooldown: 17 property values in eight packages. | pak | - | 2026-06-19 | yes (Priority RE, RE-161) | Blade |
| 99 | [Returnal Greek Language](https://www.nexusmods.com/returnal/mods/99) | X4Tz1S | Greek localisation. | pak | - | 2026-06-28 | - | - |
| 100 | [keep items (not published)](https://www.nexusmods.com/returnal/mods/100) | hiraeth606 | Unpublished stub ("keeps items after time traveling"); no files. | none | - | 2026-07-06 | - | - |
| 101 | [Returnal Native Gyro and Flickstick](https://www.nexusmods.com/returnal/mods/101) | neolud | Native gyro and flick stick, mixed mouse/pad input, and a settings menu inside the game. | DLL (open source C++) | - | 2026-09-28 | yes (us, GitHub) | SRK, Blade, Main |
| 102 | [Returnal on Streamline 2.14 - DLSS Multi-Frame Generation bridge](https://www.nexusmods.com/returnal/mods/102) | ZAEBALIBLYAT123 | Streamline 1.3.3 to 2.14 bridge for DLSS multi-frame generation. | DLL (open source C++) | - | 2026-10-17 | page | - |
| 103 | [(almost) Truly Dynamic HUD](https://www.nexusmods.com/returnal/mods/103) | ZAEBALIBLYAT123 | Hides the HUD through ShaderToggler, driven by game state read from memory. | external tool (open source Python) | - | 2026-10-19 | yes (us, GitHub, in part) | SRK |
| 104 | [Returnal Stuttering Fix](https://www.nexusmods.com/returnal/mods/104) | xNestya | Stutter fix for DX12 memory, shaders, streaming and autosave hitches. | DLL (version.dll, binary) | - | 2026-10-26 | binary | Main |
| 105 | [Returnal Rebalanced (removed)](https://www.nexusmods.com/returnal/mods/105) | GraphicFade | Removed; became 106. | pak | - | 2026-11-22 | page | - |
| 106 | [Returnal Rebalanced](https://www.nexusmods.com/returnal/mods/106) | GraphicFade | Rebalance: prices, drops, consumables, artifacts, parasites, malfunctions, co-op. | pak (11 MB) | - | 2026-11-23 | page | Priority RE |
| 107 | [INI Tweaks for Performance Boosts](https://www.nexusmods.com/returnal/mods/107) | JSwift | Performance Engine.ini; read earlier in the project. | ini | - | 2026-12-05 | yes (earlier) | - |
| 108 | [CutContent Theia Boss Fight](https://www.nexusmods.com/returnal/mods/108) | 0vortex | TheiaFight. | UE4SS Lua (ours) | 4.0.0 | 2026-12-23 | ours | - |
| 109 | [CutContent Test Maps House and Hospital](https://www.nexusmods.com/returnal/mods/109) | 0vortex | CutRooms. | UE4SS Lua (ours) | 4.0.0 | 2026-12-23 | ours | - |
| 110 | [SpeedrunKit - modded category configurations for speedrundotcom](https://www.nexusmods.com/returnal/mods/110) | 0vortex | SpeedrunKit. | UE4SS Lua (ours) | 4.0.0 | 2026-12-23 | ours | - |
| 111 | [a Str4ng3 MOD](https://www.nexusmods.com/returnal/mods/111) | Str4ng3us | Co-op rejoin anywhere with the loadout, Tower for two, loot and enemy settings, a mouse menu, an overlay, a rebuilt developer menu. | UE4SS Lua bundle with UE4SS's xinput1_3.dll and an installer | 2.5.2 (bundled) | 2026-12-24 | yes (main session; v5 diff by us) | SRK, Blade, Main |

## GitHub and other sources

| Source | Author | What it is | Type | Updated | Code read | Useful for |
|---|---|---|---|---|---|---|
| [Returnal-Mods-UE4SS](https://github.com/ChaddingtonDuck/Returnal-Mods-UE4SS) | ChaddingtonDuck | Four Lua mods (FPS cap, `showdebug`, delete or teleport to what you aim at), a UE4SS 2.5.2 setup, 3,162 generated Lua type stubs, a mod wish list | UE4SS Lua, 2.5.2; MIT | 2023-05-23 | yes (us) | SRK, Blade |
| [RE-UE4SS CustomGameConfigs/Returnal](https://github.com/UE4SS-RE/RE-UE4SS/tree/main/assets/CustomGameConfigs/Returnal) | UE4SS team | UE4SS's own settings and seven signature scripts for Returnal | config; MIT | 2026-10-17 | yes (us) | Main |
| [Returnal-Native-Gyro](https://github.com/lud-berthe/Returnal-Native-Gyro) | lud-berthe (neolud on Nexus, 101) | Native gyro, flick stick, mixed input; adds a category to the game's own Controls settings; finds functions through the modules' exported symbols | DLL, C++; MIT (own code) | 2026-09-28 | yes (us) | SRK, Blade, Main |
| [Gyro4All](https://github.com/gfgerard/Gyro4All), [GyroUE](https://github.com/gfgerard/GyroUE) | gfgerard | Generic gyro injectors; nothing Returnal-specific beyond the module names | DLL, C++; GPL-3.0 | | yes (us) | - |
| [returnal-internal](https://github.com/InsideExploit/returnal-internal) | InsideExploit | An internal cheat from launch week: god mode, damage and fire-rate hooks, actor labels drawn on the game's canvas with `K2_DrawText` | DLL, C++; MIT | 2023-02-19 | yes (us) | SRK |
| [RETURNAL_UEVR](https://github.com/letmein-vr/RETURNAL_UEVR) and six Returnal profiles in [uevr-profiles](https://github.com/uevr-profiles/repo) | letmein-vr and others | First-person VR through UEVR: gun on the hand, cinematics detected by view target, parasites hidden | UEVR profile, Lua; MIT | 2026-07-20 | yes (us) | SRK |
| [returnal-json-tool](https://github.com/CidQu/returnal-json-tool) | CidQu | Not a save tool: exports and re-imports subtitle lines for a translation | Python | 2023-03-04 | yes (us) | - |
| [ReturnalMod](https://github.com/Masi-B/ReturnalMod) | Masi-B | God mode and triple damage by patching the exported `UHealthComponent::ApplyDamage_Internal` | DLL (version.dll proxy), C++ | 2026-12-20 | yes (us) | Blade |
| [ReturnalPhotomodeTool](https://github.com/erikatschinkel/ReturnalPhotomodeTool) | erikatschinkel | Photo camera without collision or leash; aspect-ratio constraint dropped | DLL, C++; GPL-3.0 | 2023-10-02 | yes (us) | - |
| [returnal-dmj](https://github.com/dilirity/returnal-dmj) | dilirity | AutoHotkey macro for dash, melee, jump: keys 10 ms apart, jump held 500 ms | AutoHotkey | 2025-05-26 | yes (us) | SRK, Blade |
| [returnal-vp9-to-h264](https://github.com/rogercrocha/returnal-vp9-to-h264) | rogercrocha | Converts the game's VP9 videos to H.264 on Windows, with GPU encoders and checks | PowerShell; MIT | 2026-11-28 | yes (us) | Main |
| [returnal-dynamic-hud](https://github.com/HyperRamzey/returnal-dynamic-hud), [returnal-sl2-bridge](https://github.com/HyperRamzey/returnal-sl2-bridge) | HyperRamzey (ZAEBALIBLYAT123 on Nexus, 102 and 103) | HUD hiding from game state read from outside the process (health, ammo, menus, subtitles, enemy combat); a Streamline bridge that disables NVIDIA's signature check | Python; C++ | 2026-10-19 | yes (us; the HUD script in part) | SRK |
| [returnal-save-scummer](https://github.com/dannofx/returnal-save-scummer), [returnal_checkpoint_saver](https://github.com/polybius12/returnal_checkpoint_saver) | dannofx; polybius12 | Save backups by copying the save folder or its three files | AutoHotkey, MIT; Python | 2024-12-04; 2023-03-03 | yes (us) | - |
| [returnal-stream-reader](https://github.com/marcinjakubowski/returnal-stream-reader) | marcinjakubowski | OCR of the Tower's phase, room, score and multiplier from video | Python | 2022-05-19 | yes (us) | SRK |
| [returnal-gdc-2022-zh](https://github.com/9nekocat/returnal-gdc-2022-zh) | 9nekocat | Chinese handout of the GDC 2022 talk on Returnal's world generation: seeds, flags, decks, offline layout pools | notes | 2026-12-12 | yes (us) | Main |
| `boobzzz/Returnal`, `frtian/returnal`, `thebowserjr/Returnal` | | Two unrelated template projects, and a re-upload of the game's own text files | | | yes (us) | - |
| [Cheat Engine table](https://vgtimes.com/games/returnal/files/64649-cheat-engine-table-upd-13.09.2023.html) (VGTimes copy) | cfemen | Cheat manager and console, the game's own cheat commands | Cheat Engine table | 2023-09-13 | page only | SRK |
| [GamePressure file list](https://www.gamepressure.com/games/returnal/mods-trainers/z55be9) | various | Copies of Nexus mods (one, SPF 1.3, deleted from Nexus), a "+23" trainer, a Cheat Engine table by MBRKiNG (Feb 2023) | mirrors, trainers | 2023-2024 | page only | |
| [speedrun.com resources](https://www.speedrun.com/returnal/resources) | SawJawRaptor | "All Save Files (PC)"; no tools, splits or patches listed | saves | about 2023 | page only | SRK, Main |
| [TCRF: Returnal](https://tcrf.net/Returnal) | wiki | A stub: says the game has debugging material, nothing more | wiki | | page only | |
| u4pakreturnal 1.1 ([beneaththewaves.net](https://www.beneaththewaves.net/Software/)) | Beneath the Waves | rust-u4pak with Ooz added, so it unpacks Returnal's Oodle paks; a copy is in `~/Downloads/work/Returnal/` | Windows exe | 2023-02-27 | readme only | Priority RE |
| "Returnal AES key" topic (XeNTaX archive, mirrored on GitHub by XeNTaXBackup) | forum | The pak key thread from the PC launch | forum archive | 2023 | not read | |

**FearLess Revolution and CurseForge** answer automated access with a bot check. What their pages show through search results, and the user's own look at the main FearLess thread (24 Dec: not worth the effort):
- **FearLess Revolution:** three Cheat Engine table threads for Returnal: [t=23493](https://fearlessrevolution.com/viewtopic.php?t=23493) (v1.2: god mode, fly and ghost, infinite health and jumps, one-hit kills), [t=23513](https://fearlessrevolution.com/viewtopic.php?t=23513) (the UE4 console and cheat commands, later item summoning; cfemen's table, also on VGTimes) and [t=28925](https://fearlessrevolution.com/viewtopic.php?t=28925) (v1.0: health, invincibility, easy kills, max adrenaline, no reload). They duplicate the game's own cheat functions, which UE4SS already reaches.
- **CurseForge:** two Returnal projects; the one visible is a copy of Nexus 7, Can jump while dashing.

Paid tools (WeMod, XMODhub trainers, Otis_Inf's Universal Unreal Unlocker) were not looked at.

**Looks like malware or piracy lures, never opened:** GitHub repositories named as free downloads, trainers, "DLSS 5" or "NSFW patches" for Returnal, for example `qovjoctyxksw/returnal-offline-installer`, `srrnjhqlrkjk/returnal-trainer`, `Splitofgrow81/returnal-dlss-5`, `Heightalrivet/Returnal-Merger`, `axq0qlyx11/returnal-new`, `midasdixlofos105/Returnal-Pet-Summon-Cheat`, `knockoutfulula1905/Returnal-Quest-Skip-Trainer`, `emotionherodisengage/Returnal-PC-Crash-Fix-PC-Install` and four "NSFW patch" repositories (Mihoskvs, OMAR-G-O, robertalima12, titchprancing2590). Don't download from them.

## Leads sent

Sent on 24 Dec 2026 to the session that owns each; the full text is `community-mods-leads.md` in the sessions' shared notes folder. They are leads, not findings: nothing here goes into a mod or the editor before its owner checks it.

- **SpeedrunKit and MegaDebug:** the hidden developer menu driven through its button handlers, and the health-component and `SpawnActor` replacements for its empty buttons (Str4ng3us); the crash on `GetClipDisplayNumber`; trait kill counts (90); co-op enemy scaling (96, 58); practice starts (91, 54) and the Tower coordinates (60); `ExecuteConsoleCommand` and the unlimited-FPS fallback (ChaddingtonDuck); the in-memory data-asset edit (48); RE-163 for the debug keys; speedrun.com's save pack.
- **Atropian Blade:** RE-161's values; No Dash Cooldown (97) and the dash paks (7, 8); the dash data fields (49, 50); the camera line trace (ChaddingtonDuck); `HealthComponent:Drain` and `FindAllOf("EnemyBase")` (Str4ng3us); kill events (53, 59).
- **Follow-ups after the GitHub reading:** to the blade, the held-button, binding, aim-state and damage routes (Native Gyro, Masi-B, Str4ng3us) and the dash-melee-jump macro's timing; to SpeedrunKit, the in-game settings category (Native Gyro), the live save object, state signals (cinematics, menus, subtitles, enemy combat), native canvas text, the Tower OCR reader as a split template, and a caution about the save scummer's non-Steam loader.
- **Priority reversing:** three questions: where the multiplayer enemy scaling lives (for SpeedrunKit), which asset holds the trait kill counts (for SpeedrunKit), and the dash's data and what blocks actions during the dash (for the blade); and a diff of 97, 7, 8 and 90 once downloaded.
- **After the downloads:** to priority reversing, the six paks for a diff; to SpeedrunKit, the kill hook (`AdrenalineComponent:OnEnemyKilled`), the health calls, FOV, the eleven weapon classes, Str4ng3 v5's cheat calls and overlay details, and the risk that an armed cheat manager lets M change the mouse aim; to the blade, the kill hook and the health and damage calls.
- **After the pak diffs (RE-P013, RE-P014):** to the blade, what 7, 8 and 97 change and that 8 and 97 replace the same packages; to SpeedrunKit, the practice-start route without a pak and what 90, 91 and 94 change.
- **Main session:** in the community-mods session's report: the saves (38, 44, 77 already used; 87 and speedrun.com's pack as more test saves), the UE4SS config comparison, the VP9 converter as prior art, the suspend backup tools, Str4ng3's v5, and the lure repositories.

## How this was made

- **Nexus:** the public GraphQL API at `https://api.nexusmods.com/v2/graphql`, no key and no sign-in: `legacyModsByDomain` for ids 1 to 115 (ten per call, since a call returns at most 20) and `modFiles(modId, gameId: 5151)` for each mod. 111 ids exist: 91 published, 10 removed, 7 hidden, 2 in the wastebin, 1 never published. The types in the table come from each page's install steps and file sizes, not from opening the files.
- **GitHub:** repository search for "returnal" by name, description and readme, and code search for `Returnal-Win64-Shipping`, `TouristPlayerController` and `filename:main.lua Returnal`. Text files only, through the GitHub API.
- **Scratch:** the API dump, the extracted archives and the scripts are in `.claude/tmp/2026-12-24-community-mods/` of this checkout (git-ignored). The extracted Lua of 47, 48 and 60 came from the user's downloads in `~/Downloads/work/Returnal/`; the main session's copies of 54, 57, 98 and 111 are in `~/Downloads/work/Returnal/.claude/tmp/2026-12-24-community-mods/`.
- **Repeat:** run the two scripts there (`nexus_fetch.py`, then `catalogue.py`) and diff `nexus-mods.tsv`; a new id or a newer `updated` date is a mod to look at.
