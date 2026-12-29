import { useState } from 'react'
import { Monitor, Server, Database, Layers, Cloud, ArrowRight } from 'lucide-react'

const sqlSteps = [
  [Monitor,'React','Choose a game','App.jsx and catalog.js',
    'Vite builds the React client. On first load the client requests the catalog. Filters and game dialogs reuse the returned records. The live demo below calls the single-game endpoint separately.',
    "fetch('/api/games')\n  .then(response => response.json())"],
  [Server,'Express','Route the request','server/app.js and server/validate.js',
    'Express validates the ID and selects PostgreSQL when DATABASE_URL is configured. Otherwise it selects MongoDB. If loading fails, React displays the bundled archive with editing disabled.',
    "GET /api/games/:id\n  → gameId(req.params.id)\n  → store().get(id)\n  → JSON or 404"],
  [Database,'PostgreSQL','Join the catalog','postgresql/01_schema.sql, 05_views.sql, 13_website.sql and 14_community.sql',
    'The PostgreSQL design has 18 tables across two schemas. The public schema holds 14 tables and community adds 4. Game and region have a many-to-many relationship. The composite key in game_region prevents duplicate links. Independent subqueries keep multiple regions and aliases from multiplying each other.',
    'SELECT g.game_id, g.game_name,\n  ARRAY(SELECT region_name\n        FROM vw_game_region_details\n        WHERE game_id = g.game_id\n        ORDER BY region_name) AS regions\nFROM game g WHERE g.game_id = $1;'],
  [Layers,'Admin writes','Save or roll back','server/postgres.js and 04_functions_triggers.sql',
    'Express checks the administrator session and validates the submitted fields. The server uses a pooled connection and parameterized SQL. A failed edit rolls back all related changes. A trigger rejects a game name that belongs to another game as an alias.',
    'PUT /api/games/:id\n  → requireAdmin → requireEditor → validateGame\n  → BEGIN → UPDATE game → sync links\n  → COMMIT on success / ROLLBACK on error'],
  [Cloud,'Deployment','Local and hosted versions','vercel.json and api/index.js',
    'The local Express server reads the PostgreSQL coursework database. Vercel serves the public site and forwards requests to the khel service on Render. That service runs Express and stores hosted data in MongoDB Atlas. The two databases are independent.',
    'Local → Express → PostgreSQL\nHosted → Vercel → Render (khel) → Atlas\n\nLocal settings (names only)\nDATABASE_URL · ADMIN_PASSWORD · SESSION_SECRET']
]

const mongoSteps = [
  sqlSteps[0],
  [Server,'Express','Route the hosted request','api/index.js and server/app.js',
    'The browser calls the website’s API. Vercel forwards the request to the khel service on Render. Express checks the proxy key, validates the game ID and looks up the game in MongoDB Atlas.',
    'GET /api/games/:id\n  → Vercel function\n  → Render (khel) → Express\n  → mongo.get(id) → JSON or 404'],
  [Database,'MongoDB','Read a game document','server/Game.js and server/mongoStore.js',
    'Each game document holds its regions, categories, aliases, equipment, rules and sources. Mongoose looks up the indexed game ID. Member accounts and contributions live in separate collections.',
    'Game.findOne({ id }).select(publicFields).lean()'],
  [Layers,'Admin writes','Update the catalog','server/app.js and server/mongoStore.js',
    'Express checks the administrator session in Atlas and validates the submitted fields. MongoDB updates the matching game document and returns the saved record.',
    'PUT /api/games/:id\n  → requireAdmin → validateGame\n  → Game.findOneAndUpdate(...)'],
  [Cloud,'Deployment','How Khel is hosted','vercel.json and api/index.js',
    'Vercel builds the React site from GitHub. The khel service on Render runs Express in Singapore and uses a database login restricted to khel. Visitors use the Vercel link from any network. Atlas allows the service’s outbound IP ranges.',
    'GitHub (main) → Vercel build\nBrowser → Vercel /api\n  → Render (khel) → MongoDB Atlas\n  ← JSON response ← Express']
]

export default function Pipeline({games, source}) {
  const mongo = source === 'MongoDB'
  const steps = mongo ? mongoSteps : sqlSteps
  const [stage,setStage] = useState(0)
  const [selected,setSelected] = useState('')
  const [result,setResult] = useState('')
  const [busy,setBusy] = useState(false)
  const id = games.find(g=>String(g.id)===selected)?.id ?? games[0]?.id
  const [, ,title,file,body,code] = steps[stage]
  async function trace() {
    setBusy(true)
    setResult('')
    const start = performance.now()
    try {
      const response = await fetch('/api/games/'+id,{cache:'no-store'})
      if (!response.ok) throw Error('HTTP '+response.status)
      const data = await response.json()
      const backend = response.headers.get('X-Catalog-Source') || 'Unknown source'
      setResult('GET /api/games/'+id+' · HTTP '+response.status+' · '+backend+' · '+Math.round(performance.now()-start)+' ms\n'+
        JSON.stringify({id:data.id,name:data.name,type:data.type,regions:data.regions ?? data.region,aliases:data.aliases},null,2))
    } catch (error) {
      setResult('Read failed. '+error.message)
    } finally { setBusy(false) }
  }
  return <main className="insights pipeline">
    <div className="eyebrow">Database pipeline · {source}</div>
    <h1>How Khel works</h1>
    <p>{mongo ? 'MongoDB stores the website data as documents. The PostgreSQL coursework design below has 18 tables.' : 'The PostgreSQL design uses 18 tables, 90 columns and 20 foreign keys. Select a stage to follow a game request.'}</p>
    <div className="flow" aria-label={mongo ? 'MongoDB read path' : 'PostgreSQL read path'}>
      <span>React</span><ArrowRight/>
      {mongo ? <><span>Vercel /api</span><ArrowRight/><span>Render (khel)</span><ArrowRight/><span>Express</span><ArrowRight/><span>MongoDB Atlas</span></>
        : <><span>HTTP GET</span><ArrowRight/><span>Express</span><ArrowRight/><span>SQL via pg</span><ArrowRight/><span>PostgreSQL</span></>}
    </div>
    <p className="return-path">Return path · {mongo ? 'Atlas document → Express → Vercel → React game cards' : 'Rows → Express JSON response → React game cards'}</p>
    <div className="stages">{steps.map(([Icon,label],i)=><button key={label} aria-pressed={i===stage} onClick={()=>setStage(i)}>
      <Icon size={23}/><small>0{i+1}</small>{label}
    </button>)}</div>
    <section className="stage-body">
      <div aria-live="polite"><h2>{title}</h2><p>{body}</p><small>{file}</small>
        <button className="text-button" onClick={()=>setStage((stage+1)%steps.length)}>{stage===4?'Start again':'Next stage'} <ArrowRight size={16}/></button>
      </div>
      <div><small>Illustrative {stage===2?(mongo?'Mongoose':'SQL'):'flow'}</small><pre>{code}</pre></div>
    </section>
    <section className="live">
      <div><h2>Run a live read</h2>
        <p>Request one record without changing it. The sample shows selected fields and total round-trip time.</p>
        {id ? <><select aria-label="Demo game" disabled={busy} value={id} onChange={e=>{setSelected(e.target.value);setResult('')}}>
          {games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <button className="primary-button" disabled={busy} onClick={trace}>{busy?'Reading…':'Run request'}</button></> : 'No games available.'}
      </div>
      <pre aria-live="polite">{result || (id ? 'Ready · GET /api/games/'+id : 'No selection')}</pre>
    </section>
    <section className="schema">
      <h2>PostgreSQL design · 18 tables</h2>
      <p>The project scripts define 14 public tables and 4 community tables. The live request above identifies the connected database.</p>
      <div className="relations" aria-label="Game to region relationship">
        <div><strong>game</strong><code>PK game_id</code><code>game_name</code></div>
        <span>1 → many</span>
        <div><strong>game_region</strong><code>FK game_id</code><code>FK region_id</code><small>Both IDs form the primary key</small></div>
        <span>many ← 1</span>
        <div><strong>region</strong><code>PK region_id</code><code>region_name</code></div>
      </div>
      <p>A primary key (PK) identifies a row. Each foreign key (FK) points to a parent record. A game can link to many regions and a region to many games.</p>
      {[
        ['Public schema · 14 of 18 tables','game, app_user, category, region, equipment and source hold core records. game_category, game_region, game_equipment and game_source link them. game_alias, ruleset, favorite and review capture names, rules and activity. Deleting a game cascades to dependent rows.'],
        ['Indexes and constraints','03_indexes.sql adds idx_game_region_region for region lookups. A unique game name and checks on environment and player counts protect data integrity.'],
        ['11 views · Reports','vw_game_rules and vw_game_references supply the detail dialog. vw_game_popularity aggregates database favorites and approved reviews. The dashboard groups regional links in React. Attendance logs and guest bookmarks stay in the browser. Signed-in bookmarks sync to the database.'],
        ['6 triggers · Procedures and roles','04_functions_triggers.sql includes review moderation and ruleset verification. The SQL project also supplies sp_add_game. The website uses its own transaction for catalog edits. 06_security.sql defines four roles, including bharat_editor.'],
        ['Community schema · 4 of 18 tables','14_community.sql adds four tables in the community schema named session, profile, activity and contribution. Password verification uses fn_verify_login. Favorites still use the original favorite table. Guest saves and planner names stay in the browser.'],
        ['Validation and attendance','07_validate_data.sql checks the seeded database and 10_constraint_trigger_tests.sql tests integrity and permissions. A future shared attendance table could store session date, game ID and attendance with a foreign key to game.']
      ].map(([label,text])=><details key={label}><summary>{label}</summary><p>{text}</p></details>)}
    </section>
  </main>
}
