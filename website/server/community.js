import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { randomBytes, createHash } from 'node:crypto'
import { mongoCommunity as mongo } from './mongoCommunity.js'
import { database } from './postgres.js'
import { gameId, InputError } from './validate.js'

function field(value, max, optional=false) {
  if (typeof value !== 'string' || value.includes('\0') || value.trim().length>max || (!optional && !value.trim()))
    throw new InputError('Check required fields and length limits.')
  return value.trim()
}
function token(req) {
  return createHash('sha256').update(String(req.cookies.khel_member || '')).digest('hex')
}
const mongoEnabled = () => !process.env.DATABASE_URL && Boolean(process.env.MONGODB_URI)
const query = async (sql, values) => (await database().query(sql,values)).rows
async function member(req,res,next) {
  const [row] = mongoEnabled() ? [{user_id:await mongo.member(token(req))}] : await query('SELECT user_id FROM community.session WHERE token_hash=$1 AND expires_at>now()',[token(req)])
  if (!row?.user_id) return res.status(401).json({error:'Sign in to continue.'})
  req.member = row.user_id
  next()
}

async function profile(id) {
  if (mongoEnabled()) return mongo.profile(id)
  const [row] = await query(`SELECT u.username,coalesce(p.region,'') AS region,coalesce(p.preference,'Any') AS preference,
    ARRAY(SELECT game_id FROM favorite WHERE user_id=u.user_id ORDER BY added_at DESC) AS saved,
    ARRAY(SELECT json_build_object('game',g.game_name,'score',a.score,'total',a.total,'date',a.recorded_at)
      FROM community.activity a LEFT JOIN game g USING(game_id) WHERE a.user_id=u.user_id ORDER BY a.id DESC LIMIT 20) AS history,
    ARRAY(SELECT json_build_object('id',c.id,'game',g.game_name,'story',c.story,'status',c.status)
      FROM community.contribution c JOIN game g USING(game_id) WHERE c.user_id=u.user_id ORDER BY c.id DESC) AS entries
    FROM app_user u LEFT JOIN community.profile p USING(user_id) WHERE u.user_id=$1`,[id])
  return row
}

export function community(requireAdmin) {
  const router = Router()
  router.use((req,res,next)=>{
    if (!process.env.DATABASE_URL && !mongoEnabled()) return res.status(503).json({error:'Accounts need a database connection.'})
    if (!['GET','HEAD'].includes(req.method) && !req.is('application/json'))
      return res.status(415).json({error:'JSON required.'})
    next()
  })
  const limit = rateLimit({windowMs:900000,limit:20,standardHeaders:'draft-7',legacyHeaders:false,
    message:{error:'Too many attempts. Try again later.'}})
  router.post(['/register','/login'], limit, async (req,res)=>{
    const register = req.path==='/register'
    const login = field(req.body?.username,register?50:255)
    const password = req.body.password
    if (typeof password!=='string' || password.includes('\0') || password.length<8 || Buffer.byteLength(password)>72)
      throw new InputError('Use at least 8 characters and at most 72 bytes for the password.')
    if (register && !/^[a-zA-Z0-9_.]{3,50}$/.test(login)) throw new InputError('Use 3–50 letters, numbers, dots or underscores.')
    const db = mongoEnabled() ? null : await database().connect()
    const secret = randomBytes(32).toString('hex')
    let id
    try {
      if (!db) {
        id=await mongo.login({register,login,email:register?field(req.body.email,255):null,password,
          oldHash:req.cookies.khel_member ? token(req) : null,hash:createHash('sha256').update(secret).digest('hex')})
        if (!id) return res.status(401).json({error:'Incorrect login or password.'})
      } else {
        await db.query('BEGIN')
        const result = register
          ? await db.query('SELECT fn_register_user($1,$2,$3) AS id',[login,field(req.body.email,255),password])
          : await db.query('SELECT fn_verify_login($1,$2) AS id',[login,password])
        id = result.rows[0].id
        if (!id) {
          await db.query('ROLLBACK')
          return res.status(401).json({error:'Incorrect login or password.'})
        }
        await db.query('DELETE FROM community.session WHERE expires_at<=now() OR token_hash=$1',[token(req)])
        await db.query('INSERT INTO community.session(token_hash,user_id) VALUES ($1,$2)',[createHash('sha256').update(secret).digest('hex'),id])
        await db.query('COMMIT')
      }
    } catch (error) {
      await db?.query('ROLLBACK')
      if (error.code==='23505'||error.code===11000) return res.status(409).json({error:'Username or email already registered.'})
      if (error.code==='23514') throw new InputError('Check username and email.')
      throw error
    } finally { db?.release() }
    res.cookie('khel_member',secret,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:604800000,path:'/'})
    // Both inserts succeeded. A brand-new member has no history or saved games.
    if (register && !db) return res.json({username:login,region:'',preference:'Any',saved:[],history:[],entries:[]})
    res.json(await profile(id))
  })
  router.post('/logout',async(req,res)=>{
    if (mongoEnabled()) await mongo.logout(token(req))
    else await query('DELETE FROM community.session WHERE token_hash=$1',[token(req)])
    res.clearCookie('khel_member',{path:'/'})
    res.json({ok:true})
  })
  router.get('/stories', async(_req,res)=>res.json(mongoEnabled()?await mongo.stories():await query(`SELECT id,game_id,kind,region,story,reference
    FROM community.contribution WHERE status='approved' ORDER BY id DESC`)))
  router.get('/queue',requireAdmin,async(_req,res)=>res.json(mongoEnabled()?await mongo.stories(true):await query(`SELECT id,game_name,region,kind,story,reference,status
    FROM community.contribution JOIN game USING(game_id) WHERE status<>'rejected' ORDER BY (status='pending') DESC,id DESC`)))
  router.put('/queue/:id',requireAdmin,async(req,res)=>{
    const status=req.body?.status
    if (!['approved','rejected'].includes(status)) throw new InputError('Choose approve or reject.')
    const updated=mongoEnabled()?await mongo.moderate(gameId(req.params.id),status):(await query(`UPDATE community.contribution SET status=$2 WHERE id=$1
      AND (status='pending' OR (status='approved' AND $2='rejected')) RETURNING id`,[gameId(req.params.id),status])).length
    res.status(updated?200:409).json(updated?{ok:true}:{error:'Already reviewed.'})
  })
  router.use(member)
  router.get('/me',async(req,res)=>res.json(await profile(req.member)))
  router.put('/me',async(req,res)=>{
    const preference=req.body?.preference
    if (!['Any','Indoor','Outdoor','Both'].includes(preference)) throw new InputError('Choose an environment.')
    if (mongoEnabled()) await mongo.update(req.member,field(req.body.region,100,true),preference)
    else await query(`INSERT INTO community.profile(user_id,region,preference) VALUES ($1,$2,$3)
      ON CONFLICT(user_id) DO UPDATE SET region=excluded.region,preference=excluded.preference`,
      [req.member,field(req.body.region,100,true),preference])
    res.json(await profile(req.member))
  })
  router.put('/favorites/:id',async(req,res)=>{
    if (typeof req.body?.saved!=='boolean') throw new InputError('Choose a bookmark state.')
    if (mongoEnabled()) await mongo.favorite(req.member,gameId(req.params.id),req.body.saved)
    else await query(req.body.saved?'INSERT INTO favorite(user_id,game_id) VALUES($1,$2) ON CONFLICT DO NOTHING':
      'DELETE FROM favorite WHERE user_id=$1 AND game_id=$2',[req.member,gameId(req.params.id)])
    res.json(await profile(req.member))
  })
  router.post('/activity',async(req,res)=>{
    const {game,score,total}=req.body || {}
    if (game!=null && mongoEnabled()) await mongo.activity(req.member,{game_id:gameId(game)})
    else if (game!=null) await query('INSERT INTO community.activity(user_id,game_id) VALUES ($1,$2)',[req.member,gameId(game)])
    else {
      if (!Number.isInteger(score)||!Number.isInteger(total)||total<2||total>5||score<0||score>total) throw new InputError('Invalid score.')
      if (mongoEnabled()) await mongo.activity(req.member,{score,total})
      else await query('INSERT INTO community.activity(user_id,score,total) VALUES($1,$2,$3)',[req.member,score,total])
    }
    res.json(await profile(req.member))
  })
  router.post('/stories',async(req,res)=>{
    const b=req.body || {}
    if (!['Local name','Rule variation','Equipment','Childhood memory'].includes(b.kind)) throw new InputError('Choose a contribution type.')
    const reference=field(b.reference??'',500,true)
    if (reference && (!URL.canParse(reference) || new URL(reference).protocol!=='https:')) throw new InputError('Use an HTTPS reference.')
    try {
      const values=[req.member,gameId(b.game),field(b.region,100),b.kind,field(b.story,1600),reference]
      if (mongoEnabled()) await mongo.submit(values)
      else await query(`INSERT INTO community.contribution(user_id,game_id,region,kind,story,reference) VALUES ($1,$2,$3,$4,$5,$6)`,
        values)
    } catch (error) {
      if (error.code==='23505'||error.code===11000) return res.status(409).json({error:'You already submitted this contribution.'})
      throw error
    }
    res.json(await profile(req.member))
  })
  router.use((err,_req,res,next)=>{
    if (['42P01','3F000','42501'].includes(err.code)) return res.status(503).json({error:'Community setup requires migration 14 and editor permissions.'})
    if (err.code==='23503') return res.status(404).json({error:'Record no longer available.'})
    next(err)
  })
  return router
}
