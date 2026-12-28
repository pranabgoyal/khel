import { useState } from 'react'
import { CalendarPlus, Copy, Shuffle } from 'lucide-react'
import { Dialog } from './Discovery.jsx'
import { groupSizes, arrange, invitation, calendar } from './organize.js'

export default function Planner({game,onClose}) {
  const sizes = groupSizes(game)
  const [count,setCount] = useState(sizes[0])
  const [date,setDate] = useState('')
  const [minutes,setMinutes] = useState(60)
  const [venue,setVenue] = useState('')
  const [roster,setRoster] = useState('')
  const [teams,setTeams] = useState([1003,1004,1005].includes(game.id))
  const [lineup,setLineup] = useState('')
  const [status,setStatus] = useState('')
  const names = roster.split(/[,\n]/).map(n=>n.trim()).filter(Boolean)
  const message = invitation(game,count,date,minutes,venue,lineup)
  const [now,setNow] = useState(Date.now)
  const valid = date && new Date(date).getTime() > now && venue.trim()
  function expired() {
    if (new Date(date).getTime() > Date.now()) return false
    setNow(Date.now())
    setStatus('Choose a future start time.')
    return true
  }
  function download() {
    if (expired()) return
    const file = new Blob([calendar(game,date,minutes,venue,message)],{type:'text/calendar;charset=utf-8'})
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'khel-' + game.id + '.ics'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),1000)
  }
  return <Dialog label="planner" className="planner" onClose={onClose}>
    <div className="eyebrow">Plan a game</div>
    <h2>{game.name}</h2>
    <div className="plan-fields" onChange={()=>setStatus('')}>
      <label>Group size<select value={count} onChange={e=>{setCount(Number(e.target.value));setLineup('')}}>
        {sizes.map(n=><option key={n}>{n}</option>)}
      </select></label>
      <label>Session length<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>
        {[15,30,45,60,90,120].map(n=><option key={n} value={n}>{n} minutes</option>)}
      </select></label>
      <label>Start (local time)<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>Meeting place<input placeholder="e.g. School courtyard" value={venue} maxLength={120} onChange={e=>setVenue(e.target.value)}/></label>
      <label className="span">Names, separated by commas (optional)
        <textarea rows="2" maxLength={700} value={roster} onChange={e=>{setRoster(e.target.value);setLineup('')}} placeholder="Missing names get player numbers"/>
      </label>
      <select aria-label="Arrangement" value={teams?'teams':'order'} onChange={e=>{setTeams(e.target.value==='teams');setLineup('')}}>
        <option value="teams">Two teams</option><option value="order">Turn order</option>
      </select>
      <button className="outline-button" disabled={names.length>count} onClick={()=>{setLineup(arrange(names,count,teams));setStatus('')}}><Shuffle size={16}/>Shuffle</button>
      {names.length>count && <small className="span">Remove {names.length-count} extra names to shuffle.</small>}
    </div>
    <h3>Invitation preview</h3>
    <div className="invitation">{message}</div>
    <p role="status">{status || (!valid ? 'Choose a future start and meeting place to export.' : 'Nothing is sent automatically. Closing clears this plan.')}</p>
    <div className="plan-actions">
      <button disabled={!valid} className="primary-button" onClick={async()=>{
        if (expired()) return
        try { await navigator.clipboard.writeText(message); setStatus('Invitation copied.') }
        catch { setStatus('Select and copy the preview above.') }
      }}><Copy size={16}/>Copy invite</button>
      <button disabled={!valid} className="outline-button" onClick={download}><CalendarPlus size={16}/>Calendar file</button>
    </div>
  </Dialog>
}
