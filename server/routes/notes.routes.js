import crypto from 'node:crypto'
import express from 'express'
import mongoose from 'mongoose'
import Note from '../models/Note.js'
import NoteListSnapshot from '../models/NoteListSnapshot.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { uuidPattern } from '../config.js'
import { purgeNote } from '../utils/purgeNotes.js'
import { decodeNoteListCursor, encodeNoteListCursor } from '../utils/noteListCursor.js'
import { normalizeNoteTags, validateNote, validateNoteSettings } from '../utils/validation.js'

const router = express.Router()
const noteListSnapshotLifetimeMs = 30 * 60 * 1000

function makeContentExcerpt(value) {
  const characters = Array.from(value ?? '')
  return characters.length > 200 ? `${characters.slice(0, 200).join('')}…` : characters.join('')
}

function serializeNoteListEntry(entry) {
  return {
    id: entry._id,
    title: entry.title,
    contentExcerpt: makeContentExcerpt(entry.contentExcerpt),
    pinned: entry.pinned ?? false,
    color: entry.color,
    tags: entry.tags ?? [],
    archived: entry.archived ?? false,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}

async function getSnapshotPage(snapshot, cursor, userId, archived, limit) {
  const notes = []
  let scanOffset = cursor.offset

  while (notes.length <= limit && scanOffset < snapshot.entries.length) {
    const batchSize = Math.max(limit + 1 - notes.length, limit)
    const candidates = snapshot.entries.slice(scanOffset, scanOffset + batchSize)
    const visibleNotes = await Note.aggregate([
      {
        $match: {
          _id: { $in: candidates.map(({ noteId }) => noteId) },
          userId: new mongoose.Types.ObjectId(userId),
          deletedAt: null,
          archived: archived ? true : { $ne: true },
        },
      },
      {
        $project: {
          _id: 1,
          title: 1,
          contentExcerpt: { $substrCP: [{ $ifNull: ['$content', ''] }, 0, 201] },
          pinned: { $ifNull: ['$pinned', false] },
          color: { $ifNull: ['$color', 'default'] },
          tags: { $ifNull: ['$tags', []] },
          archived: { $ifNull: ['$archived', false] },
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ])
    const notesById = new Map(visibleNotes.map((note) => [note._id, note]))

    for (const candidate of candidates) {
      scanOffset = candidate.position + 1
      const currentNote = notesById.get(candidate.noteId)
      if (currentNote) notes.push({ entry: candidate, note: currentNote })
      if (notes.length > limit) break
    }
  }

  const page = notes.slice(0, limit)
  let nextCursor = null
  if (notes.length > limit) {
    const lastEntry = page.at(-1).entry
    nextCursor = encodeNoteListCursor({
      pinned: lastEntry.pinned,
      updatedAt: lastEntry.updatedAt,
      _id: lastEntry.noteId,
      snapshotId: snapshot._id,
      offset: lastEntry.position + 1,
    })
  }

  return {
    notes: page.map(({ note }) => serializeNoteListEntry(note)),
    nextCursor,
    totalCount: snapshot.entries.length,
  }
}

function getArchiveView(request) {
  const view = request.query.view
  if (view !== undefined && view !== 'active' && view !== 'archived') {
    return { error: 'View must be either active or archived.' }
  }
  return { archived: view === 'archived' }
}

async function setArchived(request, response, archived) {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid note ID.' })
  }

  const changes = archived ? { archived: true, pinned: false } : { archived: false }
  const note = await Note.findOneAndUpdate(
    {
      _id: request.params.id,
      userId: request.user.id,
      deletedAt: null,
    },
    { $set: changes },
    { returnDocument: 'after', runValidators: true },
  ).select('_id archived pinned').lean()
  if (!note) return response.status(404).json({ error: 'Note not found.' })
  return response.json({
    note: {
      id: note._id,
      archived: note.archived ?? false,
      pinned: note.pinned ?? false,
    },
  })
}

router.get('/', requireAuth, async (request, response) => {
  const { archived, error: viewError } = getArchiveView(request)
  if (viewError) return response.status(400).json({ error: viewError })

  if (request.query.q !== undefined && typeof request.query.q !== 'string') {
    return response.status(400).json({ error: 'Search query must be a single string.' })
  }
  const search = (request.query.q ?? '').trim()
  if (Array.from(search).length > 100) {
    return response.status(400).json({ error: 'Search query must be 100 characters or fewer.' })
  }

  let limit = 20
  if (request.query.limit !== undefined) {
    if (typeof request.query.limit !== 'string' || !/^\d+$/.test(request.query.limit)) {
      return response.status(400).json({ error: 'Limit must be a whole number from 1 to 50.' })
    }
    limit = Number(request.query.limit)
    if (limit < 1 || limit > 50) {
      return response.status(400).json({ error: 'Limit must be a whole number from 1 to 50.' })
    }
  }

  let tag
  if (request.query.tag !== undefined) {
    if (typeof request.query.tag !== 'string') {
      return response.status(400).json({ error: 'Tag filter must be a single tag.' })
    }
    const { tags, error } = normalizeNoteTags([request.query.tag])
    if (error) return response.status(400).json({ error })
    tag = tags[0]
  }

  let sort = 'updated'
  if (request.query.sort !== undefined) {
    if (typeof request.query.sort !== 'string' || !['updated', 'created', 'title'].includes(request.query.sort)) {
      return response.status(400).json({ error: 'Sort must be updated, created, or title.' })
    }
    sort = request.query.sort
  }

  let cursor
  if (request.query.cursor !== undefined) {
    if (typeof request.query.cursor !== 'string') {
      return response.status(400).json({ error: 'Cursor must be a single string.' })
    }
    cursor = decodeNoteListCursor(request.query.cursor)
    if (!cursor) return response.status(400).json({ error: 'Cursor is malformed or invalid.' })
  }

  const criteriaHash = crypto
    .createHash('sha256')
    .update(JSON.stringify({ search, tag: tag ?? null, archived, sort }))
    .digest('hex')

  if (cursor) {
    const snapshot = await NoteListSnapshot.findOne({
      _id: cursor.snapshotId,
      userId: request.user.id,
      criteriaHash,
      expiresAt: { $gt: new Date() },
    }).lean()
    const lastEntry = snapshot?.entries[cursor.offset - 1]
    if (
      !snapshot ||
      cursor.offset > snapshot.entries.length ||
      !lastEntry ||
      lastEntry.noteId !== cursor._id ||
      lastEntry.pinned !== cursor.pinned ||
      lastEntry.updatedAt.getTime() !== cursor.updatedAt.getTime()
    ) {
      return response.status(400).json({ error: 'Cursor is invalid or has expired.' })
    }
    return response.json(await getSnapshotPage(snapshot, cursor, request.user.id, archived, limit))
  }

  const filter = {
    userId: new mongoose.Types.ObjectId(request.user.id),
    deletedAt: null,
  }
  const conditions = []
  if (archived) filter.archived = true
  else conditions.push({ $or: [{ archived: false }, { archived: { $exists: false } }] })
  if (tag) filter.tags = tag
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    conditions.push({ $or: ['title', 'content', 'tags'].map((field) => ({
      [field]: { $regex: escapedSearch, $options: 'i' },
    })) })
  }
  if (conditions.length) filter.$and = conditions

  const sortStage = sort === 'created'
    ? { pinned: -1, createdAt: -1, _id: -1 }
    : sort === 'title'
      ? { pinned: -1, titleLower: 1, _id: -1 }
      : { pinned: -1, updatedAt: -1, _id: -1 }

  const pipeline = [
    { $match: filter },
    ...(sort === 'title' ? [{ $addFields: { titleLower: { $toLower: '$title' } } }] : []),
    { $sort: sortStage },
    {
      $project: {
        _id: 1,
        title: 1,
        contentExcerpt: { $substrCP: [{ $ifNull: ['$content', ''] }, 0, 201] },
        pinned: { $ifNull: ['$pinned', false] },
        color: { $ifNull: ['$color', 'default'] },
        tags: { $ifNull: ['$tags', []] },
        archived: { $ifNull: ['$archived', false] },
        createdAt: 1,
        updatedAt: 1,
      },
    },
  ]

  const results = await Note.aggregate(pipeline)
  const entries = results.map((note, position) => ({
    noteId: note._id,
    position,
    pinned: note.pinned,
    updatedAt: note.updatedAt,
  }))
  const page = entries.slice(0, limit)
  let nextCursor = null

  // Freeze the ordered IDs because pinned and updatedAt can change between page requests.
  if (entries.length > limit) {
    const snapshotId = crypto.randomUUID()
    await NoteListSnapshot.create({
      _id: snapshotId,
      userId: request.user.id,
      criteriaHash,
      expiresAt: new Date(Date.now() + noteListSnapshotLifetimeMs),
      entries,
    })
    const lastEntry = page.at(-1)
    nextCursor = encodeNoteListCursor({
      pinned: lastEntry.pinned,
      updatedAt: lastEntry.updatedAt,
      _id: lastEntry.noteId,
      snapshotId,
      offset: lastEntry.position + 1,
    })
  }

  return response.json({
    notes: results.slice(0, limit).map(serializeNoteListEntry),
    nextCursor,
    totalCount: entries.length,
  })
})

router.get('/tags', requireAuth, async (request, response) => {
  const { archived, error: viewError } = getArchiveView(request)
  if (viewError) return response.status(400).json({ error: viewError })

  const tags = await Note.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(request.user.id),
        deletedAt: null,
        archived: archived ? true : { $ne: true },
      },
    },
    { $unwind: '$tags' },
    { $group: { _id: '$tags', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ])
  return response.json({
    tags: tags.map(({ _id: tag, count }) => ({ tag, count })),
  })
})

router.get('/trash', requireAuth, async (request, response) => {
  const notes = await Note.find({
    userId: request.user.id,
    deletedAt: { $type: 'date' },
  })
    .sort({ deletedAt: -1 })
    .select('_id title content tags deletedAt archived updatedAt')
    .lean()
  return response.json({
    notes: notes.map((note) => ({
      id: note._id,
      title: note.title,
      contentExcerpt: makeContentExcerpt(note.content),
      tags: note.tags ?? [],
      deletedAt: note.deletedAt,
      updatedAt: note.updatedAt,
      archived: note.archived ?? false,
    })),
  })
})

router.delete('/trash', requireAuth, async (request, response) => {
  const notes = await Note.find({
    userId: request.user.id,
    deletedAt: { $type: 'date' },
  })
    .select('_id deletedAt')
    .lean()
  await Promise.all(notes.map((note) => purgeNote(note._id, {
    userId: request.user.id,
    deletedAt: note.deletedAt,
  })))
  return response.status(204).end()
})

router.post('/:id/restore', requireAuth, async (request, response) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid note ID.' })
  }

  const note = await Note.findOneAndUpdate(
    {
      _id: request.params.id,
      userId: request.user.id,
      deletedAt: { $type: 'date' },
    },
    { $set: { deletedAt: null } },
    { returnDocument: 'after', runValidators: true },
  ).select('_id').lean()
  if (!note) return response.status(404).json({ error: 'Trashed note not found.' })
  return response.json({ message: 'Note restored.' })
})

router.post('/:id/archive', requireAuth, async (request, response) => {
  return setArchived(request, response, true)
})

router.post('/:id/unarchive', requireAuth, async (request, response) => {
  return setArchived(request, response, false)
})

router.delete('/:id/permanent', requireAuth, async (request, response) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid note ID.' })
  }

  const note = await Note.findOne({
    _id: request.params.id,
    userId: request.user.id,
    deletedAt: { $type: 'date' },
  }).select('_id deletedAt').lean()
  if (!note) return response.status(404).json({ error: 'Trashed note not found.' })

  const result = await purgeNote(note._id, {
    userId: request.user.id,
    deletedAt: note.deletedAt,
  })
  if (result.deletedCount === 0) {
    return response.status(404).json({ error: 'Trashed note not found.' })
  }
  return response.status(204).end()
})

router.post('/', requireAuth, async (request, response) => {
  const title = typeof request.body?.title === 'string' ? request.body.title : 'Untitled note'
  const content = typeof request.body?.content === 'string' ? request.body.content : ''
  const validationError = validateNote(title, content)
  if (validationError) return response.status(400).json({ error: validationError })
  const settingsError = validateNoteSettings(request.body?.pinned, request.body?.color)
  if (settingsError) return response.status(400).json({ error: settingsError })
  const { tags, error: tagsError } = normalizeNoteTags(
    request.body?.tags === undefined ? [] : request.body.tags,
  )
  if (tagsError) return response.status(400).json({ error: tagsError })

  const note = await Note.create({
    _id: crypto.randomUUID(),
    userId: request.user.id,
    title: title.trim(),
    content,
    pinned: request.body?.pinned ?? false,
    color: request.body?.color ?? 'default',
    tags,
  })
  return response.status(201).json({
    note: {
      id: note._id,
      title: note.title,
      content: note.content,
      pinned: note.pinned,
      color: note.color,
      tags: note.tags ?? [],
      archived: note.archived ?? false,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    },
  })
})

router.get('/:id', requireAuth, async (request, response) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid note ID.' })
  }

  const note = await Note.findOne({
    _id: request.params.id,
    userId: request.user.id,
    deletedAt: null,
  })
    .select('_id title content pinned color tags archived createdAt updatedAt')
    .lean()
  if (!note) return response.status(404).json({ error: 'Note not found.' })
  return response.json({
    note: {
      id: note._id,
      title: note.title,
      content: note.content,
      pinned: note.pinned ?? false,
      color: note.color ?? 'default',
      tags: note.tags ?? [],
      archived: note.archived ?? false,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    },
  })
})

router.patch('/:id', requireAuth, async (request, response) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid note ID.' })
  }

  const settingsError = validateNoteSettings(request.body?.pinned, request.body?.color)
  if (settingsError) return response.status(400).json({ error: settingsError })

  const changes = {}
  if (request.body?.pinned !== undefined) changes.pinned = request.body.pinned
  if (request.body?.color !== undefined) changes.color = request.body.color
  if (Object.keys(changes).length === 0) {
    return response.status(400).json({ error: 'Provide at least one setting to update.' })
  }

  const note = await Note.findOneAndUpdate(
    { _id: request.params.id, userId: request.user.id, deletedAt: null },
    { $set: changes },
    { returnDocument: 'after', runValidators: true },
  ).select('_id title pinned color tags archived createdAt updatedAt').lean()
  if (!note) return response.status(404).json({ error: 'Note not found.' })
  return response.json({
    note: {
      id: note._id,
      title: note.title,
      pinned: note.pinned ?? false,
      color: note.color ?? 'default',
      tags: note.tags ?? [],
      archived: note.archived ?? false,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    },
  })
})

router.put('/:id', requireAuth, async (request, response) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid note ID.' })
  }

  const title = request.body?.title
  const content = request.body?.content
  const validationError = validateNote(title, content)
  if (validationError) return response.status(400).json({ error: validationError })
  const settingsError = validateNoteSettings(request.body?.pinned, request.body?.color)
  if (settingsError) return response.status(400).json({ error: settingsError })
  let tags
  if (request.body?.tags !== undefined) {
    const result = normalizeNoteTags(request.body.tags)
    if (result.error) return response.status(400).json({ error: result.error })
    tags = result.tags
  }

  const updatedAt = new Date()
  const changes = { title: title.trim(), content, updatedAt }
  if (request.body?.pinned !== undefined) changes.pinned = request.body.pinned
  if (request.body?.color !== undefined) changes.color = request.body.color
  if (tags !== undefined) changes.tags = tags
  const note = await Note.findOneAndUpdate(
    { _id: request.params.id, userId: request.user.id, deletedAt: null },
    { $set: changes },
    { new: true, runValidators: true },
  ).select('_id title content pinned color tags archived updatedAt').lean()
  if (!note) return response.status(404).json({ error: 'Note not found.' })
  return response.json({
    note: {
      id: note._id,
      title: note.title,
      content: note.content,
      pinned: note.pinned ?? false,
      color: note.color ?? 'default',
      tags: note.tags ?? [],
      archived: note.archived ?? false,
      updatedAt: note.updatedAt,
    },
  })
})

router.delete('/:id', requireAuth, async (request, response) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid note ID.' })
  }

  const note = await Note.findOneAndUpdate(
    {
      _id: request.params.id,
      userId: request.user.id,
      deletedAt: null,
    },
    { $set: { deletedAt: new Date() } },
    { returnDocument: 'after' },
  ).select('_id').lean()
  if (!note) return response.status(404).json({ error: 'Note not found.' })
  return response.status(204).end()
})

export default router
