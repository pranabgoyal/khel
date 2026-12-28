export function filterGames(games, query, category, savedIds) {
  const term = query.trim().toLowerCase()
  return games.filter(game => {
    if (savedIds && !savedIds.includes(game.id)) return false
    const matches = category === 'All Games' || game.type === category ||
      game.categories?.includes(category) || game.category === category || (game.type === 'Both' && ['Indoor', 'Outdoor'].includes(category))
    const fields = [game.name, game.native, game.region, game.description, game.category, ...(game.categories || []),
      ...(game.aliases || []), ...(game.equipment || [])]
    return matches && fields.join(' ').toLowerCase().includes(term)
  })
}

export const storageKey = 'khel.saved.v1'

export function readSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey))
    return Array.isArray(ids) ? [...new Set(ids.filter(Number.isSafeInteger))] : []
  } catch {
    return []
  }
}

function validRecord(game) {
  const text = value => typeof value === 'string'
  if (!game || !Number.isSafeInteger(game.id) || game.id < 1 || !text(game.name) || !game.name.trim()) return false
  if (!['Indoor','Outdoor','Both'].includes(game.type)) return false
  for (const key of ['players','category','description','native','region','accent','image','origin']) {
    if (game[key] != null && !text(game[key])) return false
  }
  for (const key of ['aliases','equipment','categories','regions']) {
    if (game[key] != null && (!Array.isArray(game[key]) || !game[key].every(text))) return false
  }
  for (const key of ['rules','sources']) {
    if (game[key] != null && (!Array.isArray(game[key]) || !game[key].every(row =>
      row && typeof row === 'object' && Object.values(row).every(value => value === null || typeof value !== 'object')))) return false
  }
  return game.duration == null || Number.isFinite(game.duration)
}

export async function fetchCatalog(fallback, signal, request = fetch) {
  try {
    const response = await request('/api/games', { signal })
    if (!response.ok) throw new Error('Catalog unavailable')
    const games = await response.json()
    if (!Array.isArray(games) || !games.every(validRecord) || new Set(games.map(g => g.id)).size !== games.length)
      throw new Error('Invalid catalog')
    return { games, offline: false, readOnly: response.headers.get('X-Catalog-Readonly') === 'true', source: response.headers.get('X-Catalog-Source') || 'Live' }
  } catch {
    return { games: fallback, offline: true }
  }
}
