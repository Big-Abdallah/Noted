import mongoose from 'mongoose'

const noteSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 140 },
  content: { type: String, maxlength: 20_000, default: '' },
  pinned: { type: Boolean, default: false },
  color: { type: String, enum: ['default', 'sage', 'sand', 'mist', 'lilac'], default: 'default' },
  tags: { type: [String], default: [] },
  archived: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
}, { timestamps: true })

noteSchema.index({ userId: 1, tags: 1 })
noteSchema.index({ userId: 1, deletedAt: 1 })
noteSchema.index({ userId: 1, deletedAt: 1, archived: 1, pinned: -1, updatedAt: -1, _id: -1 })

const Note = mongoose.model('Note', noteSchema)

export default Note
