import { requestBackend } from '../server/upstream.js'
import { isIP } from 'node:net'

// Keep cookies on the website domain. Never pass arbitrary headers, an
// incoming hostname, or a visitor-supplied target URL to the private API.
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store')
  const origin=process.env.KHEL_API_ORIGIN
  const secret=process.env.KHEL_PROXY_SECRET
  if (!secret || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(origin))
    return res.status(503).json({error:'API not configured.'})
  const path=req.url
  if (!/^\/api\/[a-z0-9/-]+(?:\?.*)?$/i.test(path))
    return res.status(404).json({error:'Unknown endpoint.'})
  const ip=(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  if (!isIP(ip)) return res.status(400).json({error:'Invalid client address.'})
  const headers={'x-khel-proxy':secret,'x-khel-client':ip}
  for (const key of ['content-type','sec-fetch-site']) if (req.headers[key]) headers[key]=req.headers[key]
  headers.cookie=(req.headers.cookie||'').split(/;\s*/).filter(c=>/^khel_(member|admin)=/.test(c)).join('; ')
  // A new visitor has no session to look up. Never infer authentication here.
  if (req.method==='GET') {
    const route=path.split('?')[0]
    if (route==='/api/community/me' && !/(^|; )khel_member=/.test(headers.cookie))
      return res.status(401).json({error:'Sign in to continue.'})
    if (route==='/api/auth/status' && !/(^|; )khel_admin=/.test(headers.cookie))
      return res.status(200).json({authenticated:false})
  }
  try {
    let body
    if (!['GET','HEAD'].includes(req.method)) {
      if (req.body!==undefined) {
        body=typeof req.body==='string'||Buffer.isBuffer(req.body)?req.body:JSON.stringify(req.body)
      } else {
        const chunks=[]
        for await(const chunk of req) chunks.push(chunk)
        body=Buffer.concat(chunks)
      }
      if (Buffer.byteLength(body)>1048576) return res.status(413).json({error:'Request too large.'})
    }
    const response=await requestBackend(origin+path,{method:req.method,body,headers})
    for (const key of ['content-type','x-catalog-source','x-catalog-readonly','ratelimit','ratelimit-policy','retry-after']) {
      if(response.headers.has(key)) res.setHeader(key,response.headers.get(key))
    }
    const cookies=response.headers.getSetCookie()
    if (cookies.length) res.setHeader('Set-Cookie',cookies)
    res.statusCode=response.status
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch {
    const uncertain=path.split('?')[0]==='/api/community/register'
    res.status(503).json({error:uncertain
      ? 'Registration could not be confirmed. Try signing in before registering again.'
      : 'Server is starting or unavailable. Please retry.'})
  }
}
