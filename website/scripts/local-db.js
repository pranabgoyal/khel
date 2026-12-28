// Only control the explicitly configured local cluster. Never initialize or seed it.
import dotenv from 'dotenv'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'

dotenv.config({path:['.env.local','.env'],quiet:true})
const local = process.env.KHEL_LOCAL_POSTGRES === '1'
const action = process.argv[2] || 'start'
if (!local && action==='start') process.exit(0)
if (!local || process.platform!=='win32') throw Error('Local Windows database is not configured.')
const root=join(process.env.LOCALAPPDATA,'Khel')
const data=join(root,'data')
const ctl=join(root,'postgres17','bin','pg_ctl.exe')
const url=new URL(process.env.DATABASE_URL)
if (url.hostname!=='127.0.0.1' || url.port!=='5432' || url.pathname!=='/bharat_games' || url.username!=='web')
  throw Error('Expected the local Khel database. Check DATABASE_URL before starting.')
if (!existsSync(ctl) || !existsSync(join(data,'PG_VERSION')) || readFileSync(join(data,'PG_VERSION'),'utf8').trim()!=='17')
  throw Error('The saved PostgreSQL 17 cluster is missing. Restore the backup instead of reinitializing.')
const invoke = (...args) => execFileSync(ctl,['-D',data,...args],{windowsHide:true,stdio:'inherit'})
let running=true
try { execFileSync(ctl,['-D',data,'status'],{windowsHide:true,stdio:'ignore'}) }
catch(error) { if(error.status!==3)throw error; running=false }
if (action==='stop') {
  if (running) invoke('-m','fast','-w','stop')
} else if (action==='start') {
  if (!running) invoke('-l',join(root,'postgres.log'),'-o','-p 5432 -h 127.0.0.1','-w','start')
  const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000})
  try {
    await client.connect()
    const result=await client.query("SELECT current_database() AS name, count(*) AS games FROM public.game")
    await client.query('SELECT user_id FROM community.session LIMIT 0')
    console.log('Connected to '+result.rows[0].name+' · '+result.rows[0].games+' games')
  } catch(error) {
    console.error('Local database check failed:',error.code || error.name)
    process.exitCode=1
  } finally { await client.end() }
} else throw Error('Use start or stop.')

