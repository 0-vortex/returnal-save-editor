# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**returnal-save-editor**: a browser-only Returnal save editor. The target is a full-unlock save with the pre-order suit on PS5; the PC build (Steam through notproton/CrossOver on macOS) is the testbed. Statically prerendered TanStack Start app on GitHub Pages, set up like perfect-dmj.

## Repository

- **Stack**: TanStack Start (React 19) + Tailwind CSS v4 (theme and utilities, no preflight) + TypeScript + Vite
- **Dev**: `npm run dev` (port 3000) · `npm run build` · `npm run preview`
- **Hosting**: GitHub Pages; `release.yml` (semantic release) calls `deploy.yml` (peaceiris → `gh-pages`)
- **Build output**: `dist/client/`; `BASE_PATH=/returnal-save-editor/` while there is no custom domain

## Layout

- `src/lib/save/`: save format and editing. Keep it free of Node and DOM-only APIs beyond `Uint8Array`/`DataView`.
- `src/lib/game/`: `reflect.ts` (DLL → schema) and `pak.ts` (pak index over a File/Blob).
- `src/lib/workspace.tsx`: the uploaded save, edits, history (uploads and downloads) and baseline. `download.ts` hands files to the browser, `idb.ts` is IndexedDB, `store.ts` is `usePersisted` (localStorage, read after mount).
- `src/content/experiments.ts`: the experiment recipes. `src/content/facts.ts`: claims with confidence and sources.
- `saves/`: the user's own save files for local testing. Git-ignored; never commit it.

## Save format facts

- UE 4.25 GVAS with magic `SAVE`. `SaveProfile.sav` is `TouristSaveGame` (progress and settings), `.susres.sav` is the suspended cycle, `.susresvalid.sav` is its validity.
- Delta-serialized: fields equal to their defaults are absent. Create them with `Editor.ensure` so the tag layout matches the schema.
- FNames compare case-insensitively. Class references are tagged `ObjectProperty`. Enums are stored as `"EType::Value"`. C++ struct GUIDs are zero.
- Pak entries are zlib (stored as compression type 2) or Oodle Leviathan (`0x8C0C`). Oodle cannot be decoded in the site.

## Conventions

- The site reads uploads and offers downloads, nothing else. It never reaches into the user's game folder, and it doesn't tell people what to do with their files.
- Every capability is a single-change experiment from the pinned baseline. Rely on it only once the user confirms it in game.
- Ask the user how the game plays (story gates, where things unlock, how to reach a test spot) instead of inferring it from save data. They know Returnal in depth.
- Reverse engineering (reading the game's binaries, Blueprints and assets) happens only in the reverse-engineering session, never as background jobs in other sessions. Its findings live in `research/reverse-engineering/README.md` in one format: id, question, answer, evidence, method, status (`hypothesis`, `read in code`, `confirmed in game` or `refuted`), how to reproduce, date. Only `confirmed in game` findings go into the editor. Prefer the game's own functions and console variables; where a mod is needed, keep it a minimal, versioned UE4SS plugin with exact install steps, so play is reproducible on other machines.
- The user's in-game testing is only for what reading the code can't predict, or to confirm a reading in real life. Read what a button, setting or launch option does first, then ask for the fewest launches that settle what is left, each with the reason it needs a person. Never plan a series that clicks through every button or option to see what happens. When a reading is cut short or queued behind other work, say so in the report; don't call it done.
- Names not confirmed by a save the game wrote are labelled as candidates. Facts carry a confidence and a source link.
- Never edit `Stats`, challenge submissions or achievements. Changes inside `SocialPlayerState` are tested with Steam offline.
- Format changes must keep the baseline saves byte-exact. The Your save table shows this for any loaded file.
- After a game update, rebuild the schema in Game data, and replace `src/lib/save/schema.json` if it differs.
