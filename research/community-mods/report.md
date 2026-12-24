# Community mods: what matters for us

24 Dec 2026. I went through all 111 Returnal mods on Nexus and the 23 other sources I could find, read every one whose code is available, and compared them with what we have built: SpeedrunKit, MegaDebug, TheiaFight, CutRooms, BiomeSwitchMod, LayoutCheck and the save editor. Proof and details for every point are in [notes.md](notes.md); the full list is in [README.md](README.md).

## The short answer

The work of six authors matters: Str4ng3us, yakuzadeso, neolud (Native Gyro), JobesJoestar, djoole and ChaddingtonDuck, plus Thotep's save for the editor. The other ~90 mods are character skins, ReShade presets, graphics ini tweaks, shop and curse cheats, save files and Windows tools. They bring nothing we need.

The one that matters most is **a Str4ng3 MOD** (Nexus 111, by Str4ng3us). It is 14,000 lines of Lua that solves several of the problems MegaDebug and SpeedrunKit are working on, and it is well commented.

## Changes I recommend in our code

### 1. MegaDebug: open the menu the game's way

- **Now:** MegaDebug creates the inner widget `WBP_MegaDebug` and adds it to the viewport by hand, then handles closing itself: it collapses the menu, gives focus back, and has `md_unstuck` for when the player stays stuck. That is how 0.2.0 left you stuck, for a reason never found (RE-166); 0.2.2 works around it.
- **Str4ng3 does it differently:** it asks the game's screen manager to push the debug *screen*, `WBP_DebugUIBase`, which contains the menu (`GetScreenManager`, then `PushScreenByClass`). The game's own screen stack then sets the input mode, the cursor and the focus when the menu opens, and gives normal game input back when it closes. The menu also has its own close key (hold it). Our reverse engineering reached the same route by reading code (RE-167) but never tried it.
- **Change:** open with `PushScreenByClass`; close with the screen's own close, or pop the screens as an emergency exit. The game then does what our close logic and `md_unstuck` do by hand. Not tested by us; Str4ng3 ships it switched off only because the menu has a Reset Save button.

### 2. SpeedrunKit and MegaDebug: switch off the leftover developer keys

- **Now:** both mods need a cheat manager (MegaDebug for kill all, slow motion and spawning; SpeedrunKit for `srk_spawn`), so they run with UE4SS's CheatManagerEnablerMod. That arms the game's old developer keys: Space toggles the frame-time display (RE-163), and the digit keys, M and the scroll wheel do debug things. Str4ng3 reports that M alone then changes how the mouse aims, which a runner could hit by accident.
- **Change:** on each restart, set `CheatManager.bDebugKeysEnabled = false` (RE-163 shows this is the clean way). Neither mod does this today. A few lines, no downside.

### 3. MegaDebug: new commands, borrowed from Str4ng3 and yakuzadeso

MegaDebug already took god mode and demigod from Str4ng3 (with credit). These are the next ones worth adding, each a few lines:

- **Give items, money and ether:** Str4ng3's proven route makes the game drop the item, then collects it through the same server call as walking over it. Money uses `Inventory:AddMoney`, ether `ClientSetClarity`. Ether is written to the save (the author says), so it belongs with the commands that warn about that.
- **Unlock abilities:** sword, dash, phasing dash, hook, gravity suit, heat suit, pressure suit and Eye of Truth, each one call (`SetAbilityLevel`). Good for practice without a full save. These levels are not saved, so they are given again after each death or new biome.
- **Test switches:** invisible to enemies (`DebugToggleEnemiesCanSee`), enemies invulnerable, and one-hit kills (enemies drained to almost no health).
- **Tower teleport:** yakuzadeso's fixed Tower coordinates (Nexus 60), as `md_tower`.

### 4. SpeedrunKit: a kill counter

- **Idea:** yakuzadeso's mods (Nexus 53, 59) count kills with a hook on the game's own `AdrenalineComponent:OnEnemyKilled`. That is a cheap, reliable kill count for the extended overlay.
- SpeedrunKit already has the rest of what the community mods read (room index, game state, deaths), so this is the only overlay addition I'd make.

### 5. Atropian Blade: four ready answers

- **Melee and dash cooldowns, without paks:** the exact values the No Sword Cooldown and No Dash Cooldown mods change are known (RE-161, RE-P013). The dash's values are read at every dash (RE-P010), so the blade can set them from Lua at run time and put them back afterwards. Whether the sword's values work the same way is for the blade's own test.
- **What blocks actions during a dash:** jumping is blocked by a tag on the dash ability and shooting by one effect (RE-P011). Jumping during a dash ends the dash. This is the same kind of block the blade wants to lift after a swing.
- **Knowing that melee is held:** the Native Gyro mod (Nexus 101, open source) reads every key press and release and the live key bindings, remaps included. The Lua equivalents are `IsInputKeyDown` and the controller's input mappings (not tested).
- **Aiming a lunge:** ChaddingtonDuck's mods cast a ray from the camera to find what you aim at (`LineTraceSingle`), which works under UE4SS.
- **Kill events:** the same `OnEnemyKilled` hook, for chained cleaves.

### 6. Save editor: two things

- **Pre-order suits:** Thotep's save (Nexus 38) is the source of what the editor already does; nothing new.
- **More test saves:** Nexus 87 has saves for the survey achievements of each biome but the fourth, and speedrun.com lists an "All Save Files (PC)" pack. Both could become baselines.

## What we already do as well or better

- **Timers:** Str4ng3 had a day of crashes because UE4SS runs timer callbacks on another thread. All our mods already use the safe pattern: every delayed callback only hands its work to the game thread. Nothing to change. (I flagged this as a risk earlier; checking our code showed it is handled.)
- **Practice proficiency:** SpeedrunKit 0.4.4 already sets a cycle's starting proficiency through the game's own settings asset, the same data djoole's Nexus 91 changes.
- **Trait rules, layouts, lockdowns:** no community mod comes close to what SpeedrunKit does here.
- **Developer menu coverage:** our reverse engineering knows more about the menu's buttons than any community mod.

## New ideas, not urgent

- **A SpeedrunKit page inside the game's own Settings menu,** the way Native Gyro adds a page to Controls.
- **Co-op for SpeedrunKit someday:** Str4ng3 shows a second join sphere anywhere, the partner keeping their loadout, and the Tower for two.
- **Tower splits from video:** a 2022 tool reads the Tower's phase, room and score from the screen. It's a template if runners ever want automatic splits.
- **The dash-melee-jump macro** (an AutoHotkey script): a rules question for the Modded category, not something to build.

## Risks to know about

- **Str4ng3's mod ships its own copy of UE4SS's DLL.** It was never opened or run. Don't install the mod as a whole; borrow ideas only.
- **Str4ng3 writes the Tower's score to zero in co-op** and uses a player's score field to pass messages. That touches scoring, so we copy neither.
- **About twelve GitHub repos named "free download", "trainer" or "NSFW patch" for Returnal** look like malware lures. One save-backup script launches a loader for pirated copies.

## Not covered

FearLess Revolution (Cheat Engine tables) and CurseForge block automated access. The two closed DLL mods (Nexus 88, 104) weren't opened, by our rules.
