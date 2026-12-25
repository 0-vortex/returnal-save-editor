# 📦 0-vortex/returnal-save-editor changelog

[![conventional commits](https://img.shields.io/badge/conventional%20commits-1.0.0-yellow.svg)](https://conventionalcommits.org)
[![semantic versioning](https://img.shields.io/badge/semantic%20versioning-2.0.0-green.svg)](https://semver.org)

> All notable changes to this project will be documented in this file

## [1.21.1](https://github.com/0-vortex/returnal-save-editor/compare/v1.21.0...v1.21.1) (2026-12-25)

### 🐛 Bug Fixes

* History stores each file once and starts empty ([d25e141](https://github.com/0-vortex/returnal-save-editor/commit/d25e14153de918035891788d8bef4601a47da320))
* lenient reads stop at an element that reads nothing ([8d58c87](https://github.com/0-vortex/returnal-save-editor/commit/8d58c87729153e6dcefb1ee0fe9a55fa70d10376))
* save writer patches sizes in place and bounds counts ([65e482c](https://github.com/0-vortex/returnal-save-editor/commit/65e482cc2ef8a33183360dc72d48bcde5de31962))
* several files download as one zip ([601e6ed](https://github.com/0-vortex/returnal-save-editor/commit/601e6edbe2de55359d8915f30faf91e2fa498f74))
* Stats, submissions and achievements are read-only; shares drop scores ([00acbd1](https://github.com/0-vortex/returnal-save-editor/commit/00acbd14e55c01664023de6efe633f560968ed34))
* Tower map cards no longer overlap; faster layout lists ([b25f0ad](https://github.com/0-vortex/returnal-save-editor/commit/b25f0ad9ca3388b817330c4a080675fe1ccab435))

### 🔥 Performance Improvements

* load the web fonts after the first paint ([e25da1d](https://github.com/0-vortex/returnal-save-editor/commit/e25da1d425efe3eaacc30edeaf4958dd8dcea7ae))

## [1.21.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.20.0...v1.21.0) (2026-12-24)

### 🍕 Features

* Tower list by the SuperWeapon room's orb ([2496266](https://github.com/0-vortex/returnal-save-editor/commit/24962663f0850255bdfb666e9f1eee63d528efd2))

## [1.20.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.19.0...v1.20.0) (2026-12-24)

### 🍕 Features

* Tower list built on the climb's slots ([4a55337](https://github.com/0-vortex/returnal-save-editor/commit/4a5533787f384a554a35da5670a11e7b59c5535c))
* Tower list without folder and template filters ([d1fa472](https://github.com/0-vortex/returnal-save-editor/commit/d1fa472cfb004a0c9d1719bc630ba627f7990307))
* Tower of Sisyphus layouts in the layout viewer, linked from the editor ([2199cd2](https://github.com/0-vortex/returnal-save-editor/commit/2199cd2f7f39d3a93c71fb88c2fae4d8360b5df8))

### 🐛 Bug Fixes

* keep the layout viewer out of the class scan, TypeScript and the prerender crawl ([0f70d67](https://github.com/0-vortex/returnal-save-editor/commit/0f70d670df1ec559f5530a12e68fd3ac63a4d4d9))

## [1.19.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.18.0...v1.19.0) (2026-12-24)

### 📝 Documentation

* catalogue of community Returnal mods and resources ([96039dc](https://github.com/0-vortex/returnal-save-editor/commit/96039dcf712055ec0b66928a7fdd7f4a5d5d6a93))
* community mods: downloaded Lua and Str4ng3 v5 read, paks handed to RE ([087e4da](https://github.com/0-vortex/returnal-save-editor/commit/087e4dae0f17743a5088a017dc25ad3f903c23f5))
* community mods: FearLess and CurseForge covered ([261abf5](https://github.com/0-vortex/returnal-save-editor/commit/261abf5478cb1037080d2e3d39101c613522da58))
* community mods: GitHub repos read, follow-up leads ([3713fd0](https://github.com/0-vortex/returnal-save-editor/commit/3713fd04d19674ca6522e189af0aca3608f6b4d1))
* community mods: how Tower phases work, starts at 4 and 7 ([6bdf136](https://github.com/0-vortex/returnal-save-editor/commit/6bdf13616e9992da1f32fe25bb5b86c9ab6ebf40))
* community mods: leads sent, pak tool and forum rows ([ae41fb8](https://github.com/0-vortex/returnal-save-editor/commit/ae41fb8c297caf152b101f1dd35a34202269df6e))
* community mods: pak diffs RE-P013, practice-start proficiency RE-P014 ([aee3c66](https://github.com/0-vortex/returnal-save-editor/commit/aee3c666c0bdb31435acfb50ef0ca4f61671f635))
* community mods: RE-P008 to RE-P011 checks, downloads re-ranked ([2fc768f](https://github.com/0-vortex/returnal-save-editor/commit/2fc768f3099dbba1cc30f9cfc1f684f4b7b2f8b0))
* community mods: readable report of what matters and what to change ([ca67b22](https://github.com/0-vortex/returnal-save-editor/commit/ca67b224468dac43931689c825d33cff1428bde5))
* community mods: static check of the three closed DLLs ([84c1d30](https://github.com/0-vortex/returnal-save-editor/commit/84c1d302800239da432a9f59cd3f90faeb233511))
* community mods: Str4ng3 snapshot/restore, DLL and AI-text check ([b2bedc6](https://github.com/0-vortex/returnal-save-editor/commit/b2bedc6da122e38506d1d497c1d31655d528f6ab))
* community mods: Str4ng3 v5 deeper read, UE4SS async-thread risk ([4c92bae](https://github.com/0-vortex/returnal-save-editor/commit/4c92bae163fd41cafcae56f861a588fc50f339a6))
* community mods: the stutter fix's twelve settings and the rest of its DLL ([b4e232f](https://github.com/0-vortex/returnal-save-editor/commit/b4e232fa6e4573e0b52638b92b7da4e1df758178))
* community mods: Tower and DMJ answers from RE-P026 to RE-P031 ([6ab8c9d](https://github.com/0-vortex/returnal-save-editor/commit/6ab8c9d9b355e392e0664cbd62ac57ee4b8317cf))
* community mods: Tower boot starts are test shortcuts ([f500398](https://github.com/0-vortex/returnal-save-editor/commit/f500398fd683a580673cd9487631955a06d1bae6))
* community mods: Tower ruleset plan, DMJ key, co-op, scoring line ([2497f4d](https://github.com/0-vortex/returnal-save-editor/commit/2497f4dc1ee9e3735571a53fadb7f7503d14f5b9))
* community mods: what the stutter fix touches ([d53b3ae](https://github.com/0-vortex/returnal-save-editor/commit/d53b3aec085e094412af8657b21257349d894717))

## [1.18.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.17.0...v1.18.0) (2026-12-23)

### 🍕 Features

* **layouts:** recognise rooms: kind colours, height shading and room cards ([e3f76e1](https://github.com/0-vortex/returnal-save-editor/commit/e3f76e1d968502a6f5e68ad2295ee341da78b032))

### 🐛 Bug Fixes

* **layouts:** clicking a room zooms half as close and keeps the whole room on screen ([bb784b7](https://github.com/0-vortex/returnal-save-editor/commit/bb784b71aac037909ce37349df765b3a79f9a5e4))

### 📝 Documentation

* **rooms:** R11, picking up the shotgun sets SeenMaterializer ([d7417d4](https://github.com/0-vortex/returnal-save-editor/commit/d7417d4a37ea346863ead7ec39ceb5874808a309))

## [1.17.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.16.2...v1.17.0) (2026-12-23)

### 🍕 Features

* **layouts:** lockdowns from the reverse-engineering table, always or maybe ([a3b7c54](https://github.com/0-vortex/returnal-save-editor/commit/a3b7c54ced56b931c19370c698475d12c0781ff0))
* **layouts:** rank layouts by a score with teleports and expected lockdowns ([6672aea](https://github.com/0-vortex/returnal-save-editor/commit/6672aea03aec4888c5893ad4dfcea68931ee4fb5))

## [1.16.2](https://github.com/0-vortex/returnal-save-editor/compare/v1.16.1...v1.16.2) (2026-12-23)

### 🐛 Bug Fixes

* **layouts:** Overgrown Ruins' relay rooms lock down every time ([eab13f1](https://github.com/0-vortex/returnal-save-editor/commit/eab13f1d7908734ff6402451176078f605d14aa3))

## [1.16.1](https://github.com/0-vortex/returnal-save-editor/compare/v1.16.0...v1.16.1) (2026-12-23)

### 🐛 Bug Fixes

* **layouts:** count rooms that can lock down, by biome ([2a8a966](https://github.com/0-vortex/returnal-save-editor/commit/2a8a9664351eb11578f686de4ea85b10ce60425a))

## [1.16.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.15.0...v1.16.0) (2026-12-23)

### 🍕 Features

* **layouts:** biomes 4 to 6 route through the stops their boss door needs ([152a59c](https://github.com/0-vortex/returnal-save-editor/commit/152a59cb6137824df60d7f033fdcf57993c6ac52))

### 🐛 Bug Fixes

* **layouts:** call room fights lockdowns, the runners' word, and say how they're counted ([21649bc](https://github.com/0-vortex/returnal-save-editor/commit/21649bc73f4cd5161fbc54843ce545d283a65e99))

## [1.15.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.14.1...v1.15.0) (2026-12-23)

### 🍕 Features

* **layouts:** Derelict Citadel's central tower, fast or slow ([1bf08cc](https://github.com/0-vortex/returnal-save-editor/commit/1bf08cc7813ab8c551f4bd5217deb937c657e51c))

## [1.14.1](https://github.com/0-vortex/returnal-save-editor/compare/v1.14.0...v1.14.1) (2026-12-23)

### 🐛 Bug Fixes

* **layouts:** version every file the pages load, so a cached mix can't blank the list ([3a35326](https://github.com/0-vortex/returnal-save-editor/commit/3a3532634fe50e9d20b4bbdbc83236dea36f4c12))

## [1.14.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.13.0...v1.14.0) (2026-12-23)

### 🍕 Features

* **layouts:** biome 1 as two categories, the tutorial and true biome 1 ([019bee0](https://github.com/0-vortex/returnal-save-editor/commit/019bee0db21faa47da893c4205840a4011c25888))
* **layouts:** true biome 1's route takes the boss stops and the teleporters ([abf4419](https://github.com/0-vortex/returnal-save-editor/commit/abf4419313bb22b119f7bbfec50dff6c411df204))

## [1.13.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.12.0...v1.13.0) (2026-12-23)

### 🍕 Features

* **layouts:** one list with filters in the address, and each map in its own tab with real room shapes ([018f2d9](https://github.com/0-vortex/returnal-save-editor/commit/018f2d995b56ba3a76b3f4a00bdafcc4262650f9))

## [1.12.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.11.0...v1.12.0) (2026-12-23)

### 🍕 Features

* **re:** room outlines and actor positions from the game's own room data (RE-113) ([74b0f93](https://github.com/0-vortex/returnal-save-editor/commit/74b0f931ea7e2aefefe98ebc22fc1c31bfb95a00))

### 🐛 Bug Fixes

* **layouts:** credit lawyerbodoh's Miro board as the viewer's inspiration ([99f105f](https://github.com/0-vortex/returnal-save-editor/commit/99f105f25373261580e7db917875eaca2f45b924))

## [1.11.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.10.0...v1.11.0) (2026-12-23)

### 🍕 Features

* **research:** layout viewer for the story layouts runners play ([fe83e41](https://github.com/0-vortex/returnal-save-editor/commit/fe83e41d29c7e23bda2419eccdc97154abb1e440))
* publish the layout viewer with the site at /layouts ([57f752e](https://github.com/0-vortex/returnal-save-editor/commit/57f752eaceb6e7b5ed9e53c2c1107b40f178ef09))
* **research:** the layout viewer draws like the in-game map ([575a2c5](https://github.com/0-vortex/returnal-save-editor/commit/575a2c59e8fb3caacff5a43cff90a23431f5b958))
* **research:** the layout viewer opens on the route, and icons scale with the zoom ([6f553c6](https://github.com/0-vortex/returnal-save-editor/commit/6f553c64c71773e779bbf9340a1ca9d88170f3f2))

### 🐛 Bug Fixes

* **re:** MegaDebug 0.1.1, key moved from F9 to F2 ([d229cc6](https://github.com/0-vortex/returnal-save-editor/commit/d229cc62bd6bb1625b6dd9fc714d62ecec4fa48c))

### 📝 Documentation

* **re:** Mega Debug and the cheat manager, read; a mod to open the menu (RE-105, RE-106) ([2151b4b](https://github.com/0-vortex/returnal-save-editor/commit/2151b4bdfb1597d7dbc83c919c71e1579929eea4))
* **re:** on-screen text, the cycle timer, live values and hookable events (RE-101 to RE-104) ([e13f168](https://github.com/0-vortex/returnal-save-editor/commit/e13f168ec50dc842f427f92de33104a3090ad2ac))
* **re:** rooms from activation to spawn, room persistence, the encounter deck (RE-110 to RE-112) ([c8fc223](https://github.com/0-vortex/returnal-save-editor/commit/c8fc223ea2ce3f9427556f422da970259327c2f7))
* **re:** the five kinds of flag and where each is stored (RE-109) ([acc9852](https://github.com/0-vortex/returnal-save-editor/commit/acc9852b717b0579a8ad9861317677cd1c477b8f))
* **re:** the game state's states and the transient save (RE-107, RE-108) ([1b5d485](https://github.com/0-vortex/returnal-save-editor/commit/1b5d485ee000c2fc6f15293b0644e3c4e4550806))

## [1.10.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.9.0...v1.10.0) (2026-12-23)

### 🍕 Features

* **research:** layouts.xlsx, the first-visit layouts for speedrunners ([2fb8a7d](https://github.com/0-vortex/returnal-save-editor/commit/2fb8a7de4f2f1ef92597c00cbacf05c174dc0301))

### 📝 Documentation

* **re:** a coverage section and the script that counts it ([1326e1d](https://github.com/0-vortex/returnal-save-editor/commit/1326e1d5f1a27f45ea8f6b7b2dd886620440205a))
* **re:** a map of the game module, class sheets and the first 53 functions read ([a80e1a0](https://github.com/0-vortex/returnal-save-editor/commit/a80e1a0645b52eb7b0e1615e7d02c2f4e1009f74))
* in-game testing only for what the code can't predict; never click through every option ([53d1ec5](https://github.com/0-vortex/returnal-save-editor/commit/53d1ec59279fe15b46ff7a65e23e2f1699a9b4ad))
* **research:** plan to finish the developer-menu series, with a reason for every skipped button ([fd207c8](https://github.com/0-vortex/returnal-save-editor/commit/fd207c8f48e5537d06915b9bf9efe2e8a778ba84))
* **re:** RE-005, a leftover forced seed would also run the flag fallback ([ec676e5](https://github.com/0-vortex/returnal-save-editor/commit/ec676e5927316c44fcd209127e27a080c8574025))
* **re:** RE-078, the unresumed state was probably left with the console quit ([ceb9720](https://github.com/0-vortex/returnal-save-editor/commit/ceb97202be0599db28b40ee8216304503bb4608a))
* **re:** RE-078, what the kept files rule out for the launch that did not resume ([796c0fd](https://github.com/0-vortex/returnal-save-editor/commit/796c0fdffa1dcb97f6ef2faab0aaa9ef3705344c))
* **re:** RE-079 to RE-082, the order of a biome entry and what a layout mod can hook ([40e2b06](https://github.com/0-vortex/returnal-save-editor/commit/40e2b0665a6847f2cad973f798ac588793d4cb28))
* **re:** RE-081 names RE-047 as the rule it re-reads ([4c62e83](https://github.com/0-vortex/returnal-save-editor/commit/4c62e83fda5df51b39ec84c40297504b83523a57))
* **re:** RE-081, the folder is built at the load from the profile's flags; where a mod reads them ([9942ae4](https://github.com/0-vortex/returnal-save-editor/commit/9942ae45daaf554848ccd44d2c15b9ed3dcc33c2))
* **re:** RE-084, the last flag of the search ([a3771b0](https://github.com/0-vortex/returnal-save-editor/commit/a3771b02fc95880134d34d647146d8aab599f92e))
* **re:** RE-084, where each layout-folder flag is set ([ee3adac](https://github.com/0-vortex/returnal-save-editor/commit/ee3adac980c1f2155094c9a6a23f03bd53f6f988))
* **re:** RE-086, how a room picks its sublevel variant ([75bbc1a](https://github.com/0-vortex/returnal-save-editor/commit/75bbc1a53459b6d5163fd20e582fdd1bc3d27bf6))
* **research:** rooms workbook takes in the reverse-engineering findings ([86f7bb4](https://github.com/0-vortex/returnal-save-editor/commit/86f7bb4098276bbd8b668fa0e7d7104032228f76))
* **re:** seven more boot environment functions read ([254c3ca](https://github.com/0-vortex/returnal-save-editor/commit/254c3ca23296b82eb5ef3bc3ded70f3703f7ab2e))
* **re:** the biome manager read, 33 more functions in the class notes ([e763aff](https://github.com/0-vortex/returnal-save-editor/commit/e763aff9526a16363e98b5a96a4c2ed8a598b651))
* **re:** the biome switch comes before the generator; RE-083, a layout miss rewrites the profile's flags ([4a8d4f5](https://github.com/0-vortex/returnal-save-editor/commit/4a8d4f5a88b2adbd1fa0e1da697b551a649a66ae))
* **re:** the generator's life and the template pick; RE-085 ([725e96f](https://github.com/0-vortex/returnal-save-editor/commit/725e96f9f5d21de2ffafb584ce4413bf79a99b9f))
* **re:** the layout cache complete, a Blueprint index, the door trigger read ([554fcb4](https://github.com/0-vortex/returnal-save-editor/commit/554fcb433a8163b80416b2b87b6673d0d5bd9d27))
* **research:** the remaining developer-menu buttons are read in code, not clicked (test sheet points to developer-menus.md) ([dacdd24](https://github.com/0-vortex/returnal-save-editor/commit/dacdd247025aab1aa884a96fec18365a7ec8df89))
* **re:** the save and transition-screen Blueprints, calls by name in the Blueprint index ([76c9a04](https://github.com/0-vortex/returnal-save-editor/commit/76c9a0423d54d00226326df6907a0ad32a1b8594))
* **research:** warn that a forced seed outside the story-state folder may rewrite story flags (RE-083) ([204da93](https://github.com/0-vortex/returnal-save-editor/commit/204da939c37e8b63cfebcd4df2db7c44adac9ed7))

## [1.9.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.8.0...v1.9.0) (2026-12-23)

### 🐛 Bug Fixes

* Record links to TheiaFight and CutRooms point at returnal-mods ([35f2d26](https://github.com/0-vortex/returnal-save-editor/commit/35f2d263f2640c6f983d5575e98ac3bc6c3e2c67))

### 📝 Documentation

* **re:** in-game results from the SpeedrunKit runs (RE-064, RE-069, RE-073, RE-074) ([a97d646](https://github.com/0-vortex/returnal-save-editor/commit/a97d64656ad8777ab2c754e62d9f7ded9d26f4e4))
* **re:** RE-014, a boot option gives the default gun only with the PistolIntro flag ([f312c7d](https://github.com/0-vortex/returnal-save-editor/commit/f312c7d692b3e315846d22b42b88d183b2db1a49))
* **re:** RE-071, count the packages once ([c076337](https://github.com/0-vortex/returnal-save-editor/commit/c076337bb1b09e2449ba11ffc1b59360875f2aea))
* **re:** RE-071, the six native readers of demo and kiosk mode, and nine more Blueprints ([299c4e7](https://github.com/0-vortex/returnal-save-editor/commit/299c4e798db9c0e083ffa767072f338547d33674))
* **re:** RE-077, the alt-fire unlock precedes every roll in the new biome ([c6e3181](https://github.com/0-vortex/returnal-save-editor/commit/c6e318133e84d31a05eebecd8fb4dbb4a5f99741))
* **re:** RE-077, the locked-traits switch leaves the alt-fire biome filter in force ([9f89264](https://github.com/0-vortex/returnal-save-editor/commit/9f892643398b2ed2ad05ef571da40656f8b619be))
* **re:** RE-078, what is ruled out for the launch that did not resume, and how the saves load ([4120b73](https://github.com/0-vortex/returnal-save-editor/commit/4120b73ce4d194385bcabd5e22731a881ea5c7a7))
* **re:** RE-078, when a suspended cycle resumes and what clears it; SuspendInfo 0.1.0 ([f2b10eb](https://github.com/0-vortex/returnal-save-editor/commit/f2b10eb95bc4316142b7b6710b2e7c6f867df9af))
* **research:** the developer menu's Settings panel, from the user's screenshot ([c78dcf7](https://github.com/0-vortex/returnal-save-editor/commit/c78dcf7452226752b0254283d2d105feccbe30b8))

## [1.8.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.7.0...v1.8.0) (2026-12-22)

### 📝 Documentation

* **research:** a separate save folder by launch option, and the developer boot menu ([c47d2f1](https://github.com/0-vortex/returnal-save-editor/commit/c47d2f1a1ab548646d036bfe30b4560e1b0406a4))
* **re:** BootMenu stays in this repo ([20b2bca](https://github.com/0-vortex/returnal-save-editor/commit/20b2bca280bc7cfd763ce3a7d46a14390de11df3))
* **research:** boss-map buttons wipe the profile's flags (RE-075); run 4 recounted ([20237ea](https://github.com/0-vortex/returnal-save-editor/commit/20237ea48b6b566afd0600f451f7c478fb891a6f))
* **re:** challenge-mode detection for the trait mod (RE-076), debug settings and launch-option notes ([6e53ca5](https://github.com/0-vortex/returnal-save-editor/commit/6e53ca5ffd34e2249d077b7c6024996821f26a6e))
* **re:** demo and kiosk mode readers (RE-071), all Blueprint launch options, full unpack verified ([1432609](https://github.com/0-vortex/returnal-save-editor/commit/1432609d225892c6c8431936ecfb86b8ef6461c5))
* **re:** developer-menu runs 5 and 6: the Ice Complex map button crashes, House 1 loads ([aef1f75](https://github.com/0-vortex/returnal-save-editor/commit/aef1f7535a536c4f3d76a40f1cd44473479cc91a))
* **research:** developer-menu test sheet follows the RE-075 catalogue ([28f768e](https://github.com/0-vortex/returnal-save-editor/commit/28f768ee4032831fcb71d9722cfe896f8bf96ea3))
* **re:** four developer-menu buttons confirmed in game; a boss in a directly opened map applies a loadout ([48599d2](https://github.com/0-vortex/returnal-save-editor/commit/48599d26d773c3c7efabb8f79bdc64fe57f504e4))
* **re:** in-game trait names, and what a trait mod must spell (RE-072 to RE-074) ([4692626](https://github.com/0-vortex/returnal-save-editor/commit/4692626387a3f9ee0bd6c4cb94663377ece99f02))
* **research:** LayoutCheck moves to the returnal-mods repo as 1.0.0 ([63dfac4](https://github.com/0-vortex/returnal-save-editor/commit/63dfac412539341b195eae0cb5aea8d200cf68fa))
* **re:** RE-019 and RE-059 confirmed in game, RE-070 seen on screen ([a57e89c](https://github.com/0-vortex/returnal-save-editor/commit/a57e89c5d726bc3664c270a499fb31b5df0d5ca7))
* **research:** RE-060 to RE-063, the game's own levers for weapon traits ([53d790b](https://github.com/0-vortex/returnal-save-editor/commit/53d790b5cc2e112ffd47f7e5f224ef0facba45b0))
* **research:** RE-061, cite the confirmed patch-pak override ([b67caac](https://github.com/0-vortex/returnal-save-editor/commit/b67caac936e3fa2d8afff15364690e44b4f80242))
* **re:** RE-064 when a weapon rolls: as soon as its pickup begins play ([670ba46](https://github.com/0-vortex/returnal-save-editor/commit/670ba46f16e3aae6c107da4cb5b858ba4412b024))
* **re:** RE-076 say only what is read about the Tower's scoring ([d8cff93](https://github.com/0-vortex/returnal-save-editor/commit/d8cff93f44c15d5ce9f7323c40c46eeb53b43921))
* **research:** test sheet for the developer menus' buttons ([92513c7](https://github.com/0-vortex/returnal-save-editor/commit/92513c7eb52843f9121450d06bfae9a6a4b66e6f))
* **research:** test sheet takes in the RE-075 answers (listen-server maps, debug settings, CD demo path) ([16c3db8](https://github.com/0-vortex/returnal-save-editor/commit/16c3db8d52badc80741518e661e5db7047b7a5dd))
* **research:** the developer menu's Reset Save Game wipes the profile in use ([e98d33c](https://github.com/0-vortex/returnal-save-editor/commit/e98d33c0d74d7dd59c4c66d5bcd30fb453b2ff48))
* **re:** the developer menus button by button (RE-075) ([eec2aaa](https://github.com/0-vortex/returnal-save-editor/commit/eec2aaa0949ea1f974cece5b934094a6c5348a9c))
* **research:** the developer menus' core buttons tested one by one (J) ([4cfebb8](https://github.com/0-vortex/returnal-save-editor/commit/4cfebb8934ac0ce60e4ec79d0ed277e3143f93eb))
* **re:** weapon trait roll, pools, switches and the developer main menu (RE-064 to RE-070) ([b48139f](https://github.com/0-vortex/returnal-save-editor/commit/b48139f4e54adc7b65f923404a4bfb00e2e70e01))
* **research:** why the Ice Complex button crashes (RE-075) ([78dbf62](https://github.com/0-vortex/returnal-save-editor/commit/78dbf62471d189a0ce2f6e994ca34f72d1d4dee9))

## [1.7.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.6.0...v1.7.0) (2026-12-22)

### 🍕 Features

* **research:** BootMenu mod and RE-019, RE-059 on launch options and the developer boot menu ([c71618a](https://github.com/0-vortex/returnal-save-editor/commit/c71618a9ef8e4ccaa35a5f0b61202fb73b757a91))
* choose room variants of a suspended cycle ([f051888](https://github.com/0-vortex/returnal-save-editor/commit/f05188890aaae54f8ee854d80a704bd58f3ca423))

### 📝 Documentation

* **research:** plan R10-2, a rare pick set in the suspend file ([a4a4f3f](https://github.com/0-vortex/returnal-save-editor/commit/a4a4f3f0a9e4c2368c0e30576bef05bd8466d13b))
* **research:** R10-2, a rare pick set in the suspend file loads ([fd12bcb](https://github.com/0-vortex/returnal-save-editor/commit/fd12bcb6c9d7ffe64d2dc9a09a02d3c1e8546456))
* **research:** RE-014 results, and the Debug_Minimal crash read from its report ([f65173d](https://github.com/0-vortex/returnal-save-editor/commit/f65173dead8f0379b2f4f00f24ac88a4e556b9a9))

### 🧑‍💻 Code Refactoring

* the TheiaFight and CutRooms mods move to returnal-mods ([9d7d32c](https://github.com/0-vortex/returnal-save-editor/commit/9d7d32c553e11f78d4f1ca0ac6f6ce33488a3ace))

## [1.6.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.5.0...v1.6.0) (2026-12-22)

### 📝 Documentation

* **research:** -BootBiome with a forced seed starts a chosen biome on a chosen layout ([6cbd0e5](https://github.com/0-vortex/returnal-save-editor/commit/6cbd0e5df2b77214a681de2d976d8f922542f11f))
* **research:** forced seeds hit in all six biomes via -BootBiome ([a7f7cbd](https://github.com/0-vortex/returnal-save-editor/commit/a7f7cbd97a8850a0dd18a52c66395ccf0f84e9de))
* **research:** R10, a suspend-file edit picks a room's variant ([f85b004](https://github.com/0-vortex/returnal-save-editor/commit/f85b00499622cb94ad8f0b1d632392b9232a5637))
* **research:** RE-012 and RE-013 confirmed in game, RE-005 deck skip confirmed ([f138ffe](https://github.com/0-vortex/returnal-save-editor/commit/f138ffed486f41d69fc9771b76c347aa29237c79))
* **research:** RE-014 to RE-018, the untested boot options and what gates the boot ([779d4b2](https://github.com/0-vortex/returnal-save-editor/commit/779d4b25460cbaf89746359297daa4fbf54c8821))
* **research:** remaining boot options, eight launches ([bbdd513](https://github.com/0-vortex/returnal-save-editor/commit/bbdd513c2219c00049c03620324baa707a7fe0c5))
* **research:** seed sheet, five first-visit layouts per biome ([0fdf556](https://github.com/0-vortex/returnal-save-editor/commit/0fdf556d07375069e1bc804f310f3535ba6068a6))

## [1.5.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.4.0...v1.5.0) (2026-12-22)

### 🍕 Features

* anonymize and share a save as one zip ([58f181b](https://github.com/0-vortex/returnal-save-editor/commit/58f181bf3e388e35179825759718b7c4fe2c2935))
* **research:** check room variants against the suspend files ([966c686](https://github.com/0-vortex/returnal-save-editor/commit/966c68661a3e9015b36cc23a2f20bd135a48ee7c))
* **research:** room variants carry the selector's selection chance ([3f12a9e](https://github.com/0-vortex/returnal-save-editor/commit/3f12a9e8b56daa62d352e16a6796a23997143d8f))

### 📝 Documentation

* **research:** -BootBiome=CrimsonDesert boots a fresh profile into Crimson Wastes ([0aa5326](https://github.com/0-vortex/returnal-save-editor/commit/0aa5326c79b87489f8c4173b6814714e572151c8))
* **research:** Act 2 start by save edit not found yet; reading unconfirmed ([863719b](https://github.com/0-vortex/returnal-save-editor/commit/863719bce19bdd42b4749bab9f2ba31ab91e975c))
* **research:** draft call for natural Returnal PC saves at story moments ([2d6cbbf](https://github.com/0-vortex/returnal-save-editor/commit/2d6cbbf29219e6f0d45496dde2a2c66e75adf71f))
* **research:** flag E2's flag-only profiles as artificial states ([15c4cd4](https://github.com/0-vortex/returnal-save-editor/commit/15c4cd43023bd8ca294e67ec2e6e85fcc06a0a19))
* **research:** plan R08, is a room's variant a weighted random pick ([4961e94](https://github.com/0-vortex/returnal-save-editor/commit/4961e942e0478c79d52327814766b7cad3d5bbe5))
* **research:** plan R09, which file of a variant folder a run gets ([82c3c75](https://github.com/0-vortex/returnal-save-editor/commit/82c3c75aa77a4f5283e4d932dab5cedac7573e50))
* **research:** plan R10, choose a room's variant in the suspend file ([00f4407](https://github.com/0-vortex/returnal-save-editor/commit/00f440776c8bf83af8a956dea359fda15ec5fd27))
* **research:** R08 in the Rules and Read me sheets ([a15cd43](https://github.com/0-vortex/returnal-save-editor/commit/a15cd43044a2eda8e06a5a650f89691902d9503d))
* **research:** R08, a room's variant is picked anew each run ([a568bde](https://github.com/0-vortex/returnal-save-editor/commit/a568bde0629f8893ae0a35df96a231963a945dd5))
* **research:** R09, the file of a variant folder is a new pick each run ([7c62136](https://github.com/0-vortex/returnal-save-editor/commit/7c6213686da496810aefd13515b8ba49f954cf17))
* **research:** RE-009, the time-travel door is locked until ActComplete02 ([b421e01](https://github.com/0-vortex/returnal-save-editor/commit/b421e0168a883aaef5a48e547e7e4cb3ba3c056e))
* **research:** RE-010 answered from the boot menu, RE-011 to RE-013 added ([9f8af66](https://github.com/0-vortex/returnal-save-editor/commit/9f8af664edf9579f418038b8f71dd2b306506035))
* reverse engineering lives in one session, with one findings format ([63af7b8](https://github.com/0-vortex/returnal-save-editor/commit/63af7b86ff43a8351cc81796a6c8fe37f283d77c))
* **research:** reverse-engineering findings standard, index and RE-001 to RE-010 ([a8eceaf](https://github.com/0-vortex/returnal-save-editor/commit/a8eceaf4c8fefb10efcffe6e919acc485fe0c63d))

## [1.4.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.3.0...v1.4.0) (2026-12-22)

### 🍕 Features

* layout selector for a suspended cycle ([4738d3e](https://github.com/0-vortex/returnal-save-editor/commit/4738d3e236d41fef65655e8e797be7970438e442))
* **research:** Room variants sheet from the room selectors ([bc3ba0b](https://github.com/0-vortex/returnal-save-editor/commit/bc3ba0b0e02a5e4bc3f5e28016e80369614603c0))

### 📝 Documentation

* **research:** plan R06, does the same save give the same layout ([e1d7226](https://github.com/0-vortex/returnal-save-editor/commit/e1d722636afd9deb2b6169d3332fa5d06e5e1ef4))
* **research:** plan R07, does the same save give the same room variant ([06da50b](https://github.com/0-vortex/returnal-save-editor/commit/06da50bf65d53863630585ef7d952262211cbbd2))
* **research:** R04 passed, a deck edit picks the next variant ([7f12ee5](https://github.com/0-vortex/returnal-save-editor/commit/7f12ee5893a573070ffbcec32f162edadede2b02))
* **research:** R06, the layout inside a variant file is a new pick each run ([234c03e](https://github.com/0-vortex/returnal-save-editor/commit/234c03e24ab9108ed8f7386b7d814251024b61f2))
* **research:** R07 run 1, AF_Tiny_03 loaded no hazard variant ([8a40a28](https://github.com/0-vortex/returnal-save-editor/commit/8a40a28c74183e7de528e9e31e52e821c84acb9a))
* **research:** R07, room variants follow each room's selector ([1615bfb](https://github.com/0-vortex/returnal-save-editor/commit/1615bfb44051a8912ec6e55beda154d7e629c07d))

## [1.3.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.2.0...v1.3.0) (2026-12-22)

### 🍕 Features

* **research:** CutRooms 0.3.0 adds a free camera on F5 that you can land ([51510f6](https://github.com/0-vortex/returnal-save-editor/commit/51510f6d123bf80248daf31e72c7461386f42565))
* **research:** CutRooms 0.3.0 adds the hospital and the six house maps ([dc60d06](https://github.com/0-vortex/returnal-save-editor/commit/dc60d06e7e1c9370843161c8408a6241075c67c9))

### 📝 Documentation

* **research:** CutRooms 0.3.0 works in game ([e3975d2](https://github.com/0-vortex/returnal-save-editor/commit/e3975d2558286df2e75b11ca97a7b12c5ee490dc))

## [1.2.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.1.0...v1.2.0) (2026-12-21)

### 🍕 Features

* the maintainer's record is the site's default state ([20e9b3e](https://github.com/0-vortex/returnal-save-editor/commit/20e9b3e05b53f3b9a06482d5a80428e0ac392575))

### 🐛 Bug Fixes

* **research:** CutRooms 0.2.1 adds DM_Corridor_01 back; it loaded on retry ([550703f](https://github.com/0-vortex/returnal-save-editor/commit/550703f1215022df66f8c65fea656fb2a6551f66))

## [1.1.0](https://github.com/0-vortex/returnal-save-editor/compare/v1.0.0...v1.1.0) (2026-12-21)

### 🍕 Features

* **research:** build the R04 slot, one deck edit ([8db2529](https://github.com/0-vortex/returnal-save-editor/commit/8db25293d6142a74fa9fd6e47c3027babea5cea2))
* download and load everything, History included ([66aee2e](https://github.com/0-vortex/returnal-save-editor/commit/66aee2e0dc03d593fb6712897ce005f64e384ad1))
* Record section with every test tried in game ([e4791c7](https://github.com/0-vortex/returnal-save-editor/commit/e4791c762d89026fe6ba8d19330a333cc1402d7b))

### 🐛 Bug Fixes

* **research:** CutRooms 0.2.0 drops the benchmark map, which crashes when left ([0ca9c78](https://github.com/0-vortex/returnal-save-editor/commit/0ca9c786cd78a170b0fad1c9d4c4a627144f55e5))
* **research:** CutRooms 0.2.0 opens the six maps that were playable, plain open only ([bd08f33](https://github.com/0-vortex/returnal-save-editor/commit/bd08f33c6042c90455d3f584e8c998c5ae76c1f3))

### 📝 Documentation

* **research:** where the game decides the Act 2 start ([8113f04](https://github.com/0-vortex/returnal-save-editor/commit/8113f0464168a71f96a051dc3f716ce0718cf8af))

## 1.0.0 (2026-12-21)

### 🍕 Features

* browser save editor for Returnal saves ([c1938e3](https://github.com/0-vortex/returnal-save-editor/commit/c1938e30c2bd074d8b06cf53696b24dd130e0468))
* **research:** CB experiment moves a suspended cycle to another biome ([1cd7690](https://github.com/0-vortex/returnal-save-editor/commit/1cd769018de31662add71b6cea8bd4a381d949d7))
* **research:** check a test run against the prediction ([86419f7](https://github.com/0-vortex/returnal-save-editor/commit/86419f7fd60fea50ccc2f49e3ac2d88bd6b5c859))
* **research:** CL experiment puts the suspended cycle on a chosen layout ([8079728](https://github.com/0-vortex/returnal-save-editor/commit/80797281117804c0afe0da8abf652ed57c59f51b))
* **research:** CS seed-swap experiment, installed; shipped layout catalog ([38514f4](https://github.com/0-vortex/returnal-save-editor/commit/38514f4f666365d6755f0abfc9c0f914fe3ed9f3))
* **research:** CutRooms 0.1.0 opens the 14 cut rooms whose maps ship, untested ([9329266](https://github.com/0-vortex/returnal-save-editor/commit/93292668ea24a9d930997e7d3ebc4eef14436a01))
* **research:** decode .biolayout layouts and catalog them ([79bde8f](https://github.com/0-vortex/returnal-save-editor/commit/79bde8f0519f4db3956b20ec6edcf91e67b971af))
* **research:** first-visit routes for Derelict Citadel and Abyssal Scar ([30861c5](https://github.com/0-vortex/returnal-save-editor/commit/30861c5e1e16a27b94fc093bd527e26ff6919a26))
* **research:** link teleporter, pre-boss and eagle-nest room groups in layouts ([522b662](https://github.com/0-vortex/returnal-save-editor/commit/522b662beb766228e729daefaddc26c17fc028dd))
* **research:** per-variant combinations and room links by state ([8de5f85](https://github.com/0-vortex/returnal-save-editor/commit/8de5f85363928cfa11952bc1ee15a430742c68e4))
* **experiments:** pre-order suits past the big dog worked; fold T02, T03, T07, T08 into T10 ([9fd2e12](https://github.com/0-vortex/returnal-save-editor/commit/9fd2e12a6a2a25463570a36df94d20b45aeff534))
* **research:** predict a save's next layout variants ([354f617](https://github.com/0-vortex/returnal-save-editor/commit/354f617a33878be92d0aa2a5a534c7c9e11391cc))
* **experiments:** record T01b, flag the Graphics screen FOV reset, drop T01c ([8bddc89](https://github.com/0-vortex/returnal-save-editor/commit/8bddc89a06e2b7c2ff7af913a42ef980e5accb72))
* **experiments:** record T02 and when the ship opens ([87a2c68](https://github.com/0-vortex/returnal-save-editor/commit/87a2c680539d737e3660c086916a22d7863f3d87))
* **research:** rooms, combinations and links workbook ([1083d19](https://github.com/0-vortex/returnal-save-editor/commit/1083d191b26f406ba8cbe33367b51df8e2c53914))
* **research:** save layout seeds match shipped layouts; faster catalog ([62332c5](https://github.com/0-vortex/returnal-save-editor/commit/62332c58364b141af95bb47ce2539c62dc3c59a0))
* **experiments:** show which tests were already tried in game ([2071bd6](https://github.com/0-vortex/returnal-save-editor/commit/2071bd68563d06e8dbaa4093dcee002d0f805eba))
* **research:** template rules for layout variants ([11ffa96](https://github.com/0-vortex/returnal-save-editor/commit/11ffa96c25e2b8e1581e9d9f56671d5b7aeda127))
* **experiments:** test FOV past the slider's top with 60 ([00e4a1e](https://github.com/0-vortex/returnal-save-editor/commit/00e4a1e3e978ec8e3f3eb93488dbd9b14bae7187))
* **research:** Theia pak renames the room so the game makes it the start room ([562df5d](https://github.com/0-vortex/returnal-save-editor/commit/562df5d863bf05fd636aa26cbcdecf8f852d4739))
* **research:** TheiaFight 0.2.0 sends you back to base after a death ([6046e22](https://github.com/0-vortex/returnal-save-editor/commit/6046e2200359fee3ce5b4fb1a4f21f692b4de5bb))
* **research:** TheiaFight package, a standalone mod for the cut Theia fight ([2f32401](https://github.com/0-vortex/returnal-save-editor/commit/2f324015f96dd1ef620cf47e8d04a3b13ba77470))
* **research:** what each room's map holds ([de0d3c8](https://github.com/0-vortex/returnal-save-editor/commit/de0d3c8320813f7f134eef2029c98b0a5a53e57a))

### 🐛 Bug Fixes

* **research:** layout seeds are offset by one; CF other-file experiment ([bc24259](https://github.com/0-vortex/returnal-save-editor/commit/bc24259cccc8b57c56fae6ea94a6bf6a3f355fe4))
* **experiments:** show recorded in-game results as the status ([8def3b0](https://github.com/0-vortex/returnal-save-editor/commit/8def3b04ff820250f3b2fe37fc6ecbe0b1138a72))
* **experiments:** T09 worked: the game starts disconnected ([4af06aa](https://github.com/0-vortex/returnal-save-editor/commit/4af06aa1cac0c36b51af02aa30278dfcc33f5ae9))

### 📝 Documentation

* **research:** 90-second stress loop installed ([a51490a](https://github.com/0-vortex/returnal-save-editor/commit/a51490a0a66ff10e968105dfde8c2d11065b8b73))
* **research:** a new game can start on a chosen layout ([9df56c4](https://github.com/0-vortex/returnal-save-editor/commit/9df56c4b7acd67fd735c5f63ae61c0c22c5f0b14))
* **research:** AF_Benchmark_Themes is a layer with no floor (E06af) ([e97c03f](https://github.com/0-vortex/returnal-save-editor/commit/e97c03fef358faaf70c1f009e076c7654ff9b116))
* **research:** arena death hook installed ([5bf61a8](https://github.com/0-vortex/returnal-save-editor/commit/5bf61a8854fc4925d751968ad34a2e77425e272b))
* **research:** arena reload fix installed ([6b517da](https://github.com/0-vortex/returnal-save-editor/commit/6b517da028a200b3542f5b49742a22c0d9b82025))
* **research:** arena reload test; the game skips the game-over screen; double reload fixed ([47e07a4](https://github.com/0-vortex/returnal-save-editor/commit/47e07a401c11c9ed5c4fcb7868c612180bb9f8a6))
* **research:** arena respawn confirmed in game ([08986b2](https://github.com/0-vortex/returnal-save-editor/commit/08986b2c15dc885f0b955c9ba83ba83e56f55be2))
* **research:** base stress crashed when opened during the new cycle; 90 s wait prepared ([31bd1b5](https://github.com/0-vortex/returnal-save-editor/commit/31bd1b526a313143fcc8209b643883a995961dc0))
* **research:** biolayout format; a Theia layout as a patch pak for BC_Nightmare ([0b06cdb](https://github.com/0-vortex/returnal-save-editor/commit/0b06cdb6f40ff200c7fb3b917ae8eb593d7b0dcc))
* **research:** boot modes; UE4SS test mod for EnterBiome_Async ([b53e222](https://github.com/0-vortex/returnal-save-editor/commit/b53e222948032aa0f317fde0cfb68b13ba2558ea))
* **research:** BugItGo has no effect; try the game's TeleportToActor ([a8454e8](https://github.com/0-vortex/returnal-save-editor/commit/a8454e882daa9a0a1f1f11e67fda67ca4f92c247))
* **research:** CF installed ([d461bc4](https://github.com/0-vortex/returnal-save-editor/commit/d461bc4af8d16dfecf15ec9c4558a01254036d44))
* **research:** CF loaded a layout from another file ([906791d](https://github.com/0-vortex/returnal-save-editor/commit/906791de8738f012942392320cc6c4f44920047e))
* **research:** CL installed on a generated Overgrown Ruins layout ([85e1349](https://github.com/0-vortex/returnal-save-editor/commit/85e1349786a5d54b0033b98a8c200a096d41ee6e))
* **research:** CL needs a resumable suspended cycle ([8dc134d](https://github.com/0-vortex/returnal-save-editor/commit/8dc134d94a6404aab7209d93cd2f5e7c6398ba67))
* **research:** CL resume hangs; the game reads LayoutPath on resume ([922edbd](https://github.com/0-vortex/returnal-save-editor/commit/922edbd40584b86160ce1e23ee7f87811161207b))
* **research:** correct the platform move: it came from the suspended cycle ([a67c6a7](https://github.com/0-vortex/returnal-save-editor/commit/a67c6a79f415febf507141f6d2f553547299d48c))
* **research:** CS loaded layout 25; how the game picks a layout ([29fbd24](https://github.com/0-vortex/returnal-save-editor/commit/29fbd24a80d32fc7e1aaebfccca1ebfd1a856b77))
* **research:** cut content and CrossOver launch findings ([1ca7346](https://github.com/0-vortex/returnal-save-editor/commit/1ca734659b1ce0f617498242f2cdbcc2a74ec924))
* **research:** death to base works; stress loop waits for the new cycle ([52532d5](https://github.com/0-vortex/returnal-save-editor/commit/52532d51068584382108c717758bf66f7fbb1ff6))
* **research:** death-to-base build installed ([ce67b82](https://github.com/0-vortex/returnal-save-editor/commit/ce67b82039162c41f1b5b25ac7f47c03b0194cbb))
* **research:** debug camera and slomo do nothing in the DM boot layer ([8071952](https://github.com/0-vortex/returnal-save-editor/commit/8071952b49c6ece736adbd47474ffb666b8d0107))
* **research:** difficulty artefact commands do nothing in Helios (E06u) ([ad9f708](https://github.com/0-vortex/returnal-save-editor/commit/ad9f7081e372d183826cd47ea5f2ca2c448cb654))
* **research:** DM_Corridor_01 loads on retry; AF_Vista_06_Benchmark (E06ae) ([9ca94ca](https://github.com/0-vortex/returnal-save-editor/commit/9ca94ca5e1470bf96f8b9c2c8d18f6451fccc6d0))
* **research:** DM_Corridor_01_NeverLod loads (E06ab) ([2f5a4b3](https://github.com/0-vortex/returnal-save-editor/commit/2f5a4b3491834d420c82f744dd1ba6713ff230e8))
* **research:** DM_Corridor_02 loads as a large corridor (E06ad) ([c0e3b13](https://github.com/0-vortex/returnal-save-editor/commit/c0e3b136e61b29ac408af2d5956f297ece69b7d6))
* **research:** DM_Corridor_02_NeverLod loads, then a fall (E06ac) ([02f94ca](https://github.com/0-vortex/returnal-save-editor/commit/02f94cac49c4b744d4d48f878027f1e6dfe518c3))
* **research:** DM_Start_01_BootLayer_00 is an endless fall (E06y) ([3c2f64c](https://github.com/0-vortex/returnal-save-editor/commit/3c2f64ce7688521b1d09069d91b39f806ba6e9cd))
* **research:** DM_Start_01_BootLayer_01_Transient is a minimal square map (E06z) ([5f16cda](https://github.com/0-vortex/returnal-save-editor/commit/5f16cda58def42818a302d1da6e9a9297f4850ca))
* **research:** DM_Start_01_NeverLod is a teleporter pad and a fall (E06aa) ([6acbbdc](https://github.com/0-vortex/returnal-save-editor/commit/6acbbdc9184d8c9752d4b679425d664e4c5a2751))
* **research:** E06an layout overlay shows nothing during a run ([c091a23](https://github.com/0-vortex/returnal-save-editor/commit/c091a23d7647026833dc38a5fc01ccec84c82ee2))
* **research:** E06f does not end the Nightmare loading screen ([4b64f77](https://github.com/0-vortex/returnal-save-editor/commit/4b64f77bcd96d359a99f5e1a3fb63e272d086577))
* **research:** engine movement cheats are compiled in but have no effect ([de3eb20](https://github.com/0-vortex/returnal-save-editor/commit/de3eb20df9bbd550b2e3b6ac8c65603f53ab1af2))
* **research:** EnterBiome_Async(BC_Nightmare) succeeds from the UE4SS mod ([73c507c](https://github.com/0-vortex/returnal-save-editor/commit/73c507c5b3d95fd026a914732bd29c6d456a6786))
* **research:** exploration checklist of what is left to visit ([e9bb475](https://github.com/0-vortex/returnal-save-editor/commit/e9bb475c4147a813d344204e45d8a05aec386e1b))
* **research:** exposure bias and summoned point lights work in NM_Start ([c2e25d9](https://github.com/0-vortex/returnal-save-editor/commit/c2e25d9b25830a02929c9c2d682818ae9f46c208))
* **research:** F10 does not enable debug keys; how SKUModeOverride feeds DemoMode/KioskMode ([b54812e](https://github.com/0-vortex/returnal-save-editor/commit/b54812e19d3c5e60a2ac93e91ccc528e72a74a88))
* **research:** first Theia layout run; spawn positions; teleport tools ([a03bb90](https://github.com/0-vortex/returnal-save-editor/commit/a03bb90c953067699b01d16d2a1615c677699dd3))
* **research:** fixed death hook installed ([9d12d35](https://github.com/0-vortex/returnal-save-editor/commit/9d12d3559731885dc80bb120db88cc0b03d75a53))
* **research:** fixed theia_open installed ([9ccc0e4](https://github.com/0-vortex/returnal-save-editor/commit/9ccc0e43a8110122e3e9831c5f9b772e216618aa))
* **research:** forced seeds, generated layouts and biome starts for a new game ([f719989](https://github.com/0-vortex/returnal-save-editor/commit/f7199897ea3e1da0fcaefb286a6633a3a3675dcc))
* **research:** full switch hangs on the loading screen; theia_go prepared from the developers' TeleportToRoom ([2d4570e](https://github.com/0-vortex/returnal-save-editor/commit/2d4570e5945e1aa6f7efafd666089ddfd4166f96))
* **research:** generic level-gen tool, F10 debug-key hypothesis, link asset findings ([9210178](https://github.com/0-vortex/returnal-save-editor/commit/9210178a3be20eaad39be81ddc16e1a4eb5249e2))
* **research:** hold CB; plan a fresh-cycle layout test ([3d0a2d3](https://github.com/0-vortex/returnal-save-editor/commit/3d0a2d346ff157f72194bd03deb5da338f851171))
* **research:** Hospital_Empty bed plays a one-time cutscene ([24f4f16](https://github.com/0-vortex/returnal-save-editor/commit/24f4f162eefe05fcf52f7a936995b5c9595a5796))
* **research:** Hospital_Empty is a small room with a usable bed (E06ai) ([6f61452](https://github.com/0-vortex/returnal-save-editor/commit/6f614525977ec290253b7fb896f3cc0168b987d1))
* **research:** Hospital_Env_Proto spawns you under the floor (E06ah) ([f33c28f](https://github.com/0-vortex/returnal-save-editor/commit/f33c28fd6dcb3dfaeb87e65dc8bca2e0e6ba152f))
* **research:** Hospital_Env_TheiaRoom is a fall; skip two small proto layers ([03e9352](https://github.com/0-vortex/returnal-save-editor/commit/03e9352e3c23ef3b4909637146ce95b3603e680f))
* **research:** Hospital_Proto alone has no floor (E06ag) ([9785b68](https://github.com/0-vortex/returnal-save-editor/commit/9785b68122852a15d89180f69a14255e024db55c))
* **research:** how death ends a run; arena death hook prepared ([b485f7e](https://github.com/0-vortex/returnal-save-editor/commit/b485f7ef1a1ed08c7c729bdfeeaa7b5f983245d4))
* **research:** how the game and MegaDebug switch biomes (EnterBiome_Async) ([0e5d571](https://github.com/0-vortex/returnal-save-editor/commit/0e5d571541e39138de5bc2ca40bfd5f1ac3a4988))
* **research:** key 9 (SetLoadout -1) caused the story rewrite; avoid list ([4ed54a2](https://github.com/0-vortex/returnal-save-editor/commit/4ed54a2097f58b0b1fbec29238ec69da6f518c88))
* **research:** key 9 ran SetLoadout -1; loadout biome map, debug keys ([9ca516d](https://github.com/0-vortex/returnal-save-editor/commit/9ca516ddc11429046712b84b2f52ef72abcfb02f))
* **research:** layout forcing settings and a shipped-layout catalog plan ([e04ae4c](https://github.com/0-vortex/returnal-save-editor/commit/e04ae4ca754a4c0f7d7f8ee5b917e7c57c45fb5b))
* **research:** lighting attempts in the Nightmare maps ([9b45195](https://github.com/0-vortex/returnal-save-editor/commit/9b451954c8a4a7e6998f5acd082ed8d9bebb6b1a))
* **research:** loadout parent defaults; SetLoadout wipes story flags ([f117b94](https://github.com/0-vortex/returnal-save-editor/commit/f117b94fe712e1a46cf90bdba36bbd7a6906a75e))
* **research:** MeleeKillAdrenLevelUp is the Theia room potion; generator controls ([c7d841f](https://github.com/0-vortex/returnal-save-editor/commit/c7d841f879284837cea56d49324b3a348ec230b0))
* **research:** Nightmare Mode artefact spawns in a run, then crashes (E06u) ([b190b40](https://github.com/0-vortex/returnal-save-editor/commit/b190b405f10c6f51d28fb8575957c19d0efe32ee))
* **research:** NM_Start is only the ending's bridge set ([0fbb9dd](https://github.com/0-vortex/returnal-save-editor/commit/0fbb9dd228191ca861112f061b264248b5b1ec29))
* **research:** NM_Start plays the first ending (E06h) ([c0a476d](https://github.com/0-vortex/returnal-save-editor/commit/c0a476d0c12fc08d9fc37cf917381055a35f0a0e))
* **research:** NM_Start_BootLayer alone has no floor (E06w) ([f495d8b](https://github.com/0-vortex/returnal-save-editor/commit/f495d8bc9f36adb00a9d5efdfa44a0270ba8febf))
* **research:** NM_Start_Cine plays the Tower of Sisyphus ending (E06x) ([08b6bca](https://github.com/0-vortex/returnal-save-editor/commit/08b6bcaa60e8758ebc9ea67687d61c751451a5e6))
* **research:** NM_Theia_Cine is the bridge ending with Theia (E06v) ([0482c18](https://github.com/0-vortex/returnal-save-editor/commit/0482c180f147edf213d82216eee301d929bc2a76))
* **research:** offline layout generator runs in the shipping build (E06ak) ([aa2d858](https://github.com/0-vortex/returnal-save-editor/commit/aa2d858c72945a9f67d6c0fc7113b24253c29396))
* **research:** one-reload-per-death version installed ([50456b7](https://github.com/0-vortex/returnal-save-editor/commit/50456b72729c69c26160e23526bc0fe15d92c234))
* **research:** Oodle asset findings for cut-content questions 1-6 ([deacb23](https://github.com/0-vortex/returnal-save-editor/commit/deacb23cf206e336c1ae707e7079b0db0781795d))
* **research:** open NM_Theia_00 lacks the biome's global atmosphere level ([57a9da7](https://github.com/0-vortex/returnal-save-editor/commit/57a9da747c68ce4d2952418c2085f198b2d686f5))
* **research:** opening maps rewrote story flags in the save ([52e6dc1](https://github.com/0-vortex/returnal-save-editor/commit/52e6dc15dfdedaf9c72eade33170571352eeca43))
* **research:** R01 passed, the save's template decks pick the variant ([0f4bebf](https://github.com/0-vortex/returnal-save-editor/commit/0f4bebfaaa8e8b5bc455fa7bd48ba5ab961a84df))
* **research:** R02, resuming a cycle also pops the template decks ([9d7c408](https://github.com/0-vortex/returnal-save-editor/commit/9d7c408b439ac7a07787925911f86e0eaff0993d))
* **research:** R03 passed, decks predict the variant across runs ([095fedb](https://github.com/0-vortex/returnal-save-editor/commit/095fedb6c8b42525ccfd456e3768a513dba594d5))
* **research:** R03-1, an empty deck refills with the whole set ([c5a519a](https://github.com/0-vortex/returnal-save-editor/commit/c5a519a4b1ed9e101c6b33a4fe1b50ed579cca05))
* record that VP9 videos caused the resume hang ([35bab62](https://github.com/0-vortex/returnal-save-editor/commit/35bab62528194b7c94e7f1b8b2cd7699cd56c9c7))
* **research:** reload crash hypotheses; two-step reload and stress test prepared ([5ddf831](https://github.com/0-vortex/returnal-save-editor/commit/5ddf8318b4ec6e221cdcd4c06cf8c737e2cde9b4))
* **research:** reload crash investigation so far ([501632e](https://github.com/0-vortex/returnal-save-editor/commit/501632ee9f205dd0291131e0cd48b8e51426c518))
* **research:** reload test build installed ([18d0204](https://github.com/0-vortex/returnal-save-editor/commit/18d0204482c4fe38fc6b888278efe2f3879947e3))
* **research:** restore the header of the second results table ([0079318](https://github.com/0-vortex/returnal-save-editor/commit/0079318d6c68ea78de6f41d41fd16175a2cb441a))
* **research:** room descriptions matched in play ([17b473b](https://github.com/0-vortex/returnal-save-editor/commit/17b473b84c0fbd83eea997f4aec8b90eae1af5db))
* **research:** save restore confirmed; potion lead is MeleeKillAdrenLevelUp ([70bd839](https://github.com/0-vortex/returnal-save-editor/commit/70bd839096c83d8511320a302296aa4673d1ae63))
* **research:** shipped layout counts, the layout overlay and generator checks ([f2a5ca2](https://github.com/0-vortex/returnal-save-editor/commit/f2a5ca23d7ea2a5182f2f94a9560ed5405b0f267))
* **research:** skip benchmark layers; hospital prototypes differ from the shipped maps ([de8c05d](https://github.com/0-vortex/returnal-save-editor/commit/de8c05d9362fc50c0d7c3bbdb3c874e516de96b8))
* **research:** SpawnPlayerMetaModifier goes through the CodeName spawn RPC ([bbd6fa4](https://github.com/0-vortex/returnal-save-editor/commit/bbd6fa4fcda0efb5c987d490c2262a85b8e40a97))
* **research:** standalone TheiaFight mod written; the Theia pak stays ([273655d](https://github.com/0-vortex/returnal-save-editor/commit/273655db7ac9b4ed1dd782d03ae86f655b38c3eb))
* **research:** stress runs crashed both ways; death to base prepared ([1668f6e](https://github.com/0-vortex/returnal-save-editor/commit/1668f6e698f535b399943acd99a31d1e4f1e5677))
* **research:** stress-loop fix installed ([eae4038](https://github.com/0-vortex/returnal-save-editor/commit/eae4038552f6dfe1a62f71488971355628dc3e3f))
* **research:** TeleportToActor reaches the anchor; Theia room still absent ([0cef74f](https://github.com/0-vortex/returnal-save-editor/commit/0cef74f45f33384eb3d1d6f503b7788024f242d5))
* **research:** test and dev maps load through open (E06q-t) ([af0cb55](https://github.com/0-vortex/returnal-save-editor/commit/af0cb5514bd9b2dbd29f5a4ecef9a9d096ef5cbb))
* **research:** the Citadel tower stays active after the first visit ([e6f0383](https://github.com/0-vortex/returnal-save-editor/commit/e6f03833a179070276385446dc4d027bd97e43c9))
* **research:** the cut Theia boss fight works in game (E06e+) ([da3fb53](https://github.com/0-vortex/returnal-save-editor/commit/da3fb532d55e5f576e307bac3f8ef51f9cd05927))
* **research:** the death hook failed at start-up; fixed version prepared ([0e4bf61](https://github.com/0-vortex/returnal-save-editor/commit/0e4bf61fcb130a1adf094717d55f0874bb9bba9c))
* **research:** the Editor Level Generation tool screen (E06al) ([33fc946](https://github.com/0-vortex/returnal-save-editor/commit/33fc9463ad6683c25d50d5ddfc92db7cceb906a0))
* **research:** the lit Theia fight works opened directly from Helios ([50632a3](https://github.com/0-vortex/returnal-save-editor/commit/50632a3168515a4d05918536e90ec7ec95de91b3))
* **research:** the Nightmare biome hosts the endings; Theia needs a custom layout ([b51b980](https://github.com/0-vortex/returnal-save-editor/commit/b51b9809dde9c02bde65eba1915ce5cbe25c077f))
* **research:** the Nightmare biome is the ending stage; the fight comes through the open route ([4f2761d](https://github.com/0-vortex/returnal-save-editor/commit/4f2761d490443031944699dd27c9ef2362a4a3f6))
* **research:** the NM_Start-first recipe is not confirmed ([d30d321](https://github.com/0-vortex/returnal-save-editor/commit/d30d3211a81c28f5164798631c0c7cd45e5a38e3))
* **research:** the renamed Theia room is rebased onto the platform but never loads ([62f3637](https://github.com/0-vortex/returnal-save-editor/commit/62f36379da5395c281df8ee4cb6f804074e77464))
* the ship opens once the big dog kills you; T02 still open ([7f8d265](https://github.com/0-vortex/returnal-save-editor/commit/7f8d26556bda70d86eac1e3bb68e40fc8d3e6e89))
* **research:** the Theia boss reads no story state; test the fight without NM_Start ([d41534f](https://github.com/0-vortex/returnal-save-editor/commit/d41534f9f763746bf6a3c8c0f630fdd1145db764))
* **research:** the Theia fight plays lit with the biome's atmosphere level ([7a07ac3](https://github.com/0-vortex/returnal-save-editor/commit/7a07ac3b30e59ac7e2d00d8991d92b95909e0174))
* **research:** the Theia level loads but stays hidden ([48296a6](https://github.com/0-vortex/returnal-save-editor/commit/48296a60db3e11d6b7220326bc61532754bf9230))
* **research:** the Theia level unloaded after the fall; retry with unloading off ([55d6faf](https://github.com/0-vortex/returnal-save-editor/commit/55d6fafc842af9b13d6006d116d129390982a73d))
* **research:** the Theia map streams its own atmosphere and post-process sublevels ([9eefe8f](https://github.com/0-vortex/returnal-save-editor/commit/9eefe8f1016005a2befdd09ee6cb85c7e32e7199))
* **research:** the Theia room sits about 1 km from the anchor; biome_enter skips the start-room teleport ([af78ade](https://github.com/0-vortex/returnal-save-editor/commit/af78ade4c92cc902f6a23cf8c98836712c4a5ae0))
* **research:** Theia beaten in the respawn loop ([9b66aef](https://github.com/0-vortex/returnal-save-editor/commit/9b66aefb094e0dd1fe5f7e055794224e8236a19a))
* **research:** Theia level loads from the console but won't show; mod commands prepared ([e92b063](https://github.com/0-vortex/returnal-save-editor/commit/e92b0635d014018448858eef586053111aaae268))
* **research:** Theia map loads through the console (E06e) ([dedee06](https://github.com/0-vortex/returnal-save-editor/commit/dedee06f6cb0a9662fe6981c66fee40964daca18))
* **research:** Theia rematch crash, regen potion, difficulty artefacts ([7f8c678](https://github.com/0-vortex/returnal-save-editor/commit/7f8c6781266d919e83ff2e0b65feb33cf604662e))
* **research:** Theia retry tools installed ([563c2f5](https://github.com/0-vortex/returnal-save-editor/commit/563c2f5a42d673f3ef0b0ff53c16f54aa9c6b16e))
* **research:** Theia start-room pak installed ([2fd4bc4](https://github.com/0-vortex/returnal-save-editor/commit/2fd4bc463fe441a878e62faba1058be91c094126))
* **research:** theia_go installed ([fbc6203](https://github.com/0-vortex/returnal-save-editor/commit/fbc620328d24bd39038a52caee9526b0e3fa7743))
* **research:** theia_levels and theia_show installed ([7eeee6a](https://github.com/0-vortex/returnal-save-editor/commit/7eeee6a8e56d00d0af720088c2290268fdd07e3e))
* **research:** theia_open and theia_light installed ([b3ac69b](https://github.com/0-vortex/returnal-save-editor/commit/b3ac69b403f767b7f72166644eaa0073aeb3cfef))
* **research:** theia_open crash cause; fixed version prepared ([9696a8a](https://github.com/0-vortex/returnal-save-editor/commit/9696a8af515463f22a8bd02b4edcdb37f379346d))
* **research:** theia_open failed on an unreflected call; open by hand for now ([e5353ba](https://github.com/0-vortex/returnal-save-editor/commit/e5353ba2e9a6b3c8a040a31cb044bbc118b6b160))
* **research:** theia_tp found no Theia room; the player was 1.9 km from the biome ([19607dd](https://github.com/0-vortex/returnal-save-editor/commit/19607ddc115aeae75f752de38870d7c302d96273))
* **research:** TheiaFight 0.2.0 installed ([84c2579](https://github.com/0-vortex/returnal-save-editor/commit/84c25790d2a412cfeef2f5d83eabf1e06e31559d))
* **research:** TheiaFight death reload confirmed ([8d0e187](https://github.com/0-vortex/returnal-save-editor/commit/8d0e187186895ccfe64cf599340d2fd03400984d))
* **research:** TheiaFight package works in game ([8cd5203](https://github.com/0-vortex/returnal-save-editor/commit/8cd520385af911a44e5cc8bc6f48886799bc46c7))
* **research:** TheiaFight README lists six cut consumables seen in the arena ([91c9e88](https://github.com/0-vortex/returnal-save-editor/commit/91c9e88a1e0b0f5d2dbca364be2b34e4a56f96ea))
* **research:** TheiaFight README lists the cut consumables that drop in the arena ([4e7b5cd](https://github.com/0-vortex/returnal-save-editor/commit/4e7b5cd4ec8e62bd8783a0e849bb59bef2f0d3c9))
* **research:** TheiaFight test install ([3a5fcc6](https://github.com/0-vortex/returnal-save-editor/commit/3a5fcc65a5bdc6df0ce3cc46ecab59e9175c6a1a))
* **research:** Tower of Sisyphus rooms and boss depend on the story and seed ([51746ab](https://github.com/0-vortex/returnal-save-editor/commit/51746ab1a592e4d70351b6c37d2543e4c009f03f))
* **research:** trace the game transition screen; why the cheat switch hangs ([3fbbaaf](https://github.com/0-vortex/returnal-save-editor/commit/3fbbaaf217b139c69629cf4d0b1a57b1175a759a))
* **research:** UE4SS console works under notproton (E06a) ([6cb1d47](https://github.com/0-vortex/returnal-save-editor/commit/6cb1d47b2051500cbd2020b9219ecc5d29522826))
* **research:** undo E06m by deleting its one Engine.ini line ([4d278ed](https://github.com/0-vortex/returnal-save-editor/commit/4d278ed4662dc76ff1942d28dbcf620c485c1042))
* **research:** unlit view works with r.ForceDebugViewModes (E06m) ([582d771](https://github.com/0-vortex/returnal-save-editor/commit/582d771aabc7c52815bd97e9a25cabff3fc46d05))
* **research:** user used F10 before the Theia fight; add a harmless debug-key check ([398213f](https://github.com/0-vortex/returnal-save-editor/commit/398213f91e7c98da28da774599fc45b79514605c))
* **research:** what follows a win against Theia ([2aa8f9b](https://github.com/0-vortex/returnal-save-editor/commit/2aa8f9b70418b3ba1a62c8e4990565a7af9ed927))
* **research:** what the LevelGen layout files are and how to make or visit them ([66dcee3](https://github.com/0-vortex/returnal-save-editor/commit/66dcee3e898490cec379728e3285bfcdff560bc9))
* **research:** what the three tower co-op mods do ([a40f53d](https://github.com/0-vortex/returnal-save-editor/commit/a40f53d869031bc36a4208b673d349590af242c6))
* **research:** why the arena restart does nothing; arena reload prepared; new consumables ([d2d4d9b](https://github.com/0-vortex/returnal-save-editor/commit/d2d4d9bc761f672c989a2970e0571835101a94ee))
* **research:** with the renamed room the game moves the player to the anchor, not yet into the arena ([4ecae3c](https://github.com/0-vortex/returnal-save-editor/commit/4ecae3c083a7f3ebd3acebf228a9c88f3324f95c))
