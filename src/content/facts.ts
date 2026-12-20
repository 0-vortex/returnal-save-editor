// What the editor rests on, and how far each claim has been checked:
// "files"    = checked by this site against real save files or the game's files,
//              which says nothing yet about how the game behaves;
// "reported" = from a source, not checked here;
// "open"     = unknown until an experiment runs in game.
// Only an experiment marked "Worked in game" counts as confirmed.

export type Src = { t: string; u: string }
export type Confidence = 'files' | 'reported' | 'open'
export type Fact = { k: string; v: string; c: Confidence; s: Src[] }

export const CONFIDENCE: Record<Confidence, string> = {
  files: 'checked in files',
  reported: 'reported',
  open: 'untested in game',
}

export const SRC = {
  unpacker: { t: 'Returnal Unpacker (Ben Lincoln)', u: 'https://www.beneaththewaves.net/Software/Returnal_Unpacker.html' },
  codenames: { t: 'Returnal code names (Ben Lincoln)', u: 'https://www.beneaththewaves.net/Projects/Returnal.html' },
  mod77: { t: 'Returnal 100 percent save file (Nexus Mods)', u: 'https://www.nexusmods.com/returnal/mods/77' },
  mod38: { t: 'A fresh save with pre-order suits unlocked (Nexus Mods)', u: 'https://www.nexusmods.com/returnal/mods/38' },
} satisfies Record<string, Src>

export const FACTS: Fact[] = [
  {
    k: 'In game',
    v: 'Five saves written by this site have been loaded in game. T01 (FOV 25): the game loaded it without complaint and kept everything else. T01b (FOV 60): the view widened right away and held through two restarts, so the game takes FOV from the save even above the Graphics slider’s top of 15. Opening Settings › Graphics puts it back to 15 and the game saves that, which is also why T01 came back as 15. The suit field alone (PlayerSuitType = DLC_Prototype) was kept through a restart and a death, but Selene still wore the default suit. T10 (pre-order suits past the big dog): Selene wore the Prototype suit, and the locker offered the Tactical one too. T09 (bStartOnline = 0): the game kept it and plays disconnected, though the settings still show Start Online as on; going online again is not tested. The black hang when resuming a cycle under CrossOver was the game\'s VP9 videos, not this field (research/crossover).',
    c: 'reported',
    s: [],
  },
  {
    k: 'Save format',
    v: 'Unreal Engine 4.25 GVAS with the magic "SAVE" instead of "GVAS". Every file tried so far, yours and a finished save, parses and writes back byte for byte. The file has no checksum field; T01 shows whether the game agrees.',
    c: 'files',
    s: [],
  },
  {
    k: 'Missing fields',
    v: 'The game writes only fields that differ from their defaults, so a fresh save has no inventory block. New fields are created from the schema with the exact tag layout.',
    c: 'files',
    s: [],
  },
  {
    k: 'Schema',
    v: 'Field names and types come from the reflection data in Returnal-Returnal-Win64-Shipping.dll. The save class is TouristSaveGame; a suspended cycle is SusResSaveGame.',
    c: 'files',
    s: [],
  },
  {
    k: 'How the game writes progress',
    v: 'Seen in a save the game itself wrote (Nexus mod 77): unlocks are Blueprint class names in InventoryData.UnlockedItems, permanent suit items are abilities (GA_HookShot_C, GA_GravitySuit_C, GA_EyeOfTruth_C, GA_EnvResistanceSuit_C, GA_Melee_C), story progress is GameState.GameplayFlags and BiomesCompleted, and Ether sits in SocialPlayerState.Clarity. That save came from an older build, and whether the game honours these when this site writes them is untested.',
    c: 'files',
    s: [SRC.mod77],
  },
  {
    k: 'Shared saves carry identities',
    v: "A save from someone else holds their PSN link (PSNLinkData) and other players' account IDs in SocialPlayerState. This site hides them and never copies them.",
    c: 'files',
    s: [SRC.mod77],
  },
  {
    k: 'Code names',
    v: 'Ether = Clarity, Icarian Grapnel = HookShot, Delphic Visor = EyeOfTruth, Hadal Ballast = GravitySuit, Promethean Insulators = EnvResistanceSuit, Hermetic Transmitter = MistElevator, Sunface Fragment = SunOrnament, Atropian Blade = PlasmaBlade.',
    c: 'reported',
    s: [SRC.codenames],
  },
  {
    k: 'Game files',
    v: 'The pak index is not encrypted. Entries use zlib or Oodle Leviathan (header 0x8C0C). The item and flag catalogs in Content/RawData are Oodle, so this site cannot open them; u4pakreturnal and FModel can.',
    c: 'files',
    s: [SRC.unpacker],
  },
  {
    k: 'Pre-order suits on PC',
    v: "The PC build offers the pre-order suits to players who link a PSN account, and the save records the link in PSNLinkData (LinkState, LinkedAccountId, AccountId, DisplayName, bIsChild). Mod 38 unlocks the suits with LinkState = Linked, made-up IDs and PlayerSuitType = DLC_Prototype; its author reports it works offline and resets online. That file was edited by hand (one block's size is wrong and it is cut short), which the game tolerates. Confirmed in game (T10): with the link, placeholder ids and PlayerSuitType, past the big dog, Selene wore the Prototype suit (second in the locker) and the Tactical suit (third, DLC_Tactical) could be picked; the game kept the placeholder link. The suit field alone left Selene in the default suit before the big dog.",
    c: 'reported',
    s: [SRC.mod38],
  },
  {
    k: 'Ship access',
    v: 'The ship, with its suit locker, opens once the big dog kills you in the first cycle. The first-death save (mod 38) was killed by BP_ForestHulk_C right after the A1_AF_070_BruteIntro flag, then has A1_AF_095_FirstDeath, ShipStart, a ship_tutorial entry and ShipIntroCounter = 1. Dying before reaching the dog only adds FirstDeathMedia, and the ship stays shut. Adding mod 38’s progress to a fresh save opened the ship (T10).',
    c: 'files',
    s: [SRC.mod38],
  },
  {
    k: 'Pre-order suit on PS5',
    v: 'PS5 has no account link to mark, since every player is on PSN; the suit there is a PSN entitlement. Whether the PS5 build honours PlayerSuitType from a save without it is unknown.',
    c: 'open',
    s: [],
  },
  {
    k: 'Save folder',
    v: 'Windows: %LOCALAPPDATA%\\Returnal\\Steam\\Saved\\SaveGames. Steam on macOS through CrossOver: ~/Library/Application Support/Steam/steamapps/compatdata/1649240/pfx/drive_c/users/steamuser/AppData/Local/Returnal/Steam/Saved/SaveGames.',
    c: 'files',
    s: [SRC.mod77],
  },
  {
    k: 'Steam Cloud',
    v: 'The folder holds steam_autocloud.vdf, the marker of a Steam Cloud folder: Steam can replace a save copied in by hand with its cloud copy, or upload it.',
    c: 'files',
    s: [],
  },
]
