import express from 'express'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import app from './app.js'
import { database } from './postgres.js'

if (!process.env.DATABASE_URL || !process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD)
  throw Error('Configure the PostgreSQL connection and admin settings in .env.local.')
if (!existsSync(resolve('dist/index.html'))) throw Error('Run npm run build before starting Khel.')
const port=Number(process.env.KHEL_PORT || 5174)
app.use(express.static(resolve('dist'),{index:'index.html'}))
const server=app.listen(port,'127.0.0.1',()=>console.log('Khel · http://127.0.0.1:'+port))
function stop() {
  server.close(async()=>{await database().end()})
}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)

