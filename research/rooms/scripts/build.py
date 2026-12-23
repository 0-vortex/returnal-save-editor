"""Builds research/rooms/rooms.xlsx from the outputs of meta.ts and extract.ts and the layout catalog.

    uv run --with openpyxl python build.py ROOMS_META.json EXTRACT_DIR CATALOG.tsv LEVELGEN_STRUCTS.json OUT.xlsx

ROOMS_META.json is meta.ts's output, EXTRACT_DIR holds extract.ts's TSVs (one set per generator),
CATALOG.tsv is `layouts.ts catalog` over the shipped layouts (rooms and route lengths per layout) and
LEVELGEN_STRUCTS.json the reflected <Biome>LevelGenInfo structs (story flag names). Reads files only.
The workbook holds values, no formulas: every number is a count made here from the layout files.
"""

import csv
import glob
import json
import os
import statistics
import sys
from collections import Counter, defaultdict

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

csv.field_size_limit(1 << 30)

GENERATORS = [
    'AlienForest', 'CrimsonDesert_TE', 'Citadel', 'Swamp', 'IceComplex', 'UnderwaterRuins',
    'TimelessTower_Phase1', 'TimelessTower_Phase2', 'TimelessTower_Phase3', 'Nightmare',
]
# Ben Lincoln's table of code names to biome names (README section 1.1).
BIOME = {
    'AlienForest': 'Overgrown Ruins', 'CrimsonDesert_TE': 'Crimson Wastes', 'Citadel': 'Derelict Citadel',
    'Swamp': 'Echoing Ruins', 'IceComplex': 'Fractured Wastes', 'UnderwaterRuins': 'Abyssal Scar',
    'TimelessTower_Phase1': 'Tower of Sisyphus, phase 1', 'TimelessTower_Phase2': 'Tower of Sisyphus, phase 2',
    'TimelessTower_Phase3': 'Tower of Sisyphus, phase 3', 'Nightmare': 'Nightmare',
}
THEME_BIOME = {
    'alienforest': 'Overgrown Ruins', 'crimson': 'Crimson Wastes', 'citadel': 'Derelict Citadel', 'swamp': 'Echoing Ruins',
    'icecomplex': 'Fractured Wastes', 'underwater': 'Abyssal Scar', 'timelesstower': 'Tower of Sisyphus',
    'eternaltower': 'Tower of Sisyphus', 'nightmare': 'Nightmare',
}
# Room types that are decor, wall pieces, blockers, backdrops or fakes: placed in layouts, but not rooms you
# walk through (the type names say so; most are also placed without a door link). Rabbit-hole rooms stay rooms.
NON_ROOM_TYPES = {
    'ExtDecor': 'decor (exterior showpiece)', 'Wall_L': 'wall piece', 'Wall_R': 'wall piece', 'Blocker': 'blocker',
    'BossBG': 'backdrop', 'Fake': 'fake room', 'SpecialLevelBlocker': 'level blocker',
}

# What a room's map holds: actor classes sorted into things you see, read from the class names (check in
# game). The first matching rule names the class; unmatched classes (decor, lights, tech) are left out.
CONTENT_RULES = [
    (r'^BP_AngenRoomDoor_C$', 'doors', 'door slot'),
    # the first two as seen in play in AF_Tiny_02 (R08): a wall spawner is a ground area of 5 beams, an angle scan one beam in the air
    (r'^BP_BeamHazardWallSpawner_C$', 'hazards', 'ground beam wall'),
    (r'^BP_BeamHazardAngleScan(NEW|NEW_Dark)?_C$', 'hazards', 'beam in the air'),
    (r'^BP_(BeamHazard.*|Wall_Laser_Pillar.*|TowerBeam(Wall|Large)|BeamRotatorRoom|CD_PylonBeam)_C$', 'hazards', 'laser or beam'),
    (r'^BP_SpikeGrid_C$', 'hazards', 'spike grid'),
    (r'^BP_ShockwavePulser_C$', 'hazards', 'shockwave pulser'),
    (r'^BP_HazardGrass_C$', 'hazards', 'hazard grass'),
    (r'^BP_ThornVines_C$', 'hazards', 'thorn vines'),
    (r'^BP_Bullet(Hazard_Tower|WaterfallHazard)_C$', 'hazards', 'bullet hazard'),
    (r'^BP_EmberStorm_C$', 'hazards', 'ember storm'),
    (r'^BP_IC_Blizzard_C$', 'hazards', 'blizzard'),
    (r'^BP_Thunder_Cluster_C$', 'hazards', 'thunder'),
    (r'^BP_DashDisabler_C$', 'hazards', 'dash disabler'),
    (r'^BP_ShieldRemover_C$', 'hazards', 'shield remover'),
    (r'^BP_(Forest|Citadel|Ice|Sand|Judge)Turret_C$', 'hazards', 'turret'),
    (r'^BP_UnderwaterVolume_C$', 'water', 'pool or underwater area'),
    (r'^BP_UnderwaterCurrent_C$', 'water', 'underwater current'),
    (r'^BP_(WaterPlane|Waterpool_TopSurface)_C$', 'water surface', 'water surface'),
    (r'^BP_ProtoHookShot_C$', 'getting around', 'grapple point'),
    (r'^BP_HookShotFloater_C$', 'getting around', 'floating grapple point'),
    (r'^BP_(MistElevator|TimelessTowerElevator)(Active|_NonCombat)?_C$', 'getting around', 'elevator'),
    (r'^BP_Teleport_C$', 'getting around', 'teleporter'),
    (r'^BP_RabbitHoleEntrance_C$', 'getting around', 'rabbit hole entrance'),
    (r'^BP_(EoTPlatform|EyeOfTruthCube_Proto)_C$', 'getting around', 'Eye of Truth platform'),
    (r'^BP_Col_XenoglyphSample_C$', 'items', 'xeno-glyph sample'),
    (r'^BP_Xenoglyph_C$', 'items', 'xeno-glyph'),
    (r'^BP_AudioLog_C$', 'items', 'scout log'),
    (r'^BP_SeleneCorpse_C$', 'items', 'Selene corpse'),
    (r'^BP_(SmallChest|KeyChest|ItemBox|UnlockItemBox)_C$', 'items', '{0}'),
    (r'^BP_(ShopBoxBase|Interactable_Shop)_C$', 'items', 'shop'),
    (r'^BP_StatUpgradeShrine_C$', 'items', 'stat upgrade shrine'),
    (r'^BP_GraverobberGrave.*_C$', 'items', 'graverobber grave'),
    (r'^BP_(Col(Cur|HP|Key|Pro|Art|Con|Per|Wpn)_.+)_C$', 'pickups', '{0}'),
    (r'^BP_SpawnerSphere_(.+)_C$', 'enemy spawns', '{0}'),
    (r'^BP_MonsterCloset_C$', 'enemy spawns', 'monster closet'),
    (r'^BP_Enemy(Spline)?ProximitySpawner_C$', 'enemy spawns', 'proximity'),
    (r'^BP_RoomSpawner_.*_C$', 'fight', 'room fight'),
    (r'^BP_SayTrigger_C$', 'story', 'voice line trigger'),
    (r'^BP_RoomModifier_Story_C$', 'story', 'story modifier'),
    (r'.*Destructible.*', 'destructibles', 'destructible'),
]
# The order kinds appear in a room's summary; door slots, water surfaces and destructibles are left out of it.
SUMMARY_KINDS = ['hazards', 'water', 'getting around', 'items', 'pickups', 'enemy spawns', 'fight', 'story']
# Sublevels whose name ends in a letter (or Phase and a number) are variants: a run loads one of each group.
VARIANT_LEVEL = r'_(Hazards|Variant|Variation|Enemies|Rewards|Phase)_?([A-Z]|\d+)$'

# Biome bits of a room selector's AllowedInBiomes mask: bit n is EBiome n (Returnal DLL enum). Mask 0 has no bit
# set and is read as no biome limit (it sits almost only on Tower entries, which use Tower-phase flags instead).
BIOME_BITS = {1: 'Overgrown Ruins', 2: 'Echoing Ruins', 3: 'Derelict Citadel', 4: 'Crimson Wastes', 5: 'Abyssal Scar', 6: 'CrimsonCity',
              7: 'Fractured Wastes', 8: 'CitadelPast', 9: 'ExcavationSite', 10: 'Nightmare', 11: 'AF_AprilDemo', 12: 'Debug_Minimal',
              13: 'Tower of Sisyphus', 14: 'Tower of Sisyphus (open)'}
SELECTOR_TYPES = {'SingleVariation': 'one of a set', 'MultiVariation': 'each allowed one', 'AlwaysLoadInAllowedBiomes': 'always'}


def biomes_of(mask):
    if mask == 0:
        return 'any biome'
    return ', '.join(name for bit, name in sorted(BIOME_BITS.items()) if mask & (1 << bit))


# Template sets, flag names and save decks: research/rooms/scripts/templates.json (shared with predict.ts).
TEMPLATE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'templates.json')


def describe(require, forbid):
    """When a template set applies, in words."""
    parts = []
    if require:
        parts.append(' and '.join(require) + ' set')
    if forbid:
        parts.append(' and '.join(forbid) + ' unset')
    return ', '.join(parts) or 'always'


def load_templates():
    """templates.json as (generators, TEMPLATES, DECKS, TT_PHASE). A TEMPLATES entry: set, template set name,
    templates, when it applies in words, and its test on the folder's flags (for the Tower, on the phase)."""
    data = json.load(open(TEMPLATE_FILE))['generators']
    templates, decks, phases = {}, {}, {}
    for g, d in data.items():
        phases.update(d.get('phases', {}))
        if not d['sets']:
            continue
        entries = []
        for s in d['sets']:
            if 'phaseAtLeast' in s:
                n = s['phaseAtLeast']
                test = (lambda n: lambda phase: phase >= n)(n)
                when = 'always' if n == 0 else f'phase 3 (Timeless Tower Phase {n} or more)'
            else:
                req, forb = s['require'], s['forbid']
                test = (lambda req, forb: lambda f: all(f[x] for x in req) and not any(f[x] for x in forb))(req, forb)
                when = describe(req, forb)
            entries.append((s['set'], s['name'], s['templates'], when, test))
        templates[g] = entries
        decks[g] = d['deck']
    return data, templates, decks, phases


GENERATOR_DATA, TEMPLATES, DECKS, TT_PHASE = load_templates()

README_ROWS = [
    ('What this is', 'Room data of Returnal on PC (Steam build of 25 Apr 2023), read from the game files on 21 Dec 2026. '
                     'A biome run uses a pre-built layout: {files:,} layout files hold {layouts:,} layouts, and a run loads one of them. '
                     'There are {rooms} room metadata files; {used} of those rooms appear in shipped layouts, the rest are test, debug or unused rooms.'),
    ('Rooms', 'One row per room metadata file. "Walk-through room" is no for decor, wall pieces, blockers, backdrops and fakes (see Non-rooms). '
              'The usage columns count over all shipped layouts. "Rooms from start" counts rooms from the '
              'start room along used doors and the inferred links (see Links). "Placed without a door link": placements with no door and no inferred link, such as blockers and backgrounds.'),
    ('Doors', 'The doors of the rooms that appear in layouts. D0, D1 ... are the doors of the room\'s metadata file, in order. '
              'X1, X2 ... are doors found only in the layouts (TT_Cavern_00, UR_Mainpath_Bottom_02, UR_Reward_Climb_00), numbered by height. '
              'Used, Closed, Open and Not listed count room placements; a closed door is one the layout walls off.'),
    ('Room variants', 'Each room selector\'s sublevels: whether it always loads, is one of a set, or loads with others; the biomes it may load in '
                      '(from the AllowedInBiomes mask, bit n = EBiome n; mask 0 read as any biome); the story flags it needs or must not have; Tower phase '
                      'flags; its weight; the chance that the room loads one of its set at all (DressingSelectionChance, read as a percent; 100% where the selector leaves it out); '
                      'and the chance of this one when every flag allows it. A shared room carries each biome\'s variants. '
                      'Which allowed sublevel of a set a run gets is a new pick each run (R08); whether the odds follow the weights is untested. The suspend file records '
                      'the pick for each room whose selector has run (SublevelSelectorData), a resume keeps it, and editing it there picks the room\'s variant (R10, R10-2).'),
    ('Room contents', 'What each room\'s map places, read from its levels (the main level and its sublevels): hazards, water, grapple points, '
                      'items, pickups, enemy spawn points, fights and story triggers. The kinds come from the class names, so check them in game. '
                      'Sublevels named _Hazards_A, _Variant_B, _Enemies_C ... are variants: the room\'s selector decides which may load (Room variants), and the pick is new each run (R08). '
                      'Placed pickups include story items that only some story states show. The Rooms sheet sums this up per room.'),
    ('Links', 'Which room connects to which, through which doors, summed over all layouts. "door": a used door of the layout file, '
              'from the room placed first. "inferred": pieces that no door connects, linked by room type (Crimson Wastes teleporters, '
              'the Derelict Citadel boss room, Fractured Wastes eagle nests); not checked in game.'),
    ('Story states', 'One row per layout folder. The folder name spells the biome\'s story flags, one digit per flag (1 = set). A run loads a layout '
                     'from the folder that matches the save\'s flags. "Different room sets": layouts that differ in which rooms they place.'),
    ('Rooms by state', 'The room combinations: which walk-through rooms each story state places, and in what share of its layouts.'),
    ('Rooms by variant', 'The same for each variant folder of a story state (one template per set, e.g. x22 = Tower + Stairs): what a run gets once '
                         'the save\'s decks pick the variant. "In every layout" rooms come with the variant, the rest vary between its layouts.'),
    ('Room links by state', 'Which walk-through rooms border which in each story state, without door numbers: in how many of the state\'s layouts '
                            'the two rooms are linked. "door": a used door; "inferred": pieces no door connects, linked by room type.'),
    ('Non-rooms', 'Rooms of the types ExtDecor (exterior showpieces), Wall_L / Wall_R (wall pieces), Blocker, BossBG (backdrop), Fake and '
                  'SpecialLevelBlocker are placed in layouts but are not rooms you walk through. They stay in Rooms, Doors and Links, marked in '
                  'Rooms, and are left out of the combination and room-link sheets. Rabbit-hole rooms count as rooms.'),
    ('Templates', 'The template sets of each generator. A variant folder name has one character per set: the template\'s digit, or x when the story '
                  'state does not use that set. The save keeps a shuffled deck per set, so a run\'s variant comes from the save. '
                  '"Rooms it always adds": rooms present in every layout with that template and not in every layout with another template of the set.'),
    ('Layout files', 'One row per layout file: folder, variant and the range of rooms. A file is named <id>-<count>.biolayout: the id is the seed of its '
                     'layout 0, layout k\'s seed is entry k-1 of the file\'s seed table, and the count is its number of layouts (RE-045, read in the files).'),
    ('Rules', 'What limits the layouts a run can get, each with a confidence and a source.'),
    ('Biome names', 'Code names to biome names after Ben Lincoln\'s table (reported, https://www.beneaththewaves.net/Projects/Returnal.html): '
                    'AlienForest = Overgrown Ruins, CrimsonDesert = Crimson Wastes, Citadel = Derelict Citadel, Swamp = Echoing Ruins, '
                    'IceComplex = Fractured Wastes, UnderwaterRuins = Abyssal Scar, TimelessTower = Tower of Sisyphus. '
                    'Nightmare ships one layout of one room, NM_Start.'),
    ('Story flags', 'Folder digits are the fields of the biome\'s <Biome>LevelGenInfo struct in reflected order (Returnal DLL). For Overgrown Ruins three '
                    'saves rebuild their own folder from their flags. The Tower of Sisyphus has two flags whose names are not matched: '
                    'candidates are TTPersistentStage1 or TTPersistentStage2, and TT_Trailer_Run.'),
    ('Numbers', 'Values, not formulas: counted by research/rooms/scripts (meta.ts, extract.ts, build.py) from the unpacked game files. '
                'Rooms to boss and the first-visit routes come from the layout catalog of research/cut-content/scripts/layouts.ts; '
                'the catalog and extract.ts agree on the room count of every layout.'),
    ('Confidence', 'files: read in the game files. confirmed in game: seen by you in game. reported: told by you or someone else. '
                   'untested: a guess from names or code, not checked. RE-001, RE-002 ...: findings of the reverse-engineering session '
                   '(research/reverse-engineering/README.md), cited with their own status. Its "read in code" is "files" here: a lead for a test, not seen in game.'),
]

RULES = [
    ('The folder is the story-flag combination: a run loads a layout from the folder whose digits match the save\'s flags.',
     'Which of a biome\'s folders a save can get (Story states).', 'files', 'README 6a++, "The folder is the story-flag set" (3 of 3 saves)'),
    ('When no folder matches the flags, the CVar HMQ.LevelGenFlagFallback resets the flags ("if there are no biome layouts for the current persistent flag combination").',
     'Flag combinations without a folder.', 'files, untested', 'README 6a++, "How a cycle picks one" (CVar help text)'),
    ('The variant folder (x01, 0x1 ...) is one template per template set: each character is the template\'s place in its set, x when the story state '
     'does not use that set (Templates sheet). Which sets a state uses depends on its flags, e.g. Overgrown Ruins swaps its variety set at BladeIntro.',
     'Which variant folders a story state has: 1 to 48 (Story states, Variants).', 'confirmed in game (R01-R04, R09)',
     'Generator Blueprints, GetTemplateSet and PickTemplateIndex; matches every shipped folder name, and each Overgrown Ruins template adds its rooms (Templates sheet). '
     'In game each run loaded the variant predict.ts named from the decks: x22 (R01), x01 (R03-2), x02 (R04), x21 (R08) in Overgrown Ruins; 00?, as 000 or 001, in Echoing Ruins (R09)'),
    ('The save keeps a deck per template set (BP_SaveGame AFLevelGenTemplates0-2, CDLevelGenTemplates0-3, IceLevelGenTemplates0-3, SwampLevelGenTemplates0-3, '
     'URLevelGenTemplates0-3, TTLevelGenTemplates0-2). A run takes the first template of each deck. Resuming a suspended cycle also removes the first template of every deck of its biome, without picking or refilling (R02). An empty deck is refilled with the whole set, shuffled; '
     'a template the current story state does not use is dropped and the next one taken. After a level is made the generator removes the used template from each deck.',
     'Which variant the next run gets: within a deck, each template comes once before any repeats.', 'confirmed in game (R01-R04, R09)',
     'R01, 21 Dec 2026: from FreshSave, predict.ts named x22; the game loaded x22 (layout 15 of file 3074164542) and removed Tower and Stairs from AFLevelGenTemplates1 and 2, other decks unchanged. R02: resuming that cycle kept its layout and removed Blob from AFLevelGenTemplates2; the empty AFLevelGenTemplates1 stayed empty. R03-1: after a resume emptied both decks, the next run refilled them with the whole set in a new order and used Hex and Blob (x14): decks [Tower, Flat] and [Stairs, TinyVista, Prologue, Mainpath]. R03-2: predicted exactly from those decks (the resume removes Tower and Stairs, the run takes Flat and TinyVista): the game loaded x01, file 2135310522. R04: editing one deck (AFLevelGenTemplates1 [Tower, Flat] -> [Flat, Tower]) changed the next run from x22 to x02, as predicted. R09: the same rule in Echoing Ruins (save 77): Tower and Large used, and the empty third deck refilled in a new random order each run (AFSmall, SwampSmall, AFSmall). Code: BP_SaveGame PickLevelGenTemplate / PopLevelGenTemplate / ShuffleLevelGenElements, generator PickTemplateIndex'),
    ('Inside the variant folder the file is a new pick each run (R09: from the same save, variant 001 gave file 2476677077, then 853686097). '
     'The code draws the file weighted by the layout count in its name, so every layout of the folder is equally likely (RE-002, read in code); the earlier '
     'reading of the DLL name ChooseEvenChanceFilename as even odds per file is refuted (RE-049). The two differ only where a folder\'s files differ in size: '
     'Crimson Wastes 111/000 (4 files of 100 layouts, 7 of 400) and 85 variant folders of late Overgrown Ruins states, e.g. all 35 of 110111111111 (2 files of 20, 4 of 40).',
     'Which file of the variant folder a run uses.', 'confirmed in game (R09); the weighting read in code (RE-002), untested',
     'R09, 22 Dec 2026; research/reverse-engineering/README.md RE-002, RE-049; folder contents (Layout files)'),
    ('Which layout of the file a run gets is not decided by the save: the identical save gave layout 18 (R04) and layout 43 (R06) of file '
     '100110000000/x02/2802697024. So within a variant the layout, and with it most of the rooms, is a new pick each run. The code draws a uniform random '
     'index into the file\'s seed table at each biome load, from the C runtime\'s rand(), which the game seeds once per launch from the performance counter; '
     'nothing in SaveProfile.sav feeds the draw (RE-001, RE-003, RE-006, read in code). '
     'The Rooms by variant sheet gives the share of the variant\'s layouts that place each room.',
     'Which of the variant file\'s layouts (50 here) a run gets.', 'confirmed in game (R04, R06); the draw read in code (RE-001, RE-003, RE-006), untested',
     'R04 and R06, 22 Dec 2026; research/reverse-engineering/README.md RE-001, RE-003, RE-006'),
    ('The save names one layout: LayoutPath (the file) and LayoutSeed (the layout in it). Changing them loads that layout.',
     'Which layout a suspended cycle resumes in.', 'confirmed in game', 'README 3, experiments CS and CF (21 Dec 2026)'),
    ('A forced seed picks a new cycle\'s layout. With HMQ.LevelGenCacheForcedSeed=<seed>, typed at the title in the UE4SS console or set as a '
     '[ConsoleVariables] line in the user Engine.ini, the game skips the template decks and loads the layout with that seed, from whichever file of the '
     'story state\'s folder holds it. The game keeps the Engine.ini line when it rewrites the file, so remove it afterwards: by the code a seed left set '
     'applies to every later biome load too (RE-005, read in code, untested).',
     'Which layout a new cycle gets, without a save edit (PC).', 'confirmed in game (layout-newgame C, F2, F3)',
     'research/layout-newgame/README.md C, F2, F3; research/reverse-engineering/README.md RE-004, RE-005, RE-034'),
    ('The launch option -BootBiome=<biome> starts a new cycle straight in that biome and writes story flags into the profile as it does: AlienForest none; '
     'Swamp SwampMode, ActComplete01, HouseKeyFound, HouseComplete01-03, then A2_SW_000_WakeUp; Citadel CD_Complete; CrimsonDesert the desert-entry flags '
     '(AF_Complete, FirstTimeSecondPlay ...); IceComplex SwampMode; UnderwaterRuins SwampMode, A1_UR_101_URVista. -TTBoot=1 and -TTBoot=2 start the Tower '
     'in phase 2 and 3. With a forced seed, one launch option and one Engine.ini line give a chosen biome on a chosen layout, with no save edit and no mod. '
     'By the code a launch with a boot option never resumes a suspended cycle (RE-078, read in code).',
     'Which biome and story state a new cycle starts in.', 'confirmed in game (layout-newgame F, G)',
     'research/layout-newgame/README.md F, G; research/reverse-engineering/README.md RE-012, RE-013, RE-014, RE-078'),
    ('Layouts beyond the shipped ones: the offline generator maps (OfflineLevelGen_Standalone*) still write new .biolayout files, and when a suspend file '
     'names a file the game does not ship, placed under Content/LevelGen, and one of that file\'s seeds, the game loads it. Whether normal runs also draw a loose file '
     'placed in a variant folder is open (RE-052, hypothesis).',
     'Layouts outside the 2,379 shipped files.', 'confirmed in game (cut-content E06ak-E06am; layout-newgame B)',
     'research/reverse-engineering/README.md RE-044, RE-050, RE-052; research/layout-newgame/README.md B'),
    ('Room counts per layout (MaximumToPlace, room attributes, room and door types) were applied when the layouts were generated offline.',
     'Nothing at run time: already in the layouts.', 'files', 'Room metadata files (Rooms sheet: Max to place, Room attributes)'),
    ('Each of the six biomes has a Challenge folder of 600 layouts without a boss room, probably for challenge mode.',
     'Challenge runs.', 'untested', 'README 6a++, "The 600 layouts per generator without a boss"'),
    ('Pieces that no door connects are linked by room type: teleporters in Crimson Wastes, the boss room in Derelict Citadel, eagle nests in Fractured Wastes.',
     'Links of kind "inferred".', 'untested', 'README 6a++, "Three biomes come in pieces that no door connects"'),
    ('Derelict Citadel first visit (CitadelFirstplay unset): the tower is activated at the end of the climb, and a teleporter at the top brings you to the start of the bridge.',
     'First-visit route rooms (Story states, Citadel folder 0).', 'reported', 'README 6a++, "First visits" (user, 21 Dec 2026)'),
    ('Abyssal Scar while EyeOfTruthIntro is unset: the Delphic Visor first, in UR_EyeOfTruthPlatform_00.',
     'First-visit route rooms (Story states, UnderwaterRuins folders 00 and 10).', 'reported', 'README 6a++, "First visits" (user, 21 Dec 2026)'),
    ('Tower of Sisyphus: creates random rooms on entry; its boss has special interactions in phases 1 to 3, tied to the story ending, Find Release and the player\'s seed.',
     'Tower runs: the layout counts here do not describe a run.', 'reported', 'README 6a++, "TimelessTower (Tower of Sisyphus)" (user, 21 Dec 2026)'),
    ('The generators test only story flags, all in GameplayFlags: the folder flags, plus debug or demo names (Overgrown Ruins: DebugAFLevelgen, DebugPart2, '
     'stateofplay_1, stateofplay_2; Crimson Wastes: CDDemo, Bunker, SeveredIntro, Hazcon) and IceShopDoorUnlocked in Fractured Wastes. '
     'None is a xeno-glyph, scout log or datacube flag.', 'Nothing beyond the story flags and the template decks picks the rooms of a layout.', 'files',
     'Generator Blueprints: every name passed to Array_Contains on GameplayFlags'),
    ('Fractured Wastes: the generator fills KeylessBigBonus spawn points with pickups only when IceShopDoorUnlocked is set. It is not a folder digit, so it does not choose the layout.',
     'Pickups at those spawn points.', 'files, untested', 'BP_AngenLevelGen_IceComplex'),
    ('Datacubes unlock loot: 18 items (artefacts and consumables) need the tag SpecificDCube in their LockedItems loot group.',
     'Which items can drop, not which rooms are placed.', 'files', 'RawData/Loot.json (pakchunk0)'),
    ('Scout logs: 11 room metadata files have an AudioLog spawn point (CD_Asc_Vast_01, CD_Asc_Vast_02, CD_Cave_Connector_01, CD_Cave_Secondary_02, CD_Cave_Small_01, '
     'CD_Connector_Gate_02, CD_Desert_Connector_03, CD_Desert_Vast_01, CD_GateLoop_High_03, IC_Asc_Vast_02 and a test room). No layout assigns an actor to them.',
     'What spawns in those rooms at run time, not which rooms are placed.', 'files', 'Room metadata locators; layout locators (63 assigned actor classes, none a log)'),
    ('Room variants: each room\'s selector (<Room>_Selector) lists its sublevels. A SingleVariation sublevel is one of a set, AlwaysLoadInAllowedBiomes '
     'always loads. Each has an AllowedInBiomes mask (bit n = EBiome n: 2 Overgrown Ruins, 4 Echoing Ruins, 8 Derelict Citadel, 16 Crimson Wastes, '
     '32 Abyssal Scar, 128 Fractured Wastes), required and forbidden gameplay and game-instance flags, and an OccurrenceWeight. Rooms that two biomes share '
     'carry each biome\'s variants, e.g. AF_Tiny_03\'s five hazard variants load only in Echoing Ruins. Some selectors give a chance that one of the set loads '
     'at all (DressingSelectionChance, percent): AF_Start_03\'s base extras load 10% of the time, which fits your save\'s base having none of them. '
     'Which allowed sublevel of a set loads is a new pick each run (R08); whether the odds follow OccurrenceWeight is untested. '
     'In 15 suspended cycles no entry loaded outside its biome (0 of 102) and no set entry with its story flags unmet (0 of 82). The one always-entry seen '
     'with an unmet flag, AF_Prologue_Mood_02_Dressing (needs FirstPlayInSwamp), loaded anyway, so always-entries may ignore story flags. '
     'The suspend file keeps each room\'s pick (SublevelSelectorData), and editing it there chooses the room\'s variant when the cycle resumes (R10, R10-2).',
     'Which hazards, enemies and rewards a room shows in a run (Room contents).',
     'files; consistent with 15 suspended cycles; new pick each run confirmed in game (R08); suspend-file pick confirmed in game (R10, R10-2); odds untested',
     'Room selector assets; R07: AF_Tiny_03 loaded no hazards in Overgrown Ruins twice; R08, 22 Dec 2026: from the same save AF_Tiny_02 loaded Hazards_B '
     '(you saw beams in the air), then Hazards_A (beam walls on the ground); variants.ts over the suspend files of R01-R09, baseline, save 77 and your save (22 Dec 2026); '
     'R10, 22 Dec 2026: R08-1\'s cycle with the pool room\'s record edited from Hazards_B to Hazards_A loaded Hazards_A (you saw the ground beam walls); '
     'R10-2: R09-1\'s Echoing Ruins base with its record set from CorpseWeapon to Silphium, 2% in a new roll, showed the 2 max-health pickups'),
    ('Xeno-glyphs are in neither the layout data nor the room metadata; their actor is BP_Xenoglyph (Gameplay/Environment/Story), most likely placed in the room maps.',
     'Not which rooms are placed.', 'files (absence); placement open', 'Pak index; LogEntries.json lists them as codex entries (group Murals)'),
]

FONT = 'Arial'
HEAD_FILL = PatternFill('solid', start_color='1F3A5F')
NOTE_FILL = PatternFill('solid', start_color='F2F2F2')


def read_tsv(pattern):
    for path in sorted(glob.glob(pattern)):
        with open(path, newline='') as f:
            yield from csv.DictReader(f, delimiter='\t')


def med(values):
    return statistics.median(values) if values else None


def spread(values):
    """min, median, max of a list (None when empty)."""
    return (min(values), med(values), max(values)) if values else (None, None, None)


def hist_values(hist):
    """'h:c h:c' -> list of h repeated c times, without -1 (unreachable)."""
    out = []
    for item in hist.split():
        h, c = item.rsplit(':', 1)
        if h != '-1':
            out.extend([int(h)] * int(c))
    return out


def cluster_extra_doors(points):
    """Doors found only in layouts, named by local position '@x,y,z' (cm). Merges points within 3 cm,
    then numbers them X1, X2 ... by height, x, y."""
    parsed = sorted({p for p in points}, key=lambda s: tuple(int(v) for v in s[1:].split(',')))
    clusters = []
    for p in parsed:
        v = [int(x) for x in p[1:].split(',')]
        for c in clusters:
            if max(abs(a - b) for a, b in zip(c['v'], v)) <= 3:
                c['ids'].append(p)
                break
        else:
            clusters.append({'v': v, 'ids': [p]})
    clusters.sort(key=lambda c: (c['v'][2], c['v'][0], c['v'][1]))
    names = {}
    for k, c in enumerate(clusters, 1):
        for p in c['ids']:
            names[p] = (f'X{k}', c['v'])
    return names


def main():
    meta_file, extract_dir, catalog_file, structs_file, out_file = sys.argv[1:6]
    contents_file = sys.argv[6] if len(sys.argv) > 6 else None
    selectors_file = sys.argv[7] if len(sys.argv) > 7 else None
    meta = json.load(open(meta_file))
    by_name = {}
    for r in meta:
        key = r['name'].lower()
        if key in by_name:
            raise SystemExit(f'two metadata files name room {r["name"]}')
        by_name[key] = r
    structs = json.load(open(structs_file))['structs']

    def non_room(name):
        """Why a room is not one you walk through, or None."""
        m = by_name.get(name.lower())
        return NON_ROOM_TYPES.get(m['type']) if m else None
    flag_names = {}
    for g, d in GENERATOR_DATA.items():
        if d['flags'] is None:
            continue
        reflected = [p['name'] for p in structs[d['flagStruct']]['props']]
        if reflected != d['flags']:
            raise SystemExit(f'{g}: templates.json flags {d["flags"]} differ from {d["flagStruct"]} {reflected}')
        flag_names[g] = d['flags']

    # ---- per room, per door and per link usage from extract.ts
    room_rows = defaultdict(lambda: {'gens': set(), 'layouts': 0, 'placements': 0, 'min': None, 'max': 0, 'folders': set(),
                                     'unlinked': 0, 'tags': Counter(), 'hops': []})
    for r in read_tsv(os.path.join(extract_dir, 'rooms-*.tsv')):
        u = room_rows[r['room'].lower()]
        u['name'] = r['room']
        u['gens'].add(r['generator'])
        u['layouts'] += int(r['layouts'])
        u['placements'] += int(r['placements'])
        u['min'] = int(r['min_per_layout']) if u['min'] is None else min(u['min'], int(r['min_per_layout']))
        u['max'] = max(u['max'], int(r['max_per_layout']))
        u['folders'].update(f'{r["generator"]}/{f}' for f in r['folders'].split())
        u['unlinked'] += int(r['unlinked'])
        for item in r['tags'].split():
            t, c = item.rsplit(':', 1)
            u['tags'][t] += int(c)
        u['hops'].extend(hist_values(r['hops']))

    door_rows = defaultdict(Counter)  # (room, door id) -> state counts
    extra_points = defaultdict(set)
    for r in read_tsv(os.path.join(extract_dir, 'doors-*.tsv')):
        door_rows[(r['room'].lower(), r['door'])][r['state']] += int(r['placements'])
        if r['door'].startswith('@'):
            extra_points[r['room'].lower()].add(r['door'])
    link_rows = defaultdict(lambda: {'layouts': 0, 'placements': 0, 'folders': set(), 'gens': set()})
    for r in read_tsv(os.path.join(extract_dir, 'links-*.tsv')):
        for side in ('from_door', 'to_door'):
            room = r['from_room' if side == 'from_door' else 'to_room'].lower()
            if r[side].startswith('@'):
                extra_points[room].add(r[side])
        key = (r['generator'], r['kind'], r['from_room'], r['from_door'], r['door_type'], r['to_room'], r['to_door'], r['to_door_type'])
        u = link_rows[key]
        u['layouts'] += int(r['layouts'])
        u['placements'] += int(r['placements'])
        u['folders'].update(r['folders'].split())
    extra = {room: cluster_extra_doors(points) for room, points in extra_points.items()}

    def door_label(room, door):
        if door == '':
            return ''
        if door.startswith('@'):
            return extra[room.lower()][door][0]
        return f'D{door}'

    # ---- per folder and per file from the catalog, checked against extract.ts's room counts
    extract_rooms = {}
    variant_layouts = Counter()  # (generator, flags, variant) -> layouts
    variant_rooms = defaultdict(Counter)  # (generator, flags, variant) -> room -> layouts with it
    for g in GENERATORS:
        for r in read_tsv(os.path.join(extract_dir, f'layouts-{g}.tsv')):
            extract_rooms[(g, r['file'], r['index'])] = int(r['rooms'])
            key = (g, '' if g == 'Nightmare' else r['flags'], r['variant'])
            variant_layouts[key] += 1
            variant_rooms[key].update(set(r['room_list'].split()))
    folder_stats = defaultdict(lambda: defaultdict(list))
    file_stats = defaultdict(lambda: defaultdict(list))
    mismatches = 0
    catalog_layouts = 0
    with open(catalog_file, newline='') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            catalog_layouts += 1
            g = r['generator']
            if extract_rooms.get((g, r['file'], r['index'])) != int(r['rooms']):
                mismatches += 1
            flags = r['flags']
            if g == 'Nightmare':
                flags = ''
            for target in (folder_stats[(g, flags)], file_stats[(g, flags, r['variant'], r['file'])]):
                target['rooms'].append(int(r['rooms']))
                for col in ('boss_hops', 'route_hops', 'boss_m', 'route_m', 'keys_tour'):
                    if r[col] != '':
                        target[col].append(int(float(r[col])))
    if mismatches or catalog_layouts != len(extract_rooms):
        raise SystemExit(f'catalog and extract disagree: {mismatches} room counts, {catalog_layouts} vs {len(extract_rooms)} layouts')

    combos = {}
    for r in read_tsv(os.path.join(extract_dir, 'combos-*.tsv')):
        combos[(r['generator'], '' if r['generator'] == 'Nightmare' else r['flags'])] = (int(r['layouts']), int(r['distinct_room_sets']))
    folder_rooms = defaultdict(list)
    for r in read_tsv(os.path.join(extract_dir, 'folders-*.tsv')):
        folder_rooms[(r['generator'], '' if r['generator'] == 'Nightmare' else r['flags'])].append(r)
    biome_layouts = Counter()
    for (g, _), (n, _) in combos.items():
        biome_layouts[g] += n

    def flags_set(g, flags):
        if g == 'Nightmare' or not flags or flags == 'Challenge':
            return ''
        names = flag_names.get(g)
        if not names:
            return ', '.join(f'flag {k + 1}' for k, d in enumerate(flags) if d == '1') or '(none)'
        if len(names) != len(flags):
            raise SystemExit(f'{g}/{flags}: {len(flags)} digits, {len(names)} flags')
        return ', '.join(n for n, d in zip(names, flags) if d == '1') or '(none)'

    def active_sets(g, flags):
        """Per set index, the template set entry a story state uses (None when it uses none of that set)."""
        if flags == 'Challenge' or g in ('Citadel', 'Nightmare'):
            return []
        base = 'TimelessTower' if g in TT_PHASE else g
        entries = TEMPLATES[base]
        if base == 'TimelessTower':
            arg = TT_PHASE[g]
        else:
            arg = dict(zip(flag_names[g], (d == '1' for d in flags)))
        out = [None] * (max(e[0] for e in entries) + 1)
        for e in entries:
            if e[4](arg):
                if out[e[0]] is not None:
                    raise SystemExit(f'{g}/{flags}: two template sets for set {e[0]}')
                out[e[0]] = e
        return out

    # Every shipped variant folder must spell one template per used set, x for the others.
    template_rooms = defaultdict(lambda: {'folders': 0, 'rooms': Counter()})  # (g base, set, set name, template) -> rooms it always adds
    template_states = Counter()
    variants_per_folder = defaultdict(set)
    for (g, flags, variant) in variant_layouts:
        variants_per_folder[(g, flags)].add(variant)
    bad = []
    for (g, flags), variants in variants_per_folder.items():
        sets = active_sets(g, flags)
        for v in variants:
            if not sets:
                if v != '':
                    bad.append((g, flags, v))
                continue
            if len(v) != len(sets) or any((c == 'x') != (s is None) or (c != 'x' and int(c) >= len(s[2])) for c, s in zip(v, sets)):
                bad.append((g, flags, v))
        base = 'TimelessTower' if g in TT_PHASE else g
        for p, s in enumerate(sets):
            if s is None:
                continue
            by_digit = defaultdict(lambda: [0, Counter()])
            for v in variants:
                d = by_digit[v[p]]
                d[0] += variant_layouts[(g, flags, v)]
                d[1].update(variant_rooms[(g, flags, v)])
            for digit, (n, rooms) in by_digit.items():
                always = {room for room, c in rooms.items() if c == n}
                others = [o for dd, o in by_digit.items() if dd != digit]
                distinct = {room for room in always if all(o[1][room] < o[0] for o in others)}
                key = (base, p, s[1], s[2][int(digit)])
                template_rooms[key]['folders'] += 1
                template_rooms[key]['rooms'].update(distinct)
                template_states[key] += 1
    if bad:
        raise SystemExit(f'{len(bad)} variant folders do not match the template sets, e.g. {bad[:5]}')

    # ---- room selectors (selectors.ts): which sublevels may load, where and when
    selector_rows = []
    level_rule = {}  # sublevel (lowercase) -> (mask, required, forbidden)
    if selectors_file:
        for r in read_tsv(selectors_file):
            # the selector's own name names its room; DefaultLevelName is sometimes a copied default from another room
            named = r['selector'].removeprefix('BP_').removesuffix('_Selector')
            room = named if named.lower() in by_name else (r['room_level'] or named)
            mask = int(r['allowed_in_biomes'] or 0)
            selector_rows.append({**r, 'room': room, 'mask': mask, 'weight_f': float(r['weight'] or 0)})
            level_rule[r['sublevel'].lower()] = (mask, r['required_flags'], r['forbidden_flags'])

    # ---- what each room's map holds (contents.ts), by level
    import re as _re
    rules = [(_re.compile(rx), k, label) for rx, k, label in CONTENT_RULES]
    variant_re = _re.compile(VARIANT_LEVEL, _re.I)
    content_rows = []  # room, level, variant, kind, what, class, count
    level_summary = defaultdict(Counter)  # level (lowercase) -> (kind, what) -> count
    variant_level = {}  # (room, variant) -> level name
    summary = defaultdict(lambda: defaultdict(Counter))  # room -> variant ('' = always) -> what -> count
    if contents_file:
        for r in read_tsv(contents_file):
            cls = r['class']
            kind = what = None
            for rx, k, label in rules:
                m = rx.match(cls)
                if m:
                    kind = k
                    what = label.format(*(g for g in m.groups() if g)) if '{0}' in label else label
                    break
            if not what:
                continue
            level = r['level']
            vm = variant_re.search(level[len(r['room']):]) if level.lower().startswith(r['room'].lower()) else None
            variant = f'{vm.group(1)} {vm.group(2)}' if vm else ''
            content_rows.append([r['room'], level, variant, kind, what, cls, int(r['count'])])
            summary[r['room'].lower()][variant][(kind, what)] += int(r['count'])
            level_summary[level.lower()][(kind, what)] += int(r['count'])
            if variant:
                variant_level[(r['room'].lower(), variant)] = level

    def holds(room):
        """A short summary of what a room's map holds, by kind, then its variant groups."""
        s = summary.get(room.lower())
        if not s:
            return ''
        def part(c):
            out = []
            for kind in SUMMARY_KINDS:
                items = sorted(((w, n) for (k, w), n in c.items() if k == kind), key=lambda wn: (-wn[1], wn[0]))
                if items:
                    text = ', '.join(f'{w} x{n}' if n > 1 else w for w, n in items)
                    out.append(text if kind in ('hazards', 'water', 'getting around', 'items', 'fight', 'story') else f'{kind}: {text}')
            return '; '.join(out)
        out = []
        base = part(s.get('', Counter()))
        if base:
            out.append(base)
        groups = defaultdict(list)
        for v in sorted(k for k in s if k):
            g, opt = v.split(' ', 1)
            rule = level_rule.get(variant_level.get((room.lower(), v), '').lower())
            where = ''
            if rule:
                mask, req, forb = rule
                bits = [biomes_of(mask)] if mask else []
                if req:
                    bits.append(f'needs {req}')
                if forb:
                    bits.append(f'not with {forb}')
                where = f' ({"; ".join(bits)})' if bits else ''
            groups[g].append((f'{opt}{where}', part(s[v]) or 'nothing listed'))
        for g, opts in groups.items():
            out.append(f'{g.lower()} variants: ' + ' / '.join(f'{o}: {t}' for o, t in opts))
        return ' | '.join(out)

    # ---- workbook
    wb = Workbook()
    sheets = {}

    def sheet(title, header, widths):
        ws = wb.create_sheet(title)
        ws.append(header)
        for k, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(k)].width = w
        for c in ws[1]:
            c.font = Font(name=FONT, bold=True, color='FFFFFF')
            c.fill = HEAD_FILL
            c.alignment = Alignment(vertical='top', wrap_text=True)
        ws.freeze_panes = 'A2'
        sheets[title] = ws
        return ws

    def finish(ws, formats=None):
        for row in ws.iter_rows(min_row=2):
            for c in row:
                c.font = Font(name=FONT)
        for col, fmt in (formats or {}).items():
            for c in ws[col][1:]:
                c.number_format = fmt
        ws.auto_filter.ref = ws.dimensions

    # Rooms
    ws = sheet('Rooms', ['Biome', 'Room', 'Room type', 'Theme', 'Map', 'In shipped layouts', 'Walk-through room', 'If not, what it is',
                         'What its map holds (from class names)',
                         'Layouts with it', 'Story states with it',
                         'Times placed', 'Copies per layout', 'Tagged main path', 'Rooms from start: min', 'median', 'max',
                         'Placed without a door link', 'Doors (metadata)', 'Door types (metadata)', 'Doors only in layouts',
                         'Max to place', 'Room attributes', 'Spawn points (metadata)', 'Metadata file'],
               [24, 34, 18, 14, 52, 10, 10, 22, 90, 11, 11, 11, 10, 10, 10, 9, 9, 11, 9, 34, 10, 9, 36, 10, 36])
    used_rooms = set(room_rows)
    rows = []
    for r in meta:
        key = r['name'].lower()
        u = room_rows.get(key)
        gens = sorted(u['gens'], key=GENERATORS.index) if u else []
        biomes = []
        for g in gens:
            b = BIOME[g].split(',')[0]
            if b not in biomes:
                biomes.append(b)
        biome = ', '.join(biomes) if biomes else THEME_BIOME.get(r['theme'].lower(), 'Test or debug')
        dtypes = Counter(d['type'] for d in r['doors'])
        hmin, hmed, hmax = spread(u['hops']) if u else (None, None, None)
        rows.append([
            biome, r['name'], r['type'], r['theme'], r['map'], 'yes' if u else 'no',
            'no' if NON_ROOM_TYPES.get(r['type']) else 'yes', NON_ROOM_TYPES.get(r['type'], ''), holds(r['name']),
            u['layouts'] if u else 0, len(u['folders']) if u else 0, u['placements'] if u else 0,
            (str(u['min']) if u['min'] == u['max'] else f'{u["min"]}-{u["max"]}') if u else '',
            (u['tags']['mainpath'] / u['placements']) if u else None,
            hmin, hmed, hmax, u['unlinked'] if u else None, len(r['doors']),
            ', '.join(f'{t} x{c}' for t, c in dtypes.most_common()), len({v[0] for v in extra.get(key, {}).values()}) or None,
            r['maxToPlace'], ', '.join(sorted(r['attributes'])), sum(r['locators'].values()), r['meta'],
        ])
    order = {b: k for k, b in enumerate(['Overgrown Ruins', 'Crimson Wastes', 'Derelict Citadel', 'Echoing Ruins', 'Fractured Wastes', 'Abyssal Scar', 'Tower of Sisyphus', 'Nightmare'])}
    rows.sort(key=lambda x: (x[5] == 'no', order.get(x[0].split(', ')[0], 99), x[0], x[1].lower()))
    for row in rows:
        ws.append(row)
    finish(ws, {'N': '0%', 'J': '#,##0', 'L': '#,##0', 'R': '#,##0'})

    # Doors
    ws = sheet('Doors', ['Room', 'Door', 'In metadata', 'Door object', 'Door type', 'Door attributes', 'Local x (m)', 'Local y (m)', 'Local z (m)',
                         'Facing (deg)', 'Used', 'Closed', 'Open', 'Not listed'],
               [34, 7, 10, 22, 16, 40, 10, 10, 10, 10, 12, 12, 9, 10])
    for r in sorted(meta, key=lambda m: m['name'].lower()):
        key = r['name'].lower()
        if key not in used_rooms:
            continue
        for d in r['doors']:
            s = door_rows.get((key, str(d['index'])), Counter())
            ws.append([r['name'], f'D{d["index"]}', 'yes', d['object'], d['type'],
                       ', '.join(f'{k}={v}' if v else k for k, v in d['attributes'].items()),
                       round(d['x'] / 100, 2), round(d['y'] / 100, 2), round(d['z'] / 100, 2), d['yaw'],
                       s['used'], s['closed'], s['open'], s['unlisted']])
        seen = {}
        for p, (label, v) in sorted(extra.get(key, {}).items(), key=lambda kv: int(kv[1][0][1:])):
            seen.setdefault(label, (v, Counter()))
            seen[label][1].update(door_rows.get((key, p), Counter()))
        for label, (v, s) in seen.items():
            ws.append([r['name'], label, 'no', '', '', '', round(v[0] / 100, 2), round(v[1] / 100, 2), round(v[2] / 100, 2), None,
                       s['used'], s['closed'], s['open'], s['unlisted']])
    finish(ws, {c: '#,##0' for c in 'KLMN'})

    # Room contents
    if content_rows:
        ws = sheet('Room contents', ['Room', 'Level', 'Variant', 'Kind', 'What it is (from the class name)', 'Class', 'Count'], [34, 40, 12, 16, 34, 44, 8])
        for row in sorted(content_rows, key=lambda x: (x[0].lower(), x[2] != '', x[2], x[1].lower(), x[3], x[4], x[5])):
            ws.append(row)
        finish(ws)

    # Room variants
    if selector_rows:
        ws = sheet('Room variants', ['Room', 'Sublevel', 'Loads', 'Allowed in', 'Needs story flags', 'Not with story flags',
                                     'Tower phase flags', 'Weight', 'Chance the set loads at all', 'Chance of this one, per biome', 'What it holds (Room contents)'],
                   [30, 40, 14, 30, 34, 30, 30, 8, 14, 34, 70])
        def bits_of(mask):
            return [b for b in BIOME_BITS if mask & (1 << b)] if mask else [0]
        def holds_level(level):
            c = level_summary.get(level.lower())
            if not c:
                return ''
            out = []
            for kind in SUMMARY_KINDS:
                items = sorted(((w, n) for (k, w), n in c.items() if k == kind), key=lambda wn: (-wn[1], wn[0]))
                if items:
                    out.append(', '.join(f'{w} x{n}' if n > 1 else w for w, n in items))
            return '; '.join(out)
        for r in sorted(selector_rows, key=lambda x: (x['room'].lower(), x['type'] != 'AlwaysLoadInAllowedBiomes', x['sublevel'].lower())):
            chance = ''
            sc = r.get('selection_chance') or ''
            at_all = (float(sc) / 100 if sc else 1.0) if r['type'] == 'SingleVariation' else None
            at_all_text = '' if at_all is None else (f'{sc}%' if sc else '100% (default)')
            if r['type'] == 'SingleVariation':
                parts = []
                for b in bits_of(r['mask']):
                    pool = [x for x in selector_rows if x['room'] == r['room'] and x['type'] == 'SingleVariation' and (b in bits_of(x['mask']) or x['mask'] == 0)]
                    total = sum(x['weight_f'] for x in pool)
                    if total > 0:
                        pct = 100 * at_all * r['weight_f'] / total
                        parts.append(f"{BIOME_BITS.get(b, 'any biome') if b else 'any biome'} {pct:.1f}%".replace('.0%', '%'))
                chance = '; '.join(parts)
            inst = ' '.join(x for x in [('needs ' + r['required_instance_flags']) if r['required_instance_flags'] else '',
                                        ('not with ' + r['forbidden_instance_flags']) if r['forbidden_instance_flags'] else ''] if x)
            ws.append([r['room'], r['sublevel'], SELECTOR_TYPES.get(r['type'], r['type']), biomes_of(r['mask']), r['required_flags'], r['forbidden_flags'],
                       inst, r['weight_f'], at_all_text, chance, holds_level(r['sublevel'])])
        finish(ws)

    # Links
    ws = sheet('Links', ['Biome', 'Link', 'From room', 'From door', 'Door type', 'To room', 'To door', 'To door type',
                         'Layouts with it', 'Share of the biome\'s layouts', 'Times placed', 'Story states with it'],
               [26, 9, 34, 8, 16, 34, 8, 16, 11, 11, 11, 11])
    rows = []
    for (g, kind, fr, fd, dt, to, td, tdt), u in link_rows.items():
        rows.append([BIOME[g], 'door' if kind == 'door' else 'inferred', fr, door_label(fr, fd), dt, to, door_label(to, td), tdt,
                     u['layouts'], u['layouts'] / biome_layouts[g], u['placements'], len(u['folders'])])
    rows.sort(key=lambda x: (GENERATORS.index(next(g for g, b in BIOME.items() if b == x[0])), x[2].lower(), x[3], x[5].lower(), x[6]))
    for row in rows:
        ws.append(row)
    finish(ws, {'I': '#,##0', 'J': '0.0%', 'K': '#,##0'})

    # Story states
    ws = sheet('Story states', ['Biome', 'Generator', 'Folder', 'Story flags set', 'Layout files', 'Layouts', 'Different room sets',
                                'Rooms: min', 'median', 'max', 'Rooms to boss: min', 'median', 'max',
                                'First-visit route rooms: min', 'median', 'max', 'Walk-through rooms in every layout', 'Walk-through rooms in some layouts',
                                'Template sets used', 'Variants', 'Files per variant'],
               [26, 22, 15, 60, 9, 9, 10, 8, 8, 8, 9, 8, 8, 10, 8, 8, 10, 10, 60, 9, 9])
    files_per_folder = Counter((g, fl) for (g, fl, _, _) in file_stats)
    files_per_variant = Counter((g, fl, v) for (g, fl, v, _) in file_stats)
    for (g, flags) in sorted(folder_stats, key=lambda k: (GENERATORS.index(k[0]), k[1] == 'Challenge', k[1])):
        st = folder_stats[(g, flags)]
        n, sets = combos[(g, flags)]
        rooms_here = [x for x in folder_rooms[(g, flags)] if not non_room(x['room'])]
        always = sum(1 for x in rooms_here if int(x['layouts_with_room']) == n)
        route = st['route_hops'] if any(a != b for a, b in zip(st['route_hops'], st['boss_hops'])) else []
        used = [f'{s[0]}: {s[1] if s[1] != "literal" else "set"} ({len(s[2])})' for s in active_sets(g, flags) if s is not None]
        per_variant = [c for (gg, fl, _), c in files_per_variant.items() if gg == g and fl == flags]
        fpv = (str(min(per_variant)) if min(per_variant) == max(per_variant) else f'{min(per_variant)}-{max(per_variant)}') if per_variant else ''
        ws.append([BIOME[g], g, flags or '(one file)', flags_set(g, flags) or ('challenge mode (candidate)' if flags == 'Challenge' else ''),
                   files_per_folder[(g, flags)], n, sets, *spread(st['rooms']), *spread(st['boss_hops']), *spread(route),
                   always, len(rooms_here) - always, ' x '.join(used) or 'none', len(variants_per_folder[(g, flags)]), fpv])
    finish(ws, {'F': '#,##0', 'G': '#,##0'})

    # Templates
    ws = sheet('Templates', ['Biome', 'Generator', 'Set (character of the variant name)', 'Template set', 'Used when', 'Digit', 'Template',
                             'Save deck', 'Story states using it', 'Rooms it always adds (story states where seen)'],
               [24, 18, 12, 36, 44, 7, 18, 26, 10, 70])
    for base in ['AlienForest', 'CrimsonDesert_TE', 'Swamp', 'IceComplex', 'UnderwaterRuins', 'TimelessTower']:
        biome = 'Tower of Sisyphus' if base == 'TimelessTower' else BIOME[base]
        for (p, set_name, templates, when, _) in TEMPLATES[base]:
            for digit, t in enumerate(templates):
                key = (base, p, set_name, t)
                tr = template_rooms.get(key)
                rooms = ', '.join(f'{room} ({c})' for room, c in sorted(((r, c) for r, c in tr['rooms'].items() if not non_room(r)), key=lambda kv: (-kv[1], kv[0]))[:4]) if tr else ''
                ws.append([biome, 'TimelessTower_Phase1-3' if base == 'TimelessTower' else base, p,
                           set_name if set_name != 'literal' else '(literal in GetTemplateSet)', when, digit, t,
                           f'{DECKS[base]}{p}', template_states.get(key, 0), rooms])
    finish(ws)

    # Rooms by state
    ws = sheet('Rooms by state', ['Biome', 'Folder', 'Room', 'Room type', 'Layouts with it', 'Share of the state\'s layouts', 'Times placed', 'In every layout'],
               [26, 15, 34, 18, 11, 11, 11, 10])
    rows = []
    for (g, flags), items in folder_rooms.items():
        n = combos[(g, flags)][0]
        for x in items:
            if non_room(x['room']):
                continue
            m = by_name.get(x['room'].lower())
            k = int(x['layouts_with_room'])
            rows.append([BIOME[g], flags or '(one file)', x['room'], m['type'] if m else '', k, k / n, int(x['placements']), 'yes' if k == n else 'no'])
    rows.sort(key=lambda x: (GENERATORS.index(next(g for g, b in BIOME.items() if b == x[0])), x[1] == 'Challenge', x[1], -x[5], x[2].lower()))
    for row in rows:
        ws.append(row)
    finish(ws, {'E': '#,##0', 'F': '0.0%', 'G': '#,##0'})

    # Rooms by variant
    ws = sheet('Rooms by variant', ['Biome', 'Folder', 'Variant', 'Templates', 'Room', 'Room type', 'Layouts with it',
                                    'Share of the variant\'s layouts', 'In every layout'],
               [26, 15, 9, 34, 34, 18, 11, 11, 10])
    order_key = lambda g: GENERATORS.index(g)
    for (g, flags, variant) in sorted(variant_layouts, key=lambda k: (order_key(k[0]), k[1] == 'Challenge', k[1], k[2])):
        n = variant_layouts[(g, flags, variant)]
        sets = active_sets(g, flags)
        names = ' + '.join(s[2][int(c)] for c, s in zip(variant, sets) if s is not None and c != 'x') if variant else '(no templates)'
        items = [(room, c) for room, c in variant_rooms[(g, flags, variant)].items() if not non_room(room)]
        for room, c in sorted(items, key=lambda rc: (-rc[1], rc[0].lower())):
            m = by_name.get(room.lower())
            ws.append([BIOME[g], flags or '(one file)', variant or '-', names, room, m['type'] if m else '', c, c / n, 'yes' if c == n else 'no'])
    finish(ws, {'G': '#,##0', 'H': '0.0%'})

    # Room links by state
    ws = sheet('Room links by state', ['Biome', 'Folder', 'Room', 'Other room', 'Link', 'Layouts with it', 'Share of the state\'s layouts'],
               [26, 15, 34, 34, 9, 11, 11])
    rows = []
    for r in read_tsv(os.path.join(extract_dir, 'pairs-*.tsv')):
        if non_room(r['room_a']) or non_room(r['room_b']):
            continue
        g = r['generator']
        flags = '' if g == 'Nightmare' else r['flags']
        k = int(r['layouts'])
        rows.append([BIOME[g], flags or '(one file)', r['room_a'], r['room_b'], r['kind'], k, k / combos[(g, flags)][0]])
    rows.sort(key=lambda x: (GENERATORS.index(next(g for g, b in BIOME.items() if b == x[0])), x[1] == 'Challenge', x[1], -x[5], x[2].lower(), x[3].lower()))
    for row in rows:
        ws.append(row)
    finish(ws, {'F': '#,##0', 'G': '0.0%'})

    # Layout files
    ws = sheet('Layout files', ['Biome', 'Generator', 'Folder', 'Variant', 'File', 'Layouts', 'Rooms: min', 'median', 'max',
                                'Rooms to boss: min', 'median', 'max'],
               [26, 22, 15, 9, 30, 9, 8, 8, 8, 9, 8, 8])
    for (g, flags, variant, file_id) in sorted(file_stats, key=lambda k: (GENERATORS.index(k[0]), k[1] == 'Challenge', k[1], k[2], k[3])):
        st = file_stats[(g, flags, variant, file_id)]
        ws.append([BIOME[g], g, flags or '(one file)', variant, f'{file_id}-{len(st["rooms"])}.biolayout', len(st['rooms']),
                   *spread(st['rooms']), *spread(st['boss_hops'])])
    finish(ws, {'F': '#,##0'})

    # Rules
    ws = sheet('Rules', ['Rule', 'What it limits', 'Confidence', 'Source'], [70, 46, 20, 52])
    readme = 'research/cut-content/README.md'
    for row in RULES:
        ws.append([row[0], row[1], row[2], row[3].replace('README', readme)])
    finish(ws)
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(vertical='top', wrap_text=True)

    # Read me, first
    ws = wb['Sheet']
    ws.title = 'Read me'
    ws.column_dimensions['A'].width = 18
    ws.column_dimensions['B'].width = 120
    used = len(used_rooms)
    total_layouts = sum(biome_layouts.values())
    lines = [(t, x.format(used=used, rooms=len(meta), layouts=total_layouts, files=len(file_stats))) for t, x in README_ROWS]
    ws.append(['Returnal rooms, layouts and links', ''])
    ws['A1'].font = Font(name=FONT, bold=True, size=14)
    for title, text in lines:
        ws.append([title, text])
    for row in ws.iter_rows(min_row=2):
        row[0].font = Font(name=FONT, bold=True)
        row[1].font = Font(name=FONT)
        for c in row:
            c.alignment = Alignment(vertical='top', wrap_text=True)
    wb.move_sheet('Read me', offset=-len(sheets))
    wb.save(out_file)
    print(f'{out_file}: ' + ', '.join(f'{t} {ws.max_row - 1}' for t, ws in sheets.items()))


if __name__ == '__main__':
    main()
