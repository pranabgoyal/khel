import {useState,useEffect,useRef} from 'react'

export async function community(path,method='GET',body={}) {
  const read=method==='GET'
  let response
  try {
    response=await fetch('/api/community/'+path,{
      method,signal:AbortSignal.timeout(read?9500:13000),
      ...(!read && {headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    })
  } catch {
    throw new Error(path==='register'?'Registration could not be confirmed. Try signing in before registering again.'
      :read?'Could not connect to the player service.':'Connection interrupted. Check your account before retrying.')
  }
  const data=await response.json().catch(()=>null)
  if(!response.ok || !data) throw Object.assign(new Error(data?.error || 'Community service unavailable on this server.'),{status:response.status})
  return data
}

export function useMember() {
  const [user,setUser]=useState(null)
  const [stories,setStories]=useState([])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [unavailable,setUnavailable]=useState('')
  const [ready,setReady]=useState(false)
  const [attempt,setAttempt]=useState(0)
  const pending=useRef(false)
  useEffect(()=>{
    let active=true
    community('me').then(data=>{if(active){setUser(data);setUnavailable('')}}).catch(err=>{
      if(active)setUnavailable(err.status===401?'':err.message)
    }).finally(()=>{if(active)setReady(true)})
    community('stories').then(data=>{if(active)setStories(data)}).catch(()=>{})
    return ()=>{active=false}
  },[attempt])
  function retry() {
    setReady(false)
    setAttempt(n=>n+1)
  }
  async function send(path,method,body) {
    if(pending.current || !ready) return false
    pending.current=true
    setBusy(true)
    setError('')
    try {
      const data=await community(path,method,body)
      setUser(path==='logout'?null:data)
      return true
    } catch(err) {
      if(err.status===401)setUser(null)
      setError(err.message)
      return false
    } finally {
      pending.current=false
      setBusy(false)
    }
  }
  return {user,unavailable,stories,setStories,busy:busy||!ready,ready,retry,error,setError,send}
}
