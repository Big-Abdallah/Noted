import Note from '../models/Note.js'

const retentionMs = 30 * 24 * 60 * 60 * 1000

export async function purgeNote(noteId, conditions = {}) {
  return Note.deleteOne({ _id: noteId, ...conditions })
}

export async function purgeExpiredNotes() {
  const cutoff = new Date(Date.now() - retentionMs)
  const expiredNotes = await Note.find({ deletedAt: { $lt: cutoff } })
    .select('_id deletedAt')
    .lean()

  let purgedCount = 0
  for (const note of expiredNotes) {
    const result = await purgeNote(note._id, { deletedAt: note.deletedAt })
    purgedCount += result.deletedCount
  }
  return purgedCount
}
