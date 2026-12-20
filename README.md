# returnal-save-editor

A Returnal save editor that runs in the browser. The aim is a full-unlock save with the pre-order suit on PS5. The PC build is the proving ground: each capability is a single-change experiment, confirmed in game before anything builds on it. Saves never leave the browser.

## Use

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. The deployed site works the same way.

1. **Your save:** upload the `.sav` files. They are read in the browser and never sent anywhere. The first upload becomes the baseline.
2. **Browse and edit:** the whole save as a tree. Values are editable in place, missing fields can be added from the game's schema, and removing a field restores the game default. Download the edited `SaveProfile.sav`.
3. **Experiments:** each one is the baseline plus one change, as a download. After playing, upload the save again and the card shows what the game changed. Record the result there.
4. **History:** every upload and download, kept in IndexedDB. Open, diff or download any version again.
5. **Reference save:** upload a finished save, such as [Nexus mod 77](https://www.nexusmods.com/returnal/mods/77), to list every name the game writes for unlocks, flags, traits and abilities, and diff it against yours. Click a value, or pick a whole field, to make a one-change experiment (R1, R2…) on your baseline. Identities, online records and statistics are never copied.
6. **Game data:** rebuild the schema from `Returnal-Returnal-Win64-Shipping.dll` after a game update, and search the paks and extract their stored and zlib entries.

The site never touches the game's save folder. Where downloaded files go is up to the person using it.

`npm run build` prerenders a static site into `dist/client`. Releases and GitHub Pages deploys run from `.github/workflows`, as in perfect-dmj.

## Status

Two edited saves have been loaded in game so far (see Experiments). The following is checked against real save files and the game's files:

- The save is UE 4.25 GVAS with magic `SAVE`. All three files of a slot (`SaveProfile.sav`, `.susres.sav`, `.susresvalid.sav`) read and write back byte for byte, directly and through JSON.
- The schema in `src/lib/save/schema.json` is the game's own reflection data: 3 save classes, 69 structs and 25 enums. Rebuilding it from the DLL gives the same result.
- The pak index is unencrypted. Entries use zlib or Oodle Leviathan (`0x8C0C`). The `Content/RawData` catalogs are Oodle, so they need [u4pakreturnal or FModel](https://www.beneaththewaves.net/Software/Returnal_Unpacker.html).

Still open:

- Whether a DLC suit set in the save survives without the entitlement (T02, T03).
- Whether the game honours each confirmed field on its own: Ether (T04) and the grapnel on a first run (T06).

Confirmed from a finished save (Nexus mod 77): unlocks are Blueprint class names in `InventoryData.UnlockedItems`, permanent suit items are abilities such as `GA_HookShot_C` in `InventoryData.GameplayAbilities`, story progress is `GameState.GameplayFlags` plus `BiomesCompleted`, and Ether is `SocialPlayerState.Clarity`. Shared saves also carry the uploader's PSN link and other players' account IDs, so only progress fields may be copied out of one.

## Experiments

| Id | Change | Files | Result |
|---|---|---|---|
| T01 | `FOVModifier` 15 → 25 | SaveProfile + suspend files | Game loaded it and kept the rest; FOV read 15 after opening Settings › Graphics |
| T01b | `FOVModifier` = 60, past the slider's top | SaveProfile + suspend files | Works: wider view, held through two restarts. Opening Settings › Graphics puts it back to 15 |
| T09 | `bStartOnline` = 0 (start offline) | SaveProfile + suspend files | Works: kept, and the game plays disconnected. The settings still show Start Online as on; going online again not tested |
| T02 | `PlayerSuitType` = `DLC_Prototype` | SaveProfile + suspend files | So far: field kept through a restart and a death, Selene in the default suit. Locker not checked yet: the ship opens once the big dog kills you |
| T03 | `PlayerSuitType` = `DLC_Tactical` | SaveProfile + suspend files | |
| T04 | `SocialPlayerState.Clarity` = 30 (Ether) | SaveProfile only | |
| T06 | `InventoryData.GameplayAbilities` += `GA_HookShot_C` (grapnel, first run) | SaveProfile only | |
| T07 | `PSNLinkData.LinkState` = `Linked` (PC pre-order suits) | SaveProfile only | |
| T08 | T07 plus placeholder account IDs | SaveProfile only | |

The earlier `Keys[Fragment]` (Ether) and `GA_HookShot` (grapnel) candidates were dropped: the finished save shows Ether in `Clarity` and the grapnel as `GA_HookShot_C`.

The site keeps results per browser. Copy them here once they're confirmed.

## Layout

- `src/lib/save/`: lossless save format (`gvas`, `bytes`, `json`), schema-aware editor, diff, name finder, schema
- `src/lib/game/`: DLL reflection reader (`reflect`) and pak reader (`pak`), both browser-side
- `src/lib/`: `workspace` (loaded files, edits, folder, snapshots, baseline), `folder` (File System Access), `idb`, `store` (`usePersisted`), `format`
- `src/content/`: `experiments`, `facts`
- `src/components/`, `src/routes/`: the page
