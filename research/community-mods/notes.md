# Community mods: notes on the code we read

One section per mod or repository whose code (or text files) we read. Every claim carries one label:

- **[author]**: the author reports it (tried in game by them, not by us);
- **[code]**: read in their code;
- **[RE]**: checked by priority reversing against the game's code or data (finding id given).

Nothing here was run. Archives were extracted into empty scratch folders, text files only; no DLL or executable was opened. Their code stays theirs: techniques are described in our words, with short identifiers only. Credit the author when one of our mods uses an idea.

Read on 24 Dec 2026. The catalogue is [README.md](README.md).

## ChaddingtonDuck, "Returnal-Mods-UE4SS" (GitHub)

<https://github.com/ChaddingtonDuck/Returnal-Mods-UE4SS> · MIT (changed from GPL-3.0 on 11 May 2023) · last commit 23 May 2023 · UE4SS 2.5.2 (xinput build).

- **Contents [code]:** four Lua mods (LockFPSMod, EnableDebugOverlay, PointAndDeleteMod, TeleportToAimMod), a "preconfigured" UE4SS 2.5.2 folder (UE4SS's own sample mods, `UE4SS-settings.ini`, the two Returnal signature scripts, and UE4SS's `xinput1_3.dll` at 7.6 MB, not opened), 3,162 Lua type stubs that UE4SS generated from the game (`Mods/shared/types/*.lua`, one per class, for example `BP_WeaponCollectible.lua`, `BP_PlayerController.lua`, `BPC_CollectibleMaterializer.lua`), and a wish list (`Mod Requests.md`: boss rush and practice modes, speedrun timer and LiveSplit, first person, dash steering).
- **How every mod runs a command [code]:** a hook on `/Script/Engine.PlayerController:ClientRestart`, then `KismetSystemLibrary:ExecuteConsoleCommand(pc.Player, "<command>", pc)` on the controller whose pawn is player-controlled. Commands used: `t.MaxFPS 69`, `showdebug 1`, `DestroyTarget`, `teleport`. The last two are engine cheat-manager commands, so they need UE4SS's CheatManagerEnablerMod.
- **Aim ray [code]:** PointAndDelete and TeleportToAim cast a line from `PlayerCameraManager:GetCameraLocation()` along the camera's forward vector for 50,000 units with `KismetSystemLibrary:LineTraceSingle` (trace channel 1), on F3 and F4. The hit actor comes from `HitResult.Actor` on UE4.
- **Why LockFPS exists [author]:** the game falls back to an unlimited frame rate after an old save is copied in, or after Alt+F4 and a relaunch; the mod caps it at every start.
- **PointAndDelete risks [author]:** deleting a boss crashes the game to the desktop; deleting the floor makes you fall until you die; deleting progression items softlocks the run; a cycle reset restores everything.
- **Note [code]:** the EnableDebugOverlay README says it runs `enabledebug`, but the script runs `showdebug 1`.
- **Useful to us:** the `ExecuteConsoleCommand` route for engine commands (SpeedrunKit, MegaDebug); the camera ray for target picking (Atropian Blade's lunge and facing); the FPS fallback as a fairness point for speedrun rules (SpeedrunKit). The type stubs are a 2023 snapshot of the reflected classes, a cross-check for our own dumps only.

## yakuzadeso, UE4SS Lua mods (Nexus 47, 48, 54, 57, 60)

All need UE4SS 2.5.1 or 2.5.2 (xinput build) with the Returnal signature files and the 4.25 engine override **[author]**. Their pages also ask for `bUseUObjectArrayCache = false`, `GuiConsoleEnabled = 0`, and CheatManagerEnablerMod, ConsoleCommandsMod and ConsoleEnablerMod off in `mods.txt` (48, 53, 58, 59, 60) **[author]**. No license is stated on any of them.

- **47 Teleport Key [code]:** F1 calls `Teleport()` on `FindFirstOf("CheatManager")`, the engine's teleport to the crosshair; so this one needs a cheat manager, unlike the rest. **[author]** It was used to reach the Tower in co-op; only the host should take the elevators, and a dead partner must be revived before a room change, or the Tower breaks until the cycle restarts.
- **48 Custom Tethering Settings [code]:** on `ClientRestart`, waits 10 s (`ExecuteWithDelay(10000, ...)`), then `StaticFindObject("/Game/Gameplay/Player/Data/DA_PlayerTetheringSettings.DA_PlayerTetheringSettings")` and rewrites four fields of its `DefaultSettings`: `TriggerDistanceHorizontal` 13000, `TriggerDistanceVertical` 10000, `WarningDistanceHorizontal` 10000, `WarningDistanceVertical` 7500 (the defaults written in the script). F2 halves them, F3 sets 9,999,999 (tethering off), F4 sets 1 (the partner is pulled to you at once). The three keys share one toggle. This is the same in-memory data-asset edit SpeedrunKit uses, applied to a different asset.
- **54 Custom Starting Weapons [code] (read by the main session):** sets `DefaultGun` on the live pawn, on `Default__BP_PlayerCharacter_C` and on `/Script/Returnal.Default__PlayerCharacter`, from a table of ten in-game names to `BP_Player_<Weapon>_WithTraits_C` classes. **[RE]** RE-165: the mapping matches the shipped names in all ten rows.
- **57 Disable Debug Info [code] (read by the main session):** on `ClientRestart`, calls `ToggleDebugInputKeys()` on the cheat manager. **[RE]** RE-163: Space is bound to `ToggleDevStats` (`stat fps`, `stat unit`) while `bDebugKeysEnabled` is true, which a cheat manager made by UE4SS's enabler has from its constructor; `ToggleDebugInputKeys()` flips it and writes an ini, so setting `PlayerController.CheatManager.bDebugKeysEnabled = false` is the cleaner way.
- **60 Tower of Sisyphus in Multiplayer [code]:** F11 and F12 move the pawn with `K2_SetActorLocationAndRotation` inside `ExecuteInGameThread` to fixed points: to the Tower (-27372.57, -5935.26, 107144.08), or Z -93000.08 when the camera is below 0; back to (-10093.07, -1359.11, 104774.75) or (-9961.06, -1279.11, -95226.25); yaw -132.38 in all four. It picks the case from the sign of the pawn's `RemoteCameraLocation.Z` (the host's for a client). F5 puts a co-op client at the host's root component. It finds the two players with `FindAllOf("PlayerCharacter")` and `IsHost()` / `IsClient()`, and asks `Default__TouristMultiplayerStatics` `IsMultiplayer(Player)` and `IsMultiplayerClient(Player)`. **[author]** You must be fairly near the Tower or it may not load; the game turns tethering off when the host enters the Tower's boss room.
- **Pages only (no download yet, so no code read):** 53 Extra Lives (revive at zero health; lives every X kills; E revives a co-op client, because a client that is not the host went down while being healed) **[author]**; 55 Custom Health (the health bar can draw in two parts) **[author]**; 56 Custom FOV **[author]**; 58 Custom Enemy Scaling for multiplayer (default health scaling 1.4; the values act as multipliers; 0 gave enemies endless health and no damage) **[author]**; 59 Heal on kills **[author]**; 61 Random Starting Weapons **[author]**; 49 Better Dash and 50 Infinite Dash (hidden on Nexus, files unavailable: dash `ChargeCount`, `ChargeDurationMax`, `Cooldown`, `CoolDownForMultipleCharges` 3 → 0.5 for the basic dash and 3.25 → 0.5 for the phasing dash, `DashSpeed` 3000, `PostDashInvulnerabilityTime` 0.2; a "basic" dash everywhere and a "phasing" dash in the Tower) **[author]**; 96 (a pak) sets `MultiplayerHealthScaling` 1.4 → 1.0 and `MultiplayerDamageScaling` 1.2 → 1.0 **[author]**.

## Str4ng3us, "a Str4ng3 MOD" / SecondCharacter (Nexus 111)

Read by the main session from the drag-and-drop file (its text files are dated 23 Dec 21:31); Nexus has had five uploads since 23 Dec 15:48 UTC, v5 at 24 Dec 08:37 UTC. 40 Lua files, 12,721 lines. Ships UE4SS 2.5.2's `xinput1_3.dll` and an installer: never extracted or run. A UE4SS license file sits in `Lizenzen/`; no license for the mod itself was seen.

- **Already relayed by the main session:** an overlay through UMG widgets (with a combo-box fallback where setting text failed), a mouse-driven menu, giving items, ability levels, suits, `BP_GameState_C:OnCurrentGameStateChanged` (2 Game, 3 GameOver, 4 Restarting), `UInventory` `GetMoney` / `AddMoney`, drop rates, co-op rejoin. **[RE]** RE-164: game state values, per-player loot numbers, ability levels, suit functions, the 256 collectible classes, the two server collect calls and the screen-manager way to open the developer menu agree with code and data.
- **The developer menu without showing it [code]** (`devmenu.lua`, lines 1-100): it creates `WBP_MegaDebug_C` with `WidgetBlueprintLibrary:Create`, sets its render opacity to 0 and its visibility to Collapsed, adds it to the viewport at z-order -100 (its comment says the menu fills its lists only inside a viewport), keeps that one hidden copy, and calls a button's handler directly by its generated name `BndEvt__<event>__DelegateSignature` on the menu or on one of its sub-widgets (for example `WBP_MegaDebugWeaponSpawner`, `WBP_MegaDebugMetaModifiers_Parasites`). The game's own Blueprint for that button runs, and the menu never takes input or focus.
- **What it uses instead of the empty buttons [code]:** god modes through the pawn's `HealthComponent` (`bGodMode`, `ChangeGodMode(on)`, applied again to enemies that appear later); one-shot kills through `HealthComponent:Drain(left - 0.01, TouristDamageType)`; spawning through the cheat manager's `SpawnActor`, which loads any class by path. Enemies come from `FindAllOf("EnemyBase")` minus the default objects.
- **[author]:** each developer-menu button was tried in the running game on 22 Dec 2026, and many do nothing because their C++ is empty; creating the hidden panel holds the game for about four seconds, once per start; first person was left out because the mod's clock stops in it and there is no way back; reading the gun's `GetClipDisplayNumber` damaged the Lua state and crashed the game twice; the menu's suit switch was left out because it does not check ownership.
- **Risk:** the bundled `xinput1_3.dll` is unverified; installing this mod replaces a UE4SS install with 2.5.2.

## JobesJoestar, No Sword Cooldown (Nexus 98)

A pak replacing `GA_Melee`, six sword attack assets and `BP_SubWeapon_PlasmaBlade_Simple`. **[RE]** RE-161: 17 property values in eight packages, no graph: blade `CoolDown` 0, `bInterruptByComboButton` true, `PreviousAttackBlendOutTime` 0, `ComboInputQueueTime` 0.05; `GA_Melee` loses the blocked tag `Player.Abilities.MeleeOff`; six attack assets get hit-stop and kill-stop durations of 0. The same author's No Dash Cooldown (97, 3 KB) is not downloaded yet.

## UE4SS's own Returnal config

<https://github.com/UE4SS-RE/RE-UE4SS/tree/main/assets/CustomGameConfigs/Returnal> · last change 17 Oct 2026 (83330635, "PointerHash"); UE4SS is MIT.

- **[code]:** `UE4SS-settings.ini` with `MajorVersion = 4`, `MinorVersion = 25`, `bUseUObjectArrayCache = true`, `DefaultExecuteInGameThreadMethod = EngineTick`, `FExecVTableOffsetInLocalPlayer = 0x28`, every hook on (`HookProcessInternal`, `HookProcessLocalScriptFunction`, `HookInitGameState`, `HookLoadMap`, `HookCallFunctionByNameWithArguments`, `HookBeginPlay`, `HookEndPlay`, `HookLocalPlayerExec`, `HookAActorTick`, `HookEngineTick`, `HookGameViewportClientTick`, `HookUObjectProcessEvent`, `HookProcessConsoleExec`, `HookUStructLink`), console and GUI console off.
- **Signatures [code]:** seven scripts in `UE4SS_Signatures/`: `FName_Constructor`, `FName_ToString`, `FText_Constructor`, `GMalloc`, `GNatives`, `GUObjectArray`, `StaticConstructObject`. The 2023 community setups had only the first two.
- **Compared with ours [code]:** our "UE4SS Returnal Setup" (the zip of 23 Dec, offered on Nexus 108 to 110) has the same `UE4SS-settings.ini` except `HookInitGameState`, `HookLoadMap` and `HookAActorTick`, which are 0 in ours, and one more signature script, `GameEngineTick`. Nothing to change unless a mod needs one of those three hooks.

## cfemen, Cheat Engine table (VGTimes mirror)

<https://vgtimes.com/games/returnal/files/64649-cheat-engine-table-upd-13.09.2023.html> · 13 Sep 2023 · 5 KB · page text only; the table was not downloaded. FearLess Revolution, its usual home, blocked automated access.

- **[author]:** its options "Enable", "Construct Cheat Manager" and "Create Console" give the engine console on `~` (or F1 with a helper script), and the commands listed are the game's own cheat functions: `FOV`, `Teleport`, `God`, `Slomo`, `ModifyAdrenalineLevel`, `ModifyAdrenalineStep`, `ModifyArcadeMultiplier`, `ModifyMoney`, `ModifyPlayerKeys`, `ModifyPlayerMaxHealth`, `ModifyPlayerHealth`, `ModifyProficiency`, `ModifySanity`, `ModifyStartMachineCounter`, `SpawnLoot <DropGroupEnum> <bFlyOut>`, `UnlockAllItems`, `MaxPlayerAbilities`, `KillTouristPlayer`.
- **[RE]:** all of these are in `research/reverse-engineering/classes/cheats.md`; the reverse-engineering README notes that `MaxPlayerAbilities` writes the profile.
- **Useful to us:** nothing new; it confirms that a constructed cheat manager plus console is the whole trick, which UE4SS already does.
