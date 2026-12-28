import Game from './Game.js'
import { connectMongo } from './mongo.js'

export const mongo = {
  async list() {
    const {db}=await connectMongo()
    const [games,counts]=await Promise.all([
      Game.find().sort({id:1}).lean(),
      db.collection('members').aggregate([{$unwind:'$saved'},{$group:{_id:'$saved',count:{$sum:1}}}]).toArray()
    ])
    const favorites=new Map(counts.map(row=>[row._id,row.count]))
    return games.map(game=>({...game,popularity:{favorites:favorites.get(game.id)??0}}))
  },
  async get(id) {
    await connectMongo()
    return Game.findOne({ id }).lean()
  },
  async save(game, id) {
    const connection = await connectMongo()
    if (game.region!==undefined) game.regions=game.region.split('·').map(s=>s.trim()).filter(Boolean)
    if (id) return Game.findOneAndUpdate({ id }, { $set: game }, { returnDocument: 'after', runValidators: true }).lean()
    // Initialize from legacy data, then increment atomically even after deletes.
    const last = await Game.findOne().sort({ id: -1 }).select('id').lean()
    const counters = connection.collection('catalog_counters')
    const counter = await counters.findOneAndUpdate({ _id: 'game' }, [
      { $set: { value: { $add: [{ $max: ['$value', last?.id ?? 1000] }, 1] } } }
    ], { upsert: true, returnDocument: 'after', includeResultMetadata: false, updatePipeline: true })
    return Game.create({ ...game, id: counter.value })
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
