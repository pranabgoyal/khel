import {useState,useEffect,useRef} from 'react'

export async function community(path,method='GET',body={}) {
  const response=await fetch('/api/community/'+path,method==='GET'?{}:{
    method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  })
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
  const pending=useRef(false)
  useEffect(()=>{
    let active=true
    community('me').then(data=>{if(active)setUser(data)}).catch(err=>{
      if(active && err.status!==401)setUnavailable(err.status===404?'The player service is unavailable on this deployment.':err.message)
    }).finally(()=>{if(active)setReady(true)})
    community('stories').then(data=>{if(active)setStories(data)}).catch(()=>{})
    return ()=>{active=false}
  },[])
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
  return {user,unavailable,stories,setStories,busy:busy||!ready,error,setError,send}
}
