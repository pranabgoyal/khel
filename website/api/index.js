import { isIP } from 'node:net'

// Keep cookies on the website domain. Never pass arbitrary headers, an
// incoming hostname, or a visitor-supplied target URL to the private API.
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store')
  const origin=process.env.KHEL_API_ORIGIN
  const secret=process.env.KHEL_PROXY_SECRET
  if (!origin && !secret) {
    const {default:app}=await import('../server/app.js')
    return app(req,res)
  }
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
    const response=await fetch(origin+path,{method:req.method,body,headers,redirect:'error',signal:AbortSignal.timeout(90000)})
    for (const key of ['content-type','x-catalog-source','x-catalog-readonly','ratelimit','ratelimit-policy','retry-after']) {
      if(response.headers.has(key)) res.setHeader(key,response.headers.get(key))
    }
    const cookies=response.headers.getSetCookie()
    if (cookies.length) res.setHeader('Set-Cookie',cookies)
    if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Invalid API response')
    res.statusCode=response.status
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch {
    res.status(503).json({error:'Server is starting or unavailable. Please retry.'})
  }
}
