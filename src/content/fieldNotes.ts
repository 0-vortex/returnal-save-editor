/** Notes shown next to a field in the editor: what trying it in game showed. */
const NOTES: Record<string, string> = {
  'TouristSaveGame.FOVModifier':
    'Tried in game (T01b): values above 15 widen the view and survive restarts, until Settings › Graphics is opened. That screen puts FOV back to 15 and the game saves it.',
  'TouristSaveGame.bStartOnline':
    'Tried in game (T09): the game keeps 0 and plays disconnected, but the settings still show Start Online as on.',
}

const BY_KEY = new Map(Object.entries(NOTES).map(([k, v]) => [k.toLowerCase(), v]))

export const fieldNote = (owner: string | undefined, name: string): string | undefined =>
  owner ? BY_KEY.get(`${owner}.${name}`.toLowerCase()) : undefined
