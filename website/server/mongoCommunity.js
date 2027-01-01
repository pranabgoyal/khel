import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { connectMongo } from './mongo.js'
import { InputError } from './validate.js'

const derive = promisify(scrypt)
const indexes = new WeakMap()

// Use the native driver on the same pooled connection as the game models.
export async function collections() {
  const { db } = await connectMongo()
  const c = Object.fromEntries(['members','sessions','activities','contributions','games','catalog_counters']
    .map(name=>[name,db.collection(name)]))
  if (!indexes.has(db)) {
    indexes.set(db, Promise.all([
      c.members.createIndex({login:1},{unique:true}),
      c.members.createIndex({email:1},{unique:true}),
      c.sessions.createIndex({expiresAt:1},{expireAfterSeconds:0}),
      c.activities.createIndex({user:1,_id:-1}),
      c.contributions.createIndex({user:1,game_id:1,kind:1,region:1,story:1},{unique:true}),
      c.contributions.createIndex({id:1},{unique:true}),
      c.contributions.createIndex({status:1,id:-1})
    ]).catch(error=>{indexes.delete(db); throw error}))
  }
  await indexes.get(db)
  return c
}

async function requireGame(games,id) {
  if (!await games.findOne({id},{projection:{_id:1}}))
    throw Object.assign(new Error('Unknown game'),{code:'23503'})
}

export const mongoCommunity = {
  async login({register,login,email,password,oldHash,hash}) {
    const {members,sessions} = await collections()
    const normalized=login.toLowerCase()
    let user
    if (register) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new InputError('Check username and email.')
      const salt=randomBytes(16).toString('hex')
      const digest=(await derive(password,salt,64)).toString('hex')
      const result=await members.insertOne({username:login,login:normalized,email:email.toLowerCase(),salt,digest,
        saved:[],region:'',preference:'Any'})
      user=result.insertedId
    } else {
      const row=await members.findOne({$or:[{login:normalized},{email:normalized}]})
      const candidate=await derive(password,row?.salt ?? 'missing-account',64)
      if (!row || !timingSafeEqual(candidate,Buffer.from(row.digest,'hex'))) return null
      user=row._id
    }
    await sessions.insertOne({_id:hash,user,expiresAt:new Date(Date.now()+604800000)})
    if (oldHash) await sessions.deleteOne({_id:oldHash})
    return user
  },
  async member(hash) {
    const {sessions}=await collections()
    return (await sessions.findOne({_id:hash,expiresAt:{$gt:new Date()}}))?.user
  },
  async logout(hash) {
    const {sessions}=await collections()
    await sessions.deleteOne({_id:hash})
  },
  async profile(user) {
    const {members,games,activities,contributions}=await collections()
    const [member,names,history,entries]=await Promise.all([
      members.findOne({_id:user},{projection:{_id:0,username:1,saved:1,region:1,preference:1}}),
      games.find({},{projection:{id:1,name:1}}).toArray(),
      activities.find({user}).sort({_id:-1}).limit(20).toArray(),
      contributions.find({user}).sort({id:-1}).toArray()
    ])
    const titles=new Map(names.map(g=>[g.id,g.name]))
    return {...member,saved:member.saved.filter(id=>titles.has(id)).reverse(),
      history:history.filter(a=>!a.game_id||titles.has(a.game_id)).map(a=>({
        game:titles.get(a.game_id)??null,score:a.score??null,total:a.total??null,date:a.date})),
      entries:entries.filter(e=>titles.has(e.game_id)).map(e=>({
        game:titles.get(e.game_id),story:e.story,status:e.status,id:e.id}))}
  },
  async update(user,region,preference) {
    const {members}=await collections()
    await members.updateOne({_id:user},{$set:{region,preference}})
  },
  async favorite(user,id,saved) {
    const {members,games}=await collections()
    if (saved) await requireGame(games,id)
    await members.updateOne({_id:user},{[saved?'$addToSet':'$pull']:{saved:id}})
  },
  async activity(user,values) {
    const {games,activities}=await collections()
    if (values.game_id) await requireGame(games,values.game_id)
    await activities.insertOne({user,...values,date:new Date()})
  },
  async submit([user,game_id,region,kind,story,reference]) {
    const {games,contributions,catalog_counters}=await collections()
    await requireGame(games,game_id)
    const {value:id}=await catalog_counters.findOneAndUpdate({_id:'contribution'},{$inc:{value:1}},
      {upsert:true,returnDocument:'after',includeResultMetadata:false})
    await contributions.insertOne({id,user,game_id,region,kind,story,reference,status:'pending',submittedAt:new Date()})
  },
  async stories(queue=false) {
    const {contributions}=await collections()
    return contributions.aggregate([
      {$match:{status:queue?{$in:['pending','approved']}:'approved'}},
      {$sort:{status:-1,id:-1}},
      {$lookup:{from:'games',localField:'game_id',foreignField:'id',as:'game'}},
      {$unwind:'$game'},
      {$project:{_id:0,id:1,region:1,kind:1,story:1,reference:1,...(queue?{game_name:'$game.name',status:1}:{game_id:1})}}
    ]).toArray()
  },
  async moderate(id,status) {
    const {contributions}=await collections()
    const result=await contributions.updateOne({id,status:status==='approved'?'pending':{$in:['pending','approved']}},{$set:{status}})
    return result.modifiedCount
  }
}
