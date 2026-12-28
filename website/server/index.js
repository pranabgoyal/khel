import dotenv from 'dotenv'
dotenv.config({ path: ['.env.local', '.env'] })
import app from './app.js'

const port = Number(process.env.API_PORT || 3001)
app.listen(port, () => console.log(`Khel API listening on http://localhost:${port}`))
