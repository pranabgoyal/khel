export class InputError extends Error {}

export function gameId(value) {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) throw new InputError('Invalid game ID.')
  return Number(value)
}

const limits = { name: 100, native: 100, type: 10, category: 60, description: 20000,
  players: 80, region: 5000, accent: 7, image: 64 }
const required = ['name', 'type', 'category', 'description']

export function validateGame(body, id) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new InputError('Expected one game.')
  const game = {}
  for (const [key, value] of Object.entries(body)) {
    if (key === 'id') {
      if (id === undefined || value !== id) throw new InputError('Game IDs are assigned by the server and cannot change.')
    } else if (Object.hasOwn(limits, key)) {
      if (typeof value !== 'string' || value.includes('\0') || value.trim().length > limits[key])
        throw new InputError('Invalid ' + key + ' (maximum ' + limits[key] + ' characters).')
      game[key] = value.trim()
    } else if (['aliases', 'equipment', 'categories'].includes(key)) {
      if (!Array.isArray(value) || value.length > 100 || value.some(s =>
        typeof s !== 'string' || !s.trim() || s.includes('\0') || s.trim().length > (key === 'categories' ? 60 : 100)))
        throw new InputError('Invalid ' + key + ' list.')
      game[key] = [...new Set(value.map(s => s.trim()))]
    } else throw new InputError('Unknown game field.')
  }
  for (const field of required) if (!game[field]) throw new InputError('Please enter ' + field + '.')
  if (!['Indoor', 'Outdoor', 'Both'].includes(game.type)) throw new InputError('Invalid environment.')
  if (game.accent && !/^#[0-9a-f]{6}$/i.test(game.accent)) throw new InputError('Use a six-digit hex color.')
  if (game.image && !/^[a-z0-9_-]+$/i.test(game.image)) throw new InputError('Invalid artwork key.')
  if (game.aliases?.some(a => a.toLowerCase() === game.name.toLowerCase())) throw new InputError('An alias must differ from the game name.')
  if (game.region && game.region.split('·').some(s => !s.trim() || s.trim().length > 100)) throw new InputError('Separate regions with · and use up to 100 characters each.')
  if (game.categories) {
    game.categories = [...new Set([game.category, ...game.categories])]
    if (game.categories.length > 100) throw new InputError('Use up to 100 categories.')
  }
  return game
}
