import mongoose from 'mongoose'

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  userAgent: { type: String, maxlength: 255 },
  ip: { type: String },
  createdAt: { type: Date, default: Date.now },
  lastUsedAt: { type: Date, default: Date.now },
})

sessionSchema.index({ userId: 1, createdAt: -1 })

const Session = mongoose.model('Session', sessionSchema)

export default Session
