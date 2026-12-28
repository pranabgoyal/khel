import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import pg from 'pg'

export async function freePort() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  server.close()
  return port
}

export async function testDatabase() {
  const dir = mkdtempSync(join(tmpdir(), 'khel-test-'))
  const bin = process.env.PG_BIN || (process.platform === 'win32'
    ? resolve('node_modules/@embedded-postgres/windows-x64/native/bin') : '')
  const password = randomUUID()
  const port = await freePort()
  const pw = join(dir, 'password')
  const data = join(dir, 'data')
  const log = join(dir, 'pg.log')
  const command = (name, ...args) => execFileSync(join(bin, name), args, { stdio: ['ignore', 'ignore', 'inherit'] })
  writeFileSync(pw, password, { mode: 0o600 })
  let running = false
  function stop() {
    if (running) command('pg_ctl', '-D', data, '-m', 'fast', '-w', 'stop')
    rmSync(dir, { recursive: true, force: true })
  }
  try {
    command('initdb', '-D', data, '-U', 'postgres', '-A', 'scram-sha-256', '--pwfile=' + pw, '--locale=C', '-E', 'UTF8')
    command('pg_ctl', '-D', data, '-l', log, '-o', '-p ' + port + ' -h 127.0.0.1', '-w', 'start')
    running = true
    const url = 'postgresql://postgres:' + password + '@127.0.0.1:' + port + '/postgres'
    const client = new pg.Client({ connectionString: url })
    await client.connect()
    try {
      // CREATE DATABASE has to run outside a transaction. This client always
      // points to the disposable cluster initialized in this function.
      const setup = readFileSync('../postgresql/00_create_database.sql','utf8').replace(/^--.*$/gm,'')
      for (const sql of setup.split(';').filter(s => s.trim())) await client.query(sql)
      const bundled = new pg.Client({ connectionString: url.replace(/\/postgres$/, '/bharat_games') })
      await bundled.connect()
      try {
        const results = await bundled.query(readFileSync('../postgresql/bharat_games_full.sql','utf8'))
        const checks = results.at(-1).rows
        assert.equal(checks.length,23)
        assert.deepEqual(checks.filter(row => row.result !== 'PASS'),[])
        console.log('Database creation and one-file build passed all 23 checks')
      } finally {
        await bundled.end()
      }
      for (const n of ['01','02','03','04','05','06','07','10']) {
        const file = readdirSync('../postgresql').find(f => f.startsWith(n + '_'))
        const result = await client.query(readFileSync('../postgresql/' + file, 'utf8'))
        if (['07','10'].includes(n)) {
          const rows = (Array.isArray(result) ? result.at(-1) : result).rows
          assert.equal(rows.length, n === '07' ? 23 : 40)
          assert.deepEqual(rows.filter(r => r.result !== 'PASS'), [])
          console.log(file, rows.length, 'passed')
        }
      }
      const runScript = name => client.query(readFileSync('../postgresql/' + name, 'utf8'))
      await runScript('08_queries.sql')
      await runScript('09_dml_transactions_demo.sql')
      const sentinel = await client.query("SELECT fn_register_user('test_user_other','other@example.com',$1) AS id", [randomUUID()])
      const id = sentinel.rows[0].id
      await client.query("INSERT INTO review(user_id,game_id,rating,review_text) VALUES($1,1003,4,'[TEST] Independent record')", [id])
      for (let n=0;n<2;n++) {
        await runScript('11_test_activity.sql')
        const report = await client.query('SELECT approved_reviews::int AS reviews,favorite_count::int AS favorites FROM vw_game_popularity WHERE game_id=1003')
        assert.deepEqual(report.rows,[{reviews:3,favorites:3}])
      }
      await runScript('12_remove_test_activity.sql')
      const left = await client.query('SELECT user_id,status FROM review')
      assert.deepEqual(left.rows,[{user_id:id,status:'pending'}])
      await client.query('DELETE FROM app_user WHERE user_id=$1',[id])
      const checks = await runScript('07_validate_data.sql')
      assert.ok((Array.isArray(checks) ? checks.at(-1) : checks).rows.every(row=>row.result==='PASS'))
      console.log('Queries, transaction demos, scoped demo cleanup and revalidation passed')
      await client.query("CREATE ROLE web LOGIN IN ROLE bharat_editor PASSWORD '" + password + "'")
    } finally {
      await client.end()
    }
    return { stop, owner: url, url: url.replace('postgres:', 'web:') }
  } catch (error) {
    if (!running) console.error('PostgreSQL test startup failed in', dir)
    stop()
    throw error
  }
}
