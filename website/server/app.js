import { community } from './community.js'
import dotenv from 'dotenv'
dotenv.config({ path: ['.env.local', '.env'] })
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import crypto from 'node:crypto'
import { isIP } from 'node:net'
import { postgres, canEditCatalog } from './postgres.js'
import { mongo } from './mongoStore.js'
import { InputError, gameId, validateGame } from './validate.js'

const app = express()
app.disable('x-powered-by')
// Vercel replaces X-Forwarded-For at the edge. Local Express has no proxy.
// Use the client address for both admin and member rate limits.
if (process.env.VERCEL === '1' || process.env.KHEL_PROXY_SECRET) app.set('trust proxy', 1)
app.use('/api', (req,res,next) => {
  const secret=process.env.KHEL_PROXY_SECRET
  if (!secret || (req.method==='GET' && req.path==='/health')) return next()
  const provided=Buffer.from(req.get('x-khel-proxy') || '')
  const expected=Buffer.from(secret)
  if (provided.length!==expected.length || !crypto.timingSafeEqual(provided,expected))
    return res.status(403).json({error:'Use the Khel website.'})
  // Only use the client IP sent by our authenticated edge function.
  const ip=req.get('x-khel-client')
  if (!isIP(ip)) return res.status(400).json({error:'Missing client address.'})
  req.headers['x-forwarded-for']=ip
  next()
})
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  res.set('X-Content-Type-Options', 'nosniff')
  if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.get('Sec-Fetch-Site') === 'cross-site')
    return res.status(403).json({ error: 'Cross-site changes are not allowed.' })
  next()
})
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

const sessionLifetime = 12 * 60 * 60 * 1000

function sign(value) {
  const secret = process.env.SESSION_SECRET
  return crypto.createHmac('sha256', secret).update(value).digest('hex')
}

function isAdmin(req) {
  const cookie = req.cookies?.khel_admin
  if (!process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD) return false
  if (typeof cookie !== 'string' || !/^admin:[0-9]{13}\.[a-f0-9]{64}$/.test(cookie)) return false
  const age = Date.now() - Number(cookie.slice(6, 19))
  if (age < 0 || age >= sessionLifetime) return false
  const [value, signature] = cookie.split('.')
  const expected = sign(value)
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer)
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin login required' })
  next()
}

app.use('/api/community', community(requireAdmin))

app.get('/api/health', (_req, res) => res.json({ ok: true }))

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' }
})

app.post('/api/auth/login', loginLimit, (req, res) => {
  const password = req.body?.password
  const expected = process.env.ADMIN_PASSWORD
  if (!expected || !process.env.SESSION_SECRET) return res.status(503).json({ error: 'Admin access is not configured' })
  if (typeof password !== 'string') return res.status(400).json({ error: 'Password must be text' })
  const passwordBuffer = Buffer.from(password)
  const expectedBuffer = Buffer.from(expected)
  const matches = passwordBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(passwordBuffer, expectedBuffer)
  if (!matches) return res.status(401).json({ error: 'Incorrect password' })

  const value = `admin:${Date.now()}`
  const token = `${value}.${sign(value)}`
  res.cookie('khel_admin', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: sessionLifetime,
    path: '/'
  })
  res.json({ ok: true })
})

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('khel_admin', { path: '/' })
  res.json({ ok: true })
})

app.get('/api/auth/status', (req, res) => res.json({ authenticated: isAdmin(req) }))

function store() {
  return process.env.DATABASE_URL ? postgres : mongo
}

app.use('/api', (_req, res, next) => {
  res.set('X-Catalog-Source', store() === postgres ? 'PostgreSQL' : 'MongoDB')
  next()
})

app.get('/api/games', async (_req, res) => {
  if (store() === postgres && !await canEditCatalog()) res.set('X-Catalog-Readonly', 'true')
  res.json(await store().list())
})

async function requireEditor(_req, res, next) {
  if (store() === postgres && !await canEditCatalog())
    return res.status(403).json({ error: 'Check editor permissions and apply postgresql/13_website.sql.' })
  next()
}

function reply(res, game) {
  if (!game) return res.status(404).json({ error: 'Game not found.' })
  res.json(game)
}

app.get('/api/games/:id', async (req, res) => reply(res, await store().get(gameId(req.params.id))))
app.post('/api/games', requireAdmin, requireEditor, async (req, res) => {
  const game = await store().save(validateGame(req.body))
  res.status(201).json(game)
})
app.put('/api/games/:id', requireAdmin, requireEditor, async (req, res) => {
  const id = gameId(req.params.id)
  reply(res, await store().save(validateGame(req.body, id), id))
})
app.delete('/api/games/:id', requireAdmin, requireEditor, async (req, res) => {
  const removed = await store().remove(gameId(req.params.id))
  reply(res, removed && { ok: true })
})

app.use((err, _req, res, next) => {
  if (res.headersSent) return next(err)
  if (err instanceof InputError) return res.status(400).json({ error: err.message })
  if (err.status >= 400 && err.status < 500)
    return res.status(err.status).json({ error: err.status === 413 ? 'Request too large.' : 'Invalid request.' })
  if (err.code === '23505' || err.code === 11000)
    return res.status(409).json({ error: 'That game, ID or alias already exists.' })
  if (err.code === '42703')
    return res.status(503).json({ error: 'Apply postgresql/13_website.sql before editing.' })
  if (err.code === '23514' || err.name === 'ValidationError')
    return res.status(400).json({ error: 'Check the game fields.' })
  console.error('Catalog operation failed', err.code || err.name)
  res.status(503).json({ error: 'Database unavailable. Please retry.' })
})

export default app
