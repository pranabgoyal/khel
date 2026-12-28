// Start a separate local demonstration without reading a live database URL.
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import pg from 'pg'
import express from 'express'
import { testDatabase } from './test-db.js'
import { database } from '../server/postgres.js'

const cluster = await testDatabase()
const port = Number(process.env.DEMO_PORT || 5175)
try {
  const db = new pg.Client({connectionString:cluster.owner})
  await db.connect()
  try {
    for (const file of ['13_website.sql','14_community.sql'])
      await db.query(readFileSync('../postgresql/'+file,'utf8'))
  } finally { await db.end() }
  process.env.DATABASE_URL = cluster.url
  process.env.ADMIN_PASSWORD = randomBytes(12).toString('hex')
  process.env.SESSION_SECRET = randomBytes(32).toString('hex')
  process.env.NODE_ENV = 'development'
  const {default:app}=await import('../server/app.js')
  app.use(express.static('dist'))
  const server=app.listen(port,'127.0.0.1',()=>{
    console.log('Temporary Khel preview http://127.0.0.1:'+port)
    console.log('Temporary admin password',process.env.ADMIN_PASSWORD)
  })
  server.on('error',err=>{cluster.stop();throw err})
  let stopping=false
  function stop(){
    if(stopping)return
    stopping=true
    server.close(async()=>{await database().end();cluster.stop()})
  }
  process.on('SIGTERM',stop)
  process.on('SIGINT',stop)
} catch(error) {cluster.stop();throw error}
