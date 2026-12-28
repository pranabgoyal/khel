import dotenv from 'dotenv'
import { database, postgres, canEditCatalog } from '../server/postgres.js'

dotenv.config({ path: ['.env.local', '.env'], quiet: true })
if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL in website/.env.local to check PostgreSQL.')
  process.exitCode = 1
} else {
  try {
    const games = await postgres.list()
    const editable = await canEditCatalog()
    console.log('Connected to PostgreSQL. Games:', games.length)
    console.log('Rules:', games.flatMap(g => g.rules).length, 'Sources:', games.flatMap(g => g.sources).length)
    console.log(editable ? 'Editor schema and permissions available.' : 'Read only. Check 13_website.sql and editor grants.')
    const tables = await database().query(`SELECT count(*)::int AS n FROM information_schema.tables
      WHERE table_schema='community' AND table_name IN ('session','activity','profile','contribution')`)
    console.log(tables.rows[0].n===4 ? 'Community tables visible.' : 'For player profiles, check 14_community.sql and grants.')
    if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET) console.log('Admin login is not configured.')
  } catch (error) {
    console.error('PostgreSQL check failed:', error.code || error.name, 'Check server, login and project schema.')
    process.exitCode = 1
  } finally {
    await database().end()
  }
}
