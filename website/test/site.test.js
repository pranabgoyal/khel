import handler from '../api/index.js'
import { requestBackend } from '../server/upstream.js'
import { summarize } from '../src/metrics.js'
import { groupSizes, arrange, invitation, calendar } from '../src/organize.js'
import { roll, newPits, sow, playable, places } from '../src/play.js'
import { access } from 'node:fs/promises'
import { artKey, guideFor, fitsGroup, makeQuiz } from '../src/discovery.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import app from '../server/app.js'
import { filterGames, fetchCatalog } from '../src/catalog.js'
import { seedGames } from '../server/seedData.js'

test('read-only catalog keeps all rules and sources without member records', () => {
  assert.equal(seedGames.length,12)
  assert.equal(seedGames.flatMap(game=>game.rules).length,12)
  assert.equal(seedGames.flatMap(game=>game.sources).length,38)
  assert.ok(seedGames.every(game=>!game.popularity && !game.members))
})

test('an empty live collection stays empty', async () => {
  const result = await fetchCatalog(seedGames, undefined, async () => Response.json([]))
  assert.deepEqual(result, { games: [], offline: false, readOnly: false, source: 'Live' })
})

test('failed or malformed responses use the labeled fallback', async () => {
  for (const request of [async () => Response.error(), async () => Response.json({}), async () => { throw Error() }]) {
    assert.deepEqual(await fetchCatalog(seedGames, undefined, request), { games: seedGames, offline: true })
  }
})

test('saved games combine with trimmed alias and environment filters', () => {
  const game = { type: 'Both', aliases: ['Seven Stones'], id: 1 }
  for (const category of ['Indoor', 'Outdoor']) {
    assert.deepEqual(filterGames([game], ' stones ', category, [1]), [game])
    assert.deepEqual(filterGames([game], '', category, []), [])
  }
})

test('admin sessions require configuration and expire on the server', async t => {
  // Unit tests must never open the caller's configured Atlas database.
  const mongo = process.env.MONGODB_URI
  delete process.env.MONGODB_URI
  t.after(() => { if (mongo) process.env.MONGODB_URI = mongo })
  process.env.ADMIN_PASSWORD = randomUUID()
  delete process.env.SESSION_SECRET
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/api/auth/'
  const login = password => fetch(url + 'login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password })
  })
  const status = async cookie => (await fetch(url + 'status', { headers: { cookie } })).json()
  assert.equal((await login(process.env.ADMIN_PASSWORD)).status, 503)
  process.env.SESSION_SECRET = randomUUID()
  assert.equal((await login({})).status, 400)
  assert.equal((await login('wrong')).status, 401)
  const response = await login(process.env.ADMIN_PASSWORD)
  assert.equal(response.headers.get('cache-control'),'no-store')
  assert.match(response.headers.get('set-cookie'),/HttpOnly/i)
  assert.equal((await login(null)).status,400)
  const cookie = response.headers.get('set-cookie').split(';')[0]
  assert.equal((await status(cookie)).authenticated, true)
  assert.equal((await status(cookie + '.extra')).authenticated, false)
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  for (const site of ['cross-site','same-site']) {
    const result=await fetch(url+'logout',{method:'POST',headers:{cookie,'Sec-Fetch-Site':site}})
    assert.equal(result.status,403)
  }
  assert.equal((await status(cookie)).authenticated,true)
  const second=(await login(process.env.ADMIN_PASSWORD)).headers.get('set-cookie').split(';')[0]
  assert.notEqual(cookie,second)
  assert.equal((await fetch(url+'logout',{method:'POST',headers:{cookie}})).status,200)
  assert.equal((await status(cookie)).authenticated,false)
  assert.equal((await status(second)).authenticated,true)
  const future=Date.now()+43200001
  t.mock.method(Date,'now',()=>future)
  assert.equal((await status(second)).authenticated,false)
})

test('an unconfigured Vercel deployment cannot serve the backend directly', async t => {
  const keys=['KHEL_API_ORIGIN','KHEL_PROXY_SECRET']
  for (const key of keys) {
    const value=process.env[key]
    delete process.env[key]
    t.after(()=>{ if (value!==undefined) process.env[key]=value })
  }
  let status
  const result=await handler({url:'/api/health'},{
    setHeader(){},status(code){status=code;return this},json(body){return body}
  })
  assert.equal(status,503)
  assert.equal(result.error,'API not configured.')
})

test('the hosted API rejects direct access and keeps its health check public', async t => {
  const secret=randomUUID()
  const previous=process.env.KHEL_PROXY_SECRET
  process.env.KHEL_PROXY_SECRET=secret
  const server=app.listen(0,'127.0.0.1')
  t.after(()=>{
    server.close()
    if(previous===undefined) delete process.env.KHEL_PROXY_SECRET
    else process.env.KHEL_PROXY_SECRET=previous
  })
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+'/api/'
  const headers={'x-khel-client':'192.0.2.10','x-khel-proxy':secret}
  assert.equal((await fetch(url+'health')).status,200)
  assert.equal((await fetch(url+'games')).status,403)
  assert.equal((await fetch(url+'auth/status',{headers:{...headers,'x-khel-proxy':randomUUID()}})).status,403)
  assert.equal((await fetch(url+'auth/status',{headers:{...headers,'x-khel-client':'invalid'}})).status,400)
  assert.equal((await fetch(url+'auth/status',{headers})).status,200)
})

test('every seed game has local artwork and a unique direct video', async () => {
  const keys = new Set(seedGames.map(artKey))
  assert.equal(keys.size, 12)
  for (const key of keys) await access('public/games/' + key + '.webp')
  const guides = seedGames.map(guideFor)
  assert.equal(new Set(guides.map(g => g.url)).size, 12)
  for (const guide of guides) assert.match(guide.url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/)
  assert.equal(artKey({image:'constructor'}), null)
  assert.equal(guideFor({id:1001,name:'A different game'}), undefined)
})

test('quiz has one correct choice in each round and handles small catalogs', () => {
  const rounds = makeQuiz(seedGames)
  assert.equal(new Set(rounds.map(r => r.game.id)).size, 5)
  for (const round of rounds) {
    assert.equal(new Set(round.options).size, 4)
    assert.equal(round.options.filter(g => g === round.game).length, 1)
  }
  assert.equal(makeQuiz(seedGames.slice(0, 2)).length, 2)
  assert.deepEqual(makeQuiz(seedGames.slice(0, 1)), [])
})

test('player filters respect ranges, minimums, exact and unspecified counts', () => {
  for (const [players, size, result] of [['2–4',4,true],['2-4',5,false],['6+',8,true],['6+',5,false],
    ['14',14,true],['14',12,false],['Not specified',3,false],['Not specified','',true]])
    assert.equal(fitsGroup({players},size),result)
})

test('Moksha handles ladders, snakes, exact wins and overshoot', () => {
  const move = (start, die) => roll({turn:0,positions:[start,10]},die)
  assert.deepEqual(move(0,3).positions,[22,10])
  assert.deepEqual(move(14,3).positions,[7,10])
  assert.equal(move(99,2).positions[0],99)
  const end = move(99,1)
  assert.deepEqual(end.positions,[100,10])
  assert.equal(roll(end,2), end)
})

test('Pallankuzhi enforces turns and conserves all 84 seeds through settlement', () => {
  const first = newPits()
  assert.equal(sow(first,7),first)
  const capture = newPits()
  capture.pits[7] = 0
  capture.pits[9] += 6
  assert.equal(sow(capture,0).scores[0],6)
  for (let n=0; n<40; n++) {
    let state = first
    for(let i=0;i<14 && !state.done;i++){
      const options = state.pits.flatMap((v,k) => v && Math.floor(k/7) === state.turn ? [k] : [])
      state = sow(state, options[(i+n)%options.length])
      assert.equal([...state.scores,...state.pits].reduce((a,b)=>a+b),84)
    }
    assert.equal(state.done,true)
    assert.equal(state.scores[0]+state.scores[1],84)
  }
})

test('region labels and game identities use active catalog records', () => {
  assert.deepEqual(places({region:'Delhi · Punjab'}), ['Delhi','Punjab'])
  assert.deepEqual(places({regions:['Dadra and Nagar Haveli (source-era region)']}),['Dadra and Nagar Haveli'])
  assert.equal(seedGames.filter(playable).length,3)
  assert.equal(playable({id:1005,name:'Another game'}),false)
})

test('planner respects catalog counts, team sizes and turn order', () => {
  assert.deepEqual(groupSizes({players:'14'}),[14])
  assert.deepEqual(groupSizes({players:'2–4'}),[2,3,4])
  assert.equal(groupSizes({players:'6+'}).at(-1),24)
  const names = ['Asha','Dev','Rita','Mayur','Manisha']
  const lineup = arrange(names,5,true,()=>0)
  for(const name of names) assert.equal(lineup.split(name).length,2)
  assert.match(lineup,/Team A · .*\nTeam B · /)
  assert.match(arrange([],2,false),/Player \d → Player \d/)
})

test('calendar converts local time to UTC and escapes and folds Unicode', () => {
  const time = '2035-04-15T16:00'
  const game = seedGames[4]
  const venue = 'School, मैदान; East'
  const message = invitation(game,6,time,30,venue,'')
  assert.ok(message.includes(game.equipment[0]))
  const file = calendar(game,time,30,venue,message)
  assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line)<=75))
  assert.ok(file.includes('LOCATION:School\\, मैदान\\; East'))
  const utc = ms => new Date(new Date(time).getTime()+ms).toISOString().replace(/[-:]/g,'').replace('.000','')
  assert.ok(file.includes('DTSTART:'+utc(0)))
  assert.ok(file.includes('DTEND:'+utc(1800000)))
})

test('analytics counts attendances, filters deleted games and deduplicates links', () => {
  const report = summarize([{id:1, name:'Test', regions:['Punjab','Punjab','Delhi']}],
    {views:{1:4}, sessions:[{id:1,count:2},{id:1,count:3},{id:2,count:4}]})
  assert.equal(report.rows[0].attendance,5)
  assert.equal(report.rows[0].sessions,2)
  assert.equal(report.rows[0].views,4)
  assert.deepEqual(report.regions.map(r=>r.count),[1,1])
})

test('catalog rejects malformed records and duplicate IDs before rendering', async () => {
  const game = seedGames[0]
  for (const bad of [[null], [game,game], [{...game,equipment:4}], [{...game,rules:[null]}]]) {
    const failed = await fetchCatalog(seedGames,undefined,async () => Response.json(bad))
    assert.equal(failed.offline,true)
  }
  const good = await fetchCatalog(seedGames,undefined,async () => Response.json(seedGames))
  assert.equal(good.offline,false)
})

test('guest checks need no backend and cookies cannot grant access at the gateway', async t => {
  for (const [key,value] of Object.entries({KHEL_API_ORIGIN:'https://example.onrender.com',KHEL_PROXY_SECRET:randomUUID()})) {
    const old=process.env[key]
    process.env[key]=value
    t.after(()=>{ if(old===undefined) delete process.env[key];else process.env[key]=old })
  }
  let calls=0
  t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({error:'Sign in to continue.'},{status:401})})
  async function check(url,cookie='') {
    const req={method:'GET',url,headers:{cookie,'x-vercel-forwarded-for':'192.0.2.1'}}
    const res={setHeader(){},status(n){this.statusCode=n;return this},json(data){this.body=data},end(){}}
    await handler(req,res)
    return res
  }
  assert.equal((await check('/api/community/me')).statusCode,401)
  assert.equal((await check('/api/auth/status')).body.authenticated,false)
  assert.equal(calls,0)
  assert.equal((await check('/api/community/me','khel_admin=other; khel_member=token')).statusCode,401)
  assert.equal(calls,1)
})

test('the gateway retries startup pages only for reads, never for writes or API errors', async () => {
  let calls = 0
  const start = async () => {
    calls++
    if (calls===1) throw new TypeError('Connection closed')
    if (calls===2) return new Response('<html>Starting</html>',{status:503})
    return Response.json({ok:true})
  }
  const skipDelay = async () => {}
  assert.equal((await requestBackend('test',{method:'GET'},start,skipDelay)).status,200)
  assert.equal(calls,3)
  for (const method of ['POST','PUT','DELETE']) {
    calls=0
    await assert.rejects(requestBackend('test',{method},start,skipDelay))
    assert.equal(calls,1)
  }
  calls=0
  const failure=await requestBackend('test',{method:'GET'},async()=>{
    calls++
    return Response.json({error:'Database unavailable'},{status:503})
  },skipDelay)
  assert.equal(failure.status,503)
  assert.equal(calls,1)
})
