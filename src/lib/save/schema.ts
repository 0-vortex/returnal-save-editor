// The save schema that ships with the site, generated from the game DLL by
// lib/game/reflect.ts (Game data section). Regenerate it after a game update.

import { Editor, type Schema } from './editor'
import data from './schema.json'

export const SCHEMA = data as unknown as Schema
export const editor = new Editor(SCHEMA)
