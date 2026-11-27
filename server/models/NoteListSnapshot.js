import mongoose from 'mongoose'

const noteListSnapshotEntrySchema = new mongoose.Schema({
  noteId: { type: String, required: true },
  position: { type: Number, required: true },
  pinned: { type: Boolean, default: false },
  updatedAt: { type: Date, required: true },
}, { _id: false })

const noteListSnapshotSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  criteriaHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  entries: { type: [noteListSnapshotEntrySchema], required: true },
})

noteListSnapshotSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const NoteListSnapshot = mongoose.model('NoteListSnapshot', noteListSnapshotSchema)

export default NoteListSnapshot
