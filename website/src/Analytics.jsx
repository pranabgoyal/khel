import { useState } from 'react'
import { summarize } from './metrics.js'
import { groupSizes } from './organize.js'
import { Users, MapPin, Eye, CalendarCheck } from 'lucide-react'

function Bars({rows,field,empty}) {
  const sorted = rows.filter(r=>r[field]>0).sort((a,b)=>b[field]-a[field] || a.name.localeCompare(b.name))
  if (!sorted.length) return <p className="blank">{empty}</p>
  return <div className="bars">{sorted.map(r=><div key={r.id ?? r.name}>
    <span>{r.name}</span><i><b style={{width:(100*r[field]/sorted[0][field])+'%'}}/></i><strong>{r[field]}</strong>
  </div>)}</div>
}

function today() {
  const now = new Date()
  return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
}

export default function Analytics({games, activity, save, source}) {
  const [metric,setMetric] = useState('views')
  const [choice,setChoice] = useState('')
  const [date,setDate] = useState(today)
  const [showAll,setShowAll] = useState(false)
  const {rows,regions} = summarize(games,activity)
  const game = games.find(g=>g.id===Number(choice)) || games[0]
  const totals = field => rows.reduce((sum,r)=>sum+r[field],0)
  const shared = rows.length>0 && rows.every(r=>Number.isInteger(r.favorites))
  const fields = {views:'Detail opens',sessions:'Sessions',attendance:'Attendances',
    ...(shared ? {favorites:'Member favorites'} : {}),
    ...(shared && rows.every(r=>Number.isInteger(r.reviews)) ? {reviews:'Approved reviews'} : {})}
  const field = Object.hasOwn(fields,metric) ? metric : 'views'
  const sessions = activity.sessions.map((s,i)=>({...s,i,game:games.find(g=>g.id===s.id)})).filter(s=>s.game)
  return <main className="insights">
    <div className="eyebrow">Analytics · {source}</div>
    <h1>Games in numbers</h1>
    <p>Catalog figures cover {games.length} games. Opens and completed sessions belong to this browser.</p>
    <div className="stats">{[[Eye,'Detail opens',totals('views')],[MapPin,'Regions',regions.length],
      [CalendarCheck,'Sessions',totals('sessions')],[Users,'Attendances',totals('attendance')]].map(([Icon,label,n])=>
        <div key={label}><Icon size={20}/><strong>{n}</strong>{label}</div>)}</div>
    <div className="panels">
      <section><h2>Popular games</h2>
        <select aria-label="Popularity measure" value={field} onChange={e=>setMetric(e.target.value)}>
          {Object.entries(fields).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
        <p>{['favorites','reviews'].includes(field) ? 'Database totals across member accounts. Guest bookmarks are separate.' : 'Ranked by ' + fields[field].toLowerCase() + ' on this device.'}</p>
        <Bars rows={rows} field={field} empty={field==='views' ? 'Open a game from the collection to start this chart.' : 'No records yet for this measure.'}/>
      </section>
      <section><h2>Regional distribution</h2>
        <p>Games linked to each region. A game can appear in several places.</p>
        <Bars rows={regions} field="count" empty="No regional links available."/>
      </section>
      <section><h2>Participation</h2>
        <p>Each attendance is one player at one completed session. Repeat players count again.</p>
        <Bars rows={rows} field="attendance" empty="Record a completed session to see participation by game."/>
      </section>
      <section><h2>Log a session</h2>
        <p>Record actual turnout after a game. No player names are collected.</p>
        {game && <form className="session" onSubmit={e=>{
          e.preventDefault()
          const count = Number(new FormData(e.currentTarget).get('count'))
          save({...activity,sessions:[{id:game.id,count,date}, ...activity.sessions]})
        }}>
          <label>Game<select value={game.id} onChange={e=>setChoice(e.target.value)}>{games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>Date<input type="date" required max={today()} value={date} onChange={e=>setDate(e.target.value)}/></label>
          <label>Players present<input key={game.id} name="count" type="number" min="1" max="24" required defaultValue={groupSizes(game)[0] || 2}/></label>
          <button className="primary-button">Log session</button>
        </form>}
        <div aria-live="polite">{sessions.slice(0,showAll ? sessions.length : 3).map(s=><div className="session-row" key={s.i}>
          <span>{s.game.name} · {s.date} · {s.count} present</span>
          <button onClick={()=>save({...activity,sessions:activity.sessions.filter((_,i)=>i!==s.i)})}>Remove</button>
        </div>)}</div>
        {sessions.length>3 && <button className="text-button" onClick={()=>setShowAll(!showAll)}>{showAll?'Show fewer':'All sessions'}</button>}
      </section>
    </div>
  </main>
}
