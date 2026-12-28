import dotenv from 'dotenv'
import mongoose from 'mongoose'
import Game from '../server/Game.js'
import seedGames from '../server/catalogSeed.json' with { type: 'json' }

dotenv.config({ path: ['.env.local', '.env'] })
const args = process.argv.slice(2)
if (args.some(arg => !['--dry-run', '--refresh'].includes(arg))) throw new Error('Unknown seed option')
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in .env.local')
const refresh = args.includes('--refresh')
const preview = args.includes('--dry-run')
try {
  await mongoose.connect(process.env.MONGODB_URI, { autoCreate: false, autoIndex: false })
  if (!preview) await Game.createIndexes()
  for (const game of seedGames) {
    const exists = await Game.exists({ id: game.id })
    const action = exists ? (refresh ? 'refresh' : 'keep') : 'insert'
    console.log(preview ? 'Would' : 'Plan:', action, game.id, game.name)
    if (!preview && action !== 'keep') {
      await Game.updateOne({ id: game.id }, { [refresh ? '$set' : '$setOnInsert']: game },
        { upsert: true, timestamps: refresh, runValidators: true })
    }
  }
} finally {
  await mongoose.disconnect()
}
