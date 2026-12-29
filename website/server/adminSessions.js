import { createHmac, randomBytes } from 'node:crypto'
import { collections } from './mongoCommunity.js'

export const sessionLifetime = 12 * 60 * 60 * 1000
const local = new Map()
const hosted = () => !process.env.DATABASE_URL && Boolean(process.env.MONGODB_URI)

// Separate from the SHA-256 member IDs in the same TTL collection.
// Only the browser receives the random token. Changing the key invalidates it.
function sessionId(token) {
  if (!process.env.SESSION_SECRET || typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null
  return 'admin:' + createHmac('sha256', process.env.SESSION_SECRET).update(token).digest('hex')
}

export async function revokeAdmin(req) {
  const _id = sessionId(req.cookies?.khel_admin)
  if (!_id) return
  if (hosted()) await (await collections()).sessions.deleteOne({ _id, role: 'admin' })
  else local.delete(_id)
}

export async function issueAdmin(req) {
  await revokeAdmin(req)
  const token = randomBytes(32).toString('hex')
  const _id = sessionId(token)
  const expiresAt = new Date(Date.now() + sessionLifetime)
  if (hosted()) {
    await (await collections()).sessions.insertOne({ _id, role: 'admin', expiresAt })
  } else {
    // The offline launcher runs one process. Restarting signs out administrators.
    for (const [id, expiry] of local) if (expiry <= Date.now()) local.delete(id)
    local.set(_id, expiresAt.getTime())
  }
  return token
}

export async function isAdmin(req) {
  const _id = sessionId(req.cookies?.khel_admin)
  if (!_id || !process.env.ADMIN_PASSWORD) return false
  if (!hosted()) return local.get(_id) > Date.now()
  const { sessions } = await collections()
  return Boolean(await sessions.findOne({ _id, role: 'admin', expiresAt: { $gt: new Date() } }))
}
