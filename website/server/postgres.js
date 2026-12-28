import pg from 'pg'
import { seedGames } from './seedData.js'

let pool
export function database() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5,
      connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000, statement_timeout: 10000 })
    pool.on('error', error => console.error('PostgreSQL connection lost', error.code))
  }
  return pool
}

export async function canEditCatalog() {
  const { rows } = await database().query(`
    SELECT (SELECT count(*)=5 FROM information_schema.columns
      WHERE table_schema='public' AND table_name='game'
      AND column_name IN ('native_name','artwork_key','accent_color','player_label','display_category'))
    AND bool_and(has_table_privilege(rel, 'INSERT') AND has_table_privilege(rel, 'UPDATE')
      AND has_table_privilege(rel, 'DELETE')) AS editable
    FROM unnest(ARRAY['game','game_category','game_equipment','game_region','game_alias',
      'region','category','equipment']) AS rel`)
  return rows[0].editable
}

// Keep each one-to-many relation independent to avoid a Cartesian product.
const selectGames = `
  SELECT g.game_id AS id, g.game_name AS name, g.description, g.environment AS type,
    g.origin_period AS origin, g.duration_minutes AS duration, g.min_players AS minimum,
    to_jsonb(g)->>'native_name' AS native, to_jsonb(g)->>'artwork_key' AS image,
    to_jsonb(g)->>'accent_color' AS accent, to_jsonb(g)->>'player_label' AS players,
    to_jsonb(g)->>'display_category' AS category,
    ARRAY(SELECT category_name FROM game_category JOIN category USING(category_id)
          WHERE game_id=g.game_id ORDER BY category_name) AS categories,
    ARRAY(SELECT region_name FROM vw_game_region_details WHERE game_id=g.game_id ORDER BY region_name) AS regions,
    ARRAY(SELECT alias_name FROM game_alias WHERE game_id=g.game_id ORDER BY alias_id) AS aliases,
    ARRAY(SELECT equipment_name FROM vw_game_equipment_details WHERE game_id=g.game_id ORDER BY equipment_id) AS equipment,
    ARRAY(SELECT to_jsonb(r) FROM vw_game_rules r WHERE game_id=g.game_id ORDER BY ruleset_id) AS rules,
    ARRAY(SELECT to_jsonb(s) FROM vw_game_references s WHERE game_id=g.game_id ORDER BY source_id) AS sources
  FROM game g WHERE ($1::integer IS NULL OR g.game_id=$1) ORDER BY g.game_id`

async function read(client, id) {
  const { rows } = await client.query(selectGames, [id])
  return rows.map(g => {
    const art = seedGames.find(s => s.id === g.id && s.name === g.name)
    const preferred = g.category || art?.category.replace('’', "'")
    return { ...g, region: g.regions.join(' · '), native: g.native ?? art?.native ?? '',
      accent: g.accent || art?.accent || '#2f6a54', image: g.image ?? art?.image ?? '',
      players: g.players ?? g.rules[0]?.players ?? (g.minimum ? g.minimum + '+' : ''),
      category: g.categories.includes(preferred) ? preferred : g.categories[0] || '' }
  })
}

// Only remove deselected relationships. Retain quantities, language and cultural notes.
async function syncLinks(client, id, kind, names) {
  if (!names) return
  const column = kind + '_id'
  const label = kind + '_name'
  const link = 'game_' + kind
  const region = kind === 'region'
  await client.query(`DELETE FROM ${link} l USING ${kind} k WHERE l.game_id=$1
    AND l.${column}=k.${column} AND NOT (k.${label}=ANY($2::text[]))`, [id, names])
  await client.query(`INSERT INTO ${kind} (${label}${region ? ',region_type' : ''})
    SELECT DISTINCT n${region ? ", 'Cultural Region'" : ''} FROM unnest($1::text[]) n
    WHERE NOT EXISTS (SELECT FROM ${kind} WHERE ${label}=n)
    ON CONFLICT DO NOTHING`, [names])
  await client.query(`INSERT INTO ${link} (game_id,${column}${region ? ',association_type' : ''})
    SELECT $1,${column}${region ? ", 'Website entry'" : ''} FROM ${kind}
    WHERE ${label}=ANY($2::text[]) ON CONFLICT DO NOTHING`, [id, names])
}

async function save(game, id) {
  const client = await database().connect()
  try {
    await client.query('BEGIN')
    const values = [game.name, game.description, game.type, game.category, game.native,
      game.accent, game.image, game.players]
    const result = id
      ? await client.query(`UPDATE game SET game_name=$1,description=$2,environment=$3,
          display_category=$4,native_name=COALESCE($5,native_name),accent_color=COALESCE($6,accent_color),
          artwork_key=COALESCE($7,artwork_key),player_label=COALESCE($8,player_label)
          WHERE game_id=$9 RETURNING game_id`, [...values, id])
      : await client.query(`INSERT INTO game (game_name,description,environment,display_category,
          native_name,accent_color,artwork_key,player_label)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING game_id`, values)
    if (!result.rowCount) {
      await client.query('ROLLBACK')
      return null
    }
    const key = result.rows[0].game_id
    const categories = game.categories ?? (id ? (await read(client, key))[0].categories : [])
    await syncLinks(client, key, 'category', [game.category, ...categories])
    await syncLinks(client, key, 'region', game.region === '' ? [] : game.region?.split('·').map(s => s.trim()))
    await syncLinks(client, key, 'equipment', game.equipment)
    if (game.aliases) {
      await client.query('DELETE FROM game_alias WHERE game_id=$1 AND NOT (alias_name=ANY($2::text[]))', [key, game.aliases])
      await client.query(`INSERT INTO game_alias(game_id,alias_name)
        SELECT $1,n FROM unnest($2::text[]) n WHERE NOT EXISTS
        (SELECT FROM game_alias WHERE game_id=$1 AND alias_name=n)`, [key, game.aliases])
    }
    const [saved] = await read(client, key)
    await client.query('COMMIT')
    return saved
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export const postgres = {
  async list() {
    const games = await read(database())
    // Some catalog-only logins lack access to the aggregate report.
    try {
      const { rows } = await database().query(`
        SELECT game_id, favorite_count::int AS favorites, approved_reviews::int AS reviews
        FROM vw_game_popularity`)
      const counts = new Map(rows.map(({game_id, ...totals}) => [game_id, totals]))
      return games.map(game => ({ ...game, popularity: counts.get(game.id) }))
    } catch (error) {
      if (['42501','42P01'].includes(error.code)) return games
      throw error
    }
  },
  get: async id => (await read(database(), id))[0],
  save,
  remove: async id => (await database().query('DELETE FROM game WHERE game_id=$1', [id])).rowCount
}
