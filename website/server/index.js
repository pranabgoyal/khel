import dotenv from 'dotenv'
dotenv.config({ path: ['.env.local', '.env'] })
import app from './app.js'

if (process.env.RENDER === 'true' && (!process.env.KHEL_PROXY_SECRET || !process.env.SESSION_SECRET ||
    !process.env.ADMIN_PASSWORD || !process.env.MONGODB_URI || process.env.DATABASE_URL)) {
  throw Error('Missing or conflicting hosted API settings.')
}

const port = Number(process.env.PORT || process.env.API_PORT || 3001)
app.listen(port, () => console.log(`Khel API listening on http://localhost:${port}`))
