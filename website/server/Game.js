import mongoose from 'mongoose'

const gameSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  native: { type: String, default: '' },
  type: { type: String, enum: ['Indoor', 'Outdoor', 'Both'], required: true },
  category: { type: String, required: true },
  categories: { type: [String], default: undefined },
  players: { type: String, default: '' },
  regions: { type: [String], default: undefined },
  origin: String,
  duration: Number,
  minimum: Number,
  rules: { type: [mongoose.Schema.Types.Mixed], default: undefined },
  sources: { type: [mongoose.Schema.Types.Mixed], default: undefined },
  region: { type: String, default: '' },
  accent: { type: String, default: '#2f6a54' },
  image: { type: String, default: '' },
  description: { type: String, required: true },
  aliases: { type: [String], default: [] },
  equipment: { type: [String], default: [] }
}, { timestamps: true })

export default mongoose.models.Game || mongoose.model('Game', gameSchema)
