# SuspendInfo 0.1.0

A UE4SS Lua mod for Returnal PC with one console command, `suspend_info`. It prints what the game's suspend-and-resume system holds at that moment. It only reads: no hooks, no keys, no files, no save or flag writes.

**Status: not run yet** (written 23 Dec 2026 for the Steam build of 25 Apr 2023 and UE4SS 4.0.0). There is no Lua on the machine it was written on, so only its block structure was checked. Every read is guarded, so a name that does not resolve prints "unreadable" and the rest still prints. The reading it rests on is RE-078 in [`../../README.md`](../../README.md).

## What it answers

- **Why did this launch not resume?** A launch resumes only when the validity save has its flag set, fewer than two failed resumes and equal version numbers, and the suspend save names a biome config. The first two lines show these as the game holds them in memory, which need not be what a copied file says.
- **Why is Suspend Cycle not offered here?** The third line is the game's own check, with its reasons as short tags such as `Combat`, `NoSafeLocSet`, `Tower` or `Biome…`. RE-078 lists what each tag means.
- **Why did the developer menu draw Resume?** On the boot screen the last line shows whether the Resume button is hidden.

## What it prints

```
[SuspendInfo] validity save in memory: bSuspendAndResumeDataValid=…, ResumeFailureCount=…, SusResSaveVersion=…, CurrentSusResSaveVersion=…
[SuspendInfo] suspend save in memory: BiomeConfig=…, LayoutPath=…, LayoutSeed=…
[SuspendInfo] resume point can be made now: true|false; the game's reasons: …
[SuspendInfo] this cycle was resumed: true|false
[SuspendInfo] auto-save mode: … (bits: 1 room change, 2 background, 4 suspend)
[SuspendInfo] boot mode …, biome …, biome state …
[SuspendInfo] SuspendAndResume.AutoResume=…, SuspendAndResume.SaveParity=…
[SuspendInfo] boot screen: Button_QuickStart_Resume …, Overlay_DeveloperMenu …
```

The last line appears only while the boot screen exists. The output goes to the console and to `ue4ss/UE4SS.log`.

The game functions it calls, all getters:
- `TouristGameplayStatics.GetSusResValidSaveGame`, `GetSusResSaveGame` and `CanResumePointBeCreated` (the function the pause menu asks);
- `TouristGameState.IsResumedCycle`, `SuspendAndResume.Get` and `GetAutoSaveMode`;
- `TouristHelperLibrary.GetBiomeManager`, then `GetBootMode`, `GetCurrentBiome`, `GetCurrentBiomeState`;
- `KismetSystemLibrary.GetConsoleVariableBoolValue`, and `GetVisibility` on two widgets of the boot screen.

It does not call `SuspendAndResume.CanResumeWithInitialPayload`, which reads the suspend save's biome config without checking that there is one.

## Install

With the game closed:
1. UE4SS must already work (the set-up is in the `returnal-mods` repo's README, "Set up UE4SS for Returnal").
2. Copy this `SuspendInfo` folder into `Returnal/Binaries/Win64/ue4ss/Mods/`. The `enabled.txt` inside makes UE4SS start it.

## Use

1. Launch, and wait until `UE4SS.log` shows `[SuspendInfo] 0.1.0 loaded`.
2. Open the console with `~` and type `suspend_info`, wherever the question arises: on the boot screen, in a start that cannot be suspended, or right after a launch that should have resumed.

To see why a launch did not resume, the boot screen has to stay up: add ` -BootBiome=CrimsonCity` to the launch options for that one launch (RE-014: nothing loads), then type `suspend_info`. The validity save is already loaded then. Take the option out again afterwards.

## Remove

With the game closed, delete `ue4ss/Mods/SuspendInfo`.

## Changes

- **0.1.0** (23 Dec 2026): first version.
