import {useState,useEffect} from 'react'
import {Dialog} from './Discovery.jsx'
import {community} from './member.js'

export function Account({member,games,onClose,onOpen}) {
  const {user,busy,error,send,setError}=member
  const [register,setRegister]=useState(false)
  const [message,setMessage]=useState('')
  const [filter,setFilter]=useState(false)
  async function submit(e) {
    e.preventDefault()
    const values=Object.fromEntries(new FormData(e.currentTarget))
    if(user) {
      if(await send('me','PUT',values))setMessage('Preferences saved.')
    } else if(await send(register?'register':'login','POST',values)) setMessage('Signed in.')
  }
  const favorites=games.filter(g=>user?.saved.includes(g.id))
  const history=user?.history || []
  return <Dialog label="account" className="member" onClose={onClose}>
    <div className="eyebrow">Khel · Player profile</div>
    <h2>{user?user.username:register?'Create account':'Player sign in'}</h2>
    {error && <p role="alert">{error}</p>}
    {message && !error && <p role="status">{message}</p>}
    {member.unavailable && !user ? <p role="status">{member.unavailable} <button type="button" className="text-button" disabled={busy} onClick={member.retry}>{busy?'Connecting…':'Reconnect'}</button></p> : !user ? <>
      <p>Keep your favorites and recent games across devices. Guest bookmarks stay on this browser.</p>
      <form onSubmit={submit} key={String(register)}>
        <label>{register?'Username':'Username or email'}<input name="username" required autoComplete="username" maxLength={register?50:255}/></label>
        {register && <label>Email<input name="email" type="email" required autoComplete="email" maxLength={255}/></label>}
        <label>Password<input type="password" required name="password" minLength={8} autoComplete={register?'new-password':'current-password'}/></label>
        {register && <small>Use 3–50 letters, digits, dots or underscores for your username and at least 8 characters for your password.</small>}
        <button className="primary-button" aria-live="polite" disabled={busy}>
          {!member.ready?'Connecting…':busy?(register?'Creating account…':'Signing in…'):register?'Register':'Sign in as player'}
        </button>
      </form>
      <button className="text-button" disabled={member.ready && busy} onClick={()=>{setRegister(!register);setMessage('');setError('')}}>{register?'Already registered? Sign in':'Create a player account'}</button>
    </> : <>
      <div className="member-counts">{favorites.length} favorites · {user.entries.length} contributions</div>
      <form onSubmit={submit}>
        <label>Home region<input name="region" defaultValue={user.region} maxLength={100}/></label>
        <label>Preferred setting<select name="preference" defaultValue={user.preference}>{['Any','Indoor','Outdoor','Both'].map(s=><option key={s}>{s}</option>)}</select></label>
        <button className="primary-button" disabled={busy}>Save preferences</button>
      </form>
      <h3>My favorites</h3>
      {!favorites.length && <p>Use the hearts in the game collection to add favorites.</p>}
      {favorites.map(g=><button key={g.id} className="review-game" onClick={()=>onOpen(g)}>{g.name} ↗</button>)}
      <h3>Recent activity</h3>
      <label><input type="checkbox" checked={filter} onChange={e=>setFilter(e.target.checked)}/> Quiz scores only</label>
      <p>Last 20 entries · self-reported play and practice quiz results</p>
      {history.filter(h=>!filter||!h.game).map((h,i)=><p key={i}>{h.game || 'Quiz '+h.score+' / '+h.total} · {new Date(h.date).toLocaleDateString()}</p>)}
      <h3>My heritage submissions</h3>
      {user.entries.map(n=><p key={n.id}><strong>{n.game} · {n.status}</strong><br/>{n.story}</p>)}
      <button disabled={busy} className="outline-button" onClick={async()=>{if(await send('logout','POST'))onClose()}}>Sign out</button>
    </>}
  </Dialog>
}

export function Contribution({member,game,onSignIn}) {
  const [sent,setSent]=useState('')
  const stories=member.stories.filter(n=>n.game_id===game.id)
  return <section className="contribute">
    <h3>Community heritage</h3>
    {stories.map(n=><Story key={n.id} entry={n}/>)}
    <p>What do people in your area call this game? Share a memory, a local rule or an equipment tip.</p>
    {!member.user?<button className="outline-button" onClick={onSignIn}>Sign in to contribute</button>:
    <details><summary>Share a local tradition</summary>
      <form onSubmit={async e=>{
        e.preventDefault()
        const form=e.currentTarget
        setSent('')
        if(await member.send('stories','POST',{...Object.fromEntries(new FormData(form)),game:game.id})){
          setSent('Submitted for review. Track it in your profile.')
          form.reset()
        }
      }}>
        <label>Contribution type<select name="kind">{['Local name','Rule variation','Equipment','Childhood memory'].map(t=><option key={t}>{t}</option>)}</select></label>
        <label>Region or community<input required maxLength={100} name="region" defaultValue={member.user.region}/></label>
        <label>Your story<textarea name="story" required maxLength={1600} rows={4}/></label>
        <label>Reference or photo (optional HTTPS link)<input name="reference" type="url" maxLength={500}/></label>
        <small>You can also describe a lesser-known related game here. Approved text, region and links appear publicly. Share only photos you have permission to publish. Leave out personal details.</small>
        <button className="primary-button" disabled={member.busy}>Submit for review</button>
        <p role="status">{member.error || sent}</p>
      </form>
    </details>}
  </section>
}

function Story({entry}) {
  return <div className="story-entry">
    <strong>{entry.kind} · {entry.region}</strong>
    <p>{entry.story}</p>
    {entry.reference?.startsWith('https://') && <a target="_blank" rel="noopener noreferrer nofollow" href={entry.reference}>Community link ↗</a>}
  </div>
}

export function Queue({member,onClose}) {
  const [entries,setEntries]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{community('queue').then(setEntries).catch(e=>setError(e.message))},[])
  async function review(id,status) {
    setBusy(true)
    try {
      await community('queue/'+id,'PUT',{status})
      setEntries(await community('queue'))
      member.setStories(await community('stories'))
      setError('')
    } catch(e) {setError(e.message)}
    finally {setBusy(false)}
  }
  return <Dialog label="review queue" className="member" onClose={onClose}>
    <h2>Heritage review</h2>
    {error && <p role="alert">{error}</p>}
    {entries?.length===0 && <p>No submissions to review.</p>}
    {entries?.map(n=><section key={n.id}>
      <h3>{n.game_name} · {n.status}</h3><Story entry={n}/>
      <div className="plan-actions">
        {n.status==='pending' && <button disabled={busy} className="primary-button" onClick={()=>review(n.id,'approved')}>Approve</button>}
        <button className="outline-button" disabled={busy} onClick={()=>review(n.id,'rejected')}>{n.status==='pending'?'Reject':'Unpublish'}</button>
      </div>
    </section>)}
  </Dialog>
}
