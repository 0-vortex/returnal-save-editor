# Returnal on macOS with CrossOver: fast boot, no black screen, working cutscenes and Suspend Cycle

**Tested on:** MacBook Pro M1 Max, macOS 15.8, CrossOver 26.3 with D3DMetal, Steam version of Returnal.

**What this fixes:**
- About 45 seconds of waiting after pressing Play before the game even starts.
- A black game screen (the game runs behind it; alt-tab flickers the world through).
- Cutscenes and videos that are black with only their sound playing.
- A black, silent hang when you continue a suspended cycle. After two such hangs the game throws the suspended cycle away.

**Before you start:** back up `Returnal/Content/Movies` and `Returnal/Binaries/Win64/Launcher.ini`. Steam's "Verify integrity of game files", or a game update, undoes these changes; just redo them.

**Where the files are:** in a regular CrossOver bottle, the game is in
`~/Library/Application Support/CrossOver/Bottles/<your bottle>/drive_c/Program Files (x86)/Steam/steamapps/common/Returnal/`.
All paths below are relative to that `Returnal` folder.

---

## 1. Uninstall Epic Online Services from the bottle

**Why:** Steam starts `Returnal/Binaries/Win64/Launcher.exe`, which is Epic's bootstrapper. Every launch, it starts Epic's background services and waits for them.
- Under Wine, Epic's self-updater fails immediately. It runs as a Windows service and expects an `EOS_SESSION_GUID` environment variable it doesn't get.
- The service then waits out a fixed 30 s timeout, so you lose about 34 s on every launch.
- Epic's overlay, which draws on top of the game, was also behind our black screen.

**How:** in CrossOver, select the bottle, choose **Run Command**, and run Epic's installer from the game folder with these arguments:

```
Returnal\Binaries\Win64\EpicOnlineServicesInstaller.exe /uninstall productId=1acab94a52894e9ba7c5e61552bcd3fa /quiet
```

This is the exact command from the game's own `Returnal/Binaries/Win64/eos_installscript.vdf`, the one Steam runs when you uninstall the game.

**Check:** `C:\Program Files (x86)\Epic Games\Epic Online Services` in the bottle is gone (about 1 GB).

Steam won't reinstall it. The install script only runs if the registry key `HKLM\Software\Valve\Steam\Apps\1649240\EOS` is missing, and the uninstall leaves that key in place.

## 2. Let the launcher start the game without Epic

Edit `Returnal/Binaries/Win64/Launcher.ini` and change `NoOperation=0` to `NoOperation=1`.

Without this, the launcher refuses to start the game once Epic's services are gone. With it, the launcher hands off to `Returnal.exe` instantly.

This step alone, without step 1, also removes the 34 s wait, but Epic's overlay still loads.

## 3. Convert the VP9 videos to H.264

**Why:** 88 of the 110 videos in `Returnal/Content/Movies` are VP9.
- CrossOver's bundled GStreamer only has Apple's hardware decoder, which handles H.264, HEVC and ProRes but not VP9. So VP9 videos play their sound over a black picture.
- Most cutscenes can be skipped. The short clip played when you continue a suspended cycle (`SleepClips_*`, `House_*`) can't, so the game waits on it forever.

**How:** you need ffmpeg (for example `brew install ffmpeg`). This took about 22 minutes for all 88 videos on an M1 Max, and the converted files come to about 2.6 GB. Originals are copied to `~/Returnal-Movies-VP9-backup` first.

```bash
cd "<path to>/steamapps/common/Returnal/Returnal/Content/Movies"
mkdir -p "$HOME/Returnal-Movies-VP9-backup"
for f in *.mp4 *.m4v; do
  [ "$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of csv=p=0 "$f")" = vp9 ] || continue
  cp -p "$f" "$HOME/Returnal-Movies-VP9-backup/" &&
  ffmpeg -nostdin -loglevel error -y -i "$f" -map 0 -c copy -c:v libx264 -profile:v high \
    -pix_fmt yuv420p -preset fast -crf 18 -movflags +faststart -f mp4 "$f.tmp" &&
  mv "$f.tmp" "$f" && echo "converted $f"
done
```

If you only want Suspend Cycle to work, converting `SleepClips_*` and `House*` is enough (24 files, a few minutes).

## Also done on our machine, not proven necessary

- **Startup logo videos deleted:** we removed `Returnal/Content/Movies/Logos_*.mp4` because they crashed the game at startup for us. They may play fine after step 3; we didn't test it.
- **"Start Online" turned off:** we set it to off in the game's saved settings (`bStartOnline` in `SaveProfile.sav`). We didn't test whether it matters once Epic Online Services is removed.

## Results on our machine

| | Before | After |
|---|---|---|
| Steam "Play" to game process started | 47 s | ~13 s |
| Game picture | black | shows |
| Cutscenes | sound only | picture and sound |
| Continue a suspended cycle | black, silent hang | works |

## Caveats

- Epic's overlay, and anything else that needs Epic's services, is gone. We didn't test co-op or other online features.
- To undo:
  - Restore your backups, or run "Verify integrity of game files".
  - To get Epic's services back, run the same installer with `/install productId=1acab94a52894e9ba7c5e61552bcd3fa /quiet`.

## Performance

Tested on the same MacBook Pro M1 Max on 21 Dec 2026, on the game's Low preset, which runs at about 15 fps here. Results are what the player saw; nothing was measured with a profiler.

| Test | Change | Result |
|---|---|---|
| P01 | `Engine.ini` `[SystemSettings]`: 14 lines from Nexus mod 107 (Performance 1.1), including `TGGI.Enable=0` (Housemarque's global illumination off) and `r.VolumetricFog=0`. Three of its lines were left out because they raise quality above Low: `r.Shadow.MaxResolution=1024` (Low: 256), `r.MaxAnisotropy=8` (Low: 0) and `r.Streaming.PoolSize=4096` (Low: 512). | 30 to 38 fps, but it stuttered continuously, mostly when new rooms loaded. |
| P02 | `t.MaxFPS=30` in `Engine.ini` | No cap. The game sets the limit from its own setting, which takes priority over `Engine.ini`. |
| P03 | `FrameRateLimit=30` in `GameUserSettings.ini` | The game set it back to 0 on launch; the limit it applies is stored in the save. |
| P04 | `FramesPerSecLimit = 30` in `SaveProfile.sav`, `bSyncFrameRateLimitOnBoot=True` in `GameUserSettings.ini` | The game rewrote the save's limit to 120, the display's refresh rate. Both were undone. |
| P05 | Console: `t.MaxFPS 30`, `r.VSync 0` | The cap applied but the game ran worse. The stutter comes with loading new rooms, not with frame pacing. |
| P06 | `r.Streaming.PoolSize=2048` in `Engine.ini` | Installed, not played yet. On PC, Low streams textures through 512 MB; the PS5 build grows its pool to at least 1400 MB, but that system only runs on PS5 (`Tourist.StreamingPoolHack`). |

Where the game keeps these settings: the frame limit and VSync are in `SaveProfile.sav` (`FramesPerSecLimit`, `bVSyncEnabled`) as well as `GameUserSettings.ini`; Returnal's quality levels are in `Config/Windows/WindowsScalability.ini` inside the pak (`[QualityPreset@0]` and the groups it sets).
