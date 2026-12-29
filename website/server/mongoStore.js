import Game from './Game.js'
import { connectMongo } from './mongo.js'

// Public catalog responses exclude database metadata and unlisted fields,
// including fields added later to embedded rules or references.
const publicFields = [
  'id name native type category categories players regions origin duration minimum',
  'region accent image description aliases equipment',
  'rules.game_id rules.players rules.game_name rules.ruleset_id rules.is_verified',
  'rules.ruleset_name rules.winning_condition rules.setup_instructions',
  'sources.title sources.game_id sources.game_name sources.publisher sources.source_id',
  'sources.source_url sources.accessed_on sources.supporting_information -_id'
].join(' ')

export const mongo = {
  async list() {
    const {db}=await connectMongo()
    const [games,counts]=await Promise.all([
      Game.find().select(publicFields).sort({id:1}).lean(),
      db.collection('members').aggregate([{$unwind:'$saved'},{$group:{_id:'$saved',count:{$sum:1}}}]).toArray()
    ])
    const favorites=new Map(counts.map(row=>[row._id,row.count]))
    return games.map(game=>({...game,popularity:{favorites:favorites.get(game.id)??0}}))
  },
  async get(id) {
    await connectMongo()
    return Game.findOne({ id }).select(publicFields).lean()
  },
  async save(game, id) {
    const connection = await connectMongo()
    if (game.region!==undefined) game.regions=game.region.split('·').map(s=>s.trim()).filter(Boolean)
    if (id) return Game.findOneAndUpdate({ id }, { $set: game }, { returnDocument: 'after', runValidators: true }).select(publicFields).lean()
    // Initialize from legacy data, then increment atomically even after deletes.
    const last = await Game.findOne().sort({ id: -1 }).select('id').lean()
    const counters = connection.collection('catalog_counters')
    const counter = await counters.findOneAndUpdate({ _id: 'game' }, [
      { $set: { value: { $add: [{ $max: ['$value', last?.id ?? 1000] }, 1] } } }
    ], { upsert: true, returnDocument: 'after', includeResultMetadata: false, updatePipeline: true })
    await Game.create({ ...game, id: counter.value })
    return mongo.get(counter.value)
  },
  async remove(id) {
    const {db}=await connectMongo()
    const removed=await Game.findOneAndDelete({id}).lean()
    if (removed) await Promise.all([
      db.collection('members').updateMany({saved:id},{$pull:{saved:id}}),
      db.collection('activities').deleteMany({game_id:id}),
      db.collection('contributions').deleteMany({game_id:id})
    ])
    return removed
  }
}
