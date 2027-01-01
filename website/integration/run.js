import { readFileSync } from 'node:fs'
import pgDriver from 'pg'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import mongoose from 'mongoose'
import { testDatabase } from '../scripts/test-db.js'
import { database } from '../server/postgres.js'
import { browserChecks } from './browser.js'

// Never take database targets or admin credentials from developer configuration.
const pg = await testDatabase()
process.env.DATABASE_URL = pg.url
process.env.ADMIN_PASSWORD = randomUUID()
process.env.SESSION_SECRET = randomUUID()
process.env.NODE_ENV = 'test'
process.env.VERCEL = '1'
const { default: app } = await import('../server/app.js')
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
let mongo
let cookie = ''
async function call(path, status = 200, method = 'GET', body) {
  const res = await fetch(base + '/api/' + path, { method, headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(body) })
  const result = await res.json()
  assert.equal(res.status, status, method + ' ' + path + ' ' + JSON.stringify(result).slice(0, 140))
  if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
  return result
}
const game = { name:'Test game', type:'Both', category:'Board Game', description:'Temporary',
  native:'Test', region:'Punjab · Karnataka', aliases:['Test alias'], equipment:['Dice'], players:'4' }
async function checkMembers(source) {
  cookie=''
  await call('community/me',401)
  const person={username:'priya',email:'priya@example.com',password:randomUUID()}
  const registered=await call('community/register',200,'POST',person)
  assert.deepEqual(registered,await call('community/me'))
  await call('community/register',409,'POST',person)
  await call('community/favorites/2147483647',404,'PUT',{saved:true})
  const firstCookie=cookie
  await call('community/me',200,'PUT',{region:'Punjab',preference:'Outdoor'})
  await call('community/favorites/1003',200,'PUT',{saved:true})
  await call('community/activity',200,'POST',{score:3,total:5})
  await call('community/activity',400,'POST',{score:6,total:5})
  const entry={game:1003,region:'Punjab',kind:'Local name',story:'Sample local name'}
  await call('community/stories',400,'POST',{...entry,reference:'invalid'})
  const author=await call('community/stories',200,'POST',entry)
  assert.equal(author.entries[0].status,'pending')
  await call('community/stories',409,'POST',entry)
  assert.deepEqual(await call('community/stories'),[])
  await call('community/queue',401)
  await call('community/logout',200,'POST',{})
  cookie=firstCookie
  await call('community/me',401)
  await call('community/login',401,'POST',{...person,password:randomUUID()})
  const second=await call('community/register',200,'POST',{...person,username:'second',email:'second@example.com'})
  assert.deepEqual(second.saved,[])
  assert.deepEqual(second.entries,[])
  assert.deepEqual(second.history,[])
  assert.equal(second.region,'')
  await call('community/queue/'+author.entries[0].id,401,'PUT',{status:'approved'})
  await call('auth/login',200,'POST',{password:process.env.ADMIN_PASSWORD})
  await call('community/queue/'+author.entries[0].id,200,'PUT',{status:'approved'})
  const [story]=await call('community/stories')
  assert.equal(story.story,entry.story)
  assert.deepEqual(Object.keys(story).sort(),['game_id','id','kind','reference','region','story'])
  await call('community/queue/'+author.entries[0].id,200,'PUT',{status:'rejected'})
  assert.deepEqual(await call('community/stories'),[])
  const account=await call('community/login',200,'POST',person)
  assert.equal(account.digest,undefined)
  assert.equal(account.salt,undefined)
  assert.equal(account.region,'Punjab')
  assert.deepEqual(account.saved,[1003])
  assert.equal(account.history[0].score,3)
  assert.equal(account.entries[0].status,'rejected')
  assert.equal(account.email,undefined)
  const byEmail=await call('community/login',200,'POST',{...person,username:person.email})
  assert.deepEqual(byEmail.saved,[1003])
  console.log(source+' accounts, isolation, favorites, quiz history and moderation passed')
}
async function crud() {
  cookie = ''
  await call('games', 401, 'POST', game)
  await call('games/1001', 401, 'DELETE')
  await call('games/1001', 401, 'PUT', game)
  await call('auth/login', 200, 'POST', { password:process.env.ADMIN_PASSWORD })
  await call('games/0', 400)
  await call('games/abc', 400)
  await call('games/2147483647', 404)
  for (const invalid of [{id:1}, {name:'  '}, {type:'unknown'}, {equipment:[2]}, {aliases:{}}, {$set:{}}, {accent:'red'}])
    await call('games', 400, 'POST', {...game, ...invalid})
  const [first, second] = await Promise.all([game, {...game,name:'Second test',region:''}].map(g => call('games', 201, 'POST', g)))
  assert.ok(first.id !== second.id && first.id > 1012)
  const path = 'games/' + first.id
  await call(path,200,'PUT',{ ...game, image:'', category:'Indoor Game', categories:['Board Game'] })
  const partial = await call(path,200,'PUT',{name:game.name, type:game.type, category:'Indoor Game',description:'Changed'})
  assert.equal(partial.native,game.native)
  assert.equal(partial.players,game.players)
  assert.equal(partial.image,'')
  assert.ok(partial.categories.includes('Indoor Game'))
  assert.deepEqual(partial.aliases,game.aliases)
  await call(path, 400, 'PUT', {...game, id: second.id})
  const updated = await call(path, 200, 'PUT', {...game, name:'Updated game', equipment:['New equipment'], aliases:[]})
  assert.equal(updated.name, 'Updated game')
  assert.deepEqual((await call(path)).equipment, ['New equipment'])
  assert.deepEqual(updated.aliases, [])
  await call(path, 200, 'DELETE')
  await call(path, 404, 'DELETE')
  await call(path, 404, 'PUT', game)
  await call('games/' + second.id, 200, 'DELETE')
  const oldAdmin=cookie
  await call('auth/logout', 200, 'POST')
  assert.equal((await call('auth/status')).authenticated, false)
  cookie=oldAdmin
  await call('community/queue',401)
  assert.equal((await call('auth/status')).authenticated, false)
  console.log('Auth, input validation, concurrent creation, updates and deletion passed')
}
try {
  // Distinct visitors behind Vercel should have independent login quotas.
  const quota = async ip => {
    const response = await fetch(base+'/api/auth/login', {
      method:'POST', headers:{'Content-Type':'application/json','X-Forwarded-For':ip,Forwarded:'for='+ip},
      body:JSON.stringify({password:'invalid'})
    })
    assert.equal(response.status,401)
    return response.headers.get('ratelimit')
  }
  assert.match(await quota('192.0.2.1'),/remaining=9/)
  assert.match(await quota('192.0.2.1'),/remaining=8/)
  assert.match(await quota('192.0.2.2'),/remaining=9/)
  const initial = await fetch(base + '/api/games')
  assert.equal(initial.headers.get('X-Catalog-Readonly'), 'true')
  assert.equal((await initial.json()).length, 12)
  await call('auth/login', 200, 'POST', { password:process.env.ADMIN_PASSWORD })
  await call('games/1001', 403, 'DELETE')
  const owner = new pgDriver.Client({ connectionString: pg.owner })
  await owner.connect()
  try {
    const migration = readFileSync('../postgresql/13_website.sql','utf8')
    await owner.query(migration)
    await owner.query(migration)
    const extension = readFileSync('../postgresql/14_community.sql','utf8')
    await owner.query(extension)
    await owner.query(extension)
  } finally {
    await owner.end()
  }
  execFileSync(process.execPath, ['scripts/check-postgres.js'])
  console.log('Original schema read-only access and repeatable migration passed')
  const games = await call('games')
  assert.equal(games.length,12)
  for (const [field,total] of Object.entries({categories:35, regions:37, sources:38, rules:12, aliases:40, equipment:23}))
    assert.equal(games.flatMap(g => g[field]).length, total, field)
  assert.ok(games.find(g => g.id === 1003).rules.length)
  await crud()
  await call('auth/login', 200, 'POST', { password:process.env.ADMIN_PASSWORD })
  const before = await call('games/1002')
  const fields = ['id','name','type','category','categories','region','aliases','equipment','native','description','players','accent','image']
  const payload = Object.fromEntries(fields.map(k => [k,before[k]]))
  const metadata = async () => Promise.all(['game_alias','game_equipment','game_region'].map(async table =>
    (await database().query('SELECT * FROM '+table+' WHERE game_id=1002 ORDER BY 2')).rows))
  const links = await metadata()
  await call('games/1002',200,'PUT',{...payload,description:'PostgreSQL persistence test'})
  const sqlRow = await database().query('SELECT description FROM game WHERE game_id=1002')
  assert.equal(sqlRow.rows[0].description, 'PostgreSQL persistence test')
  await call('games/1002',200,'PUT',payload)
  assert.deepEqual(await metadata(),links)
  await call('games/1002',409,'PUT',{ ...payload,description:'Should roll back',equipment:[],aliases:['Kabaddi'] })
  assert.deepEqual(await call('games/1002'),before)
  console.log('SQL relationships, metadata and rollback passed')
  await checkMembers('PostgreSQL')
  await browserChecks(base)
  await call('auth/login',200,'POST',{password:process.env.ADMIN_PASSWORD})
  for (const g of games) await call('games/'+g.id, 200, 'DELETE')
  assert.deepEqual(await call('games'), [])
  delete process.env.DATABASE_URL
  mongo = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongo.getUri()
  const seed = (...args) => execFileSync(process.execPath, ['scripts/seed-mongo.js', ...args])
  seed('--dry-run')
  assert.deepEqual(await call('games'), [])
  seed()
  await crud()
  await call('auth/login', 200, 'POST', { password:process.env.ADMIN_PASSWORD })
  await call('games/1001', 200, 'PUT', game)
  seed()
  assert.equal((await call('games/1001')).name, game.name)
  seed('--refresh')
  assert.equal((await call('games/1001')).name, 'Aankh Micholi')
  await mongoose.connection.db.collection('games').updateOne({id:1001},{$set:{internalNote:'private','rules.0.internalNote':'private'}})
  const hosted=await call('games')
  for(const item of [hosted[0],await call('games/1001')]) {
    assert.equal(item._id,undefined)
    assert.equal(item.internalNote,undefined)
    assert.equal(item.rules[0].internalNote,undefined)
  }
  for (const field of ['categories','regions','sources','rules','aliases','equipment'])
    assert.equal(hosted.flatMap(g=>g[field]).length,games.flatMap(g=>g[field]).length,field)
  await checkMembers('MongoDB')
  await mongoose.disconnect()
  assert.equal((await call('community/me')).region,'Punjab')
  await browserChecks(base,'MongoDB')
  console.log('MongoDB dry run, insert-only, refresh passed')
} finally {
  server.close()
  await mongoose.disconnect()
  await mongo?.stop()
  await database().end()
  pg.stop()
}
