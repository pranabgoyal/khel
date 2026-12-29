import dotenv from 'dotenv'
dotenv.config({ path: ['.env.local', '.env'] })
import app from './app.js'

const hosted = process.env.RENDER === 'true'
if (hosted && (process.env.NODE_ENV !== 'production' || !process.env.KHEL_PROXY_SECRET || !process.env.SESSION_SECRET ||
    !process.env.ADMIN_PASSWORD || !process.env.MONGODB_URI || process.env.DATABASE_URL)) {
  throw Error('Missing or conflicting hosted API settings.')
}

const port = Number(process.env.PORT || process.env.API_PORT || 3001)
const host = hosted ? '0.0.0.0' : '127.0.0.1'
app.listen(port, host, () => console.log(`Khel API listening on port ${port}`))
