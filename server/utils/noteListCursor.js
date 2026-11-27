import crypto from 'node:crypto'
import { sessionSecret, uuidPattern } from '../config.js'

function cursorSignature(cursor) {
  const unsignedCursor = {
    pinned: cursor.pinned,
    updatedAt: cursor.updatedAt,
    _id: cursor._id,
    snapshotId: cursor.snapshotId,
    offset: cursor.offset,
  }
  return crypto
    .createHmac('sha256', sessionSecret)
    .update(JSON.stringify(unsignedCursor))
    .digest('base64url')
}

export function encodeNoteListCursor(cursor) {
  const payload = {
    pinned: cursor.pinned,
    updatedAt: cursor.updatedAt.toISOString(),
    _id: cursor._id,
    snapshotId: cursor.snapshotId,
    offset: cursor.offset,
  }
  const signedPayload = { ...payload, signature: cursorSignature(payload) }
  return Buffer.from(JSON.stringify(signedPayload)).toString('base64url')
}

export function decodeNoteListCursor(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null

  let token
  try {
    const bytes = Buffer.from(value, 'base64url')
    if (bytes.toString('base64url') !== value) return null
    token = JSON.parse(bytes.toString('utf8'))
  } catch {
    return null
  }

  if (!token || typeof token !== 'object' || Array.isArray(token)) return null
  const expectedKeys = ['_id', 'offset', 'pinned', 'signature', 'snapshotId', 'updatedAt']
  if (Object.keys(token).sort().join(',') !== expectedKeys.join(',')) return null
  if (
    typeof token.pinned !== 'boolean' ||
    typeof token.updatedAt !== 'string' ||
    typeof token._id !== 'string' ||
    !uuidPattern.test(token._id) ||
    typeof token.snapshotId !== 'string' ||
    !uuidPattern.test(token.snapshotId) ||
    !Number.isSafeInteger(token.offset) ||
    token.offset < 1 ||
    typeof token.signature !== 'string'
  ) return null

  const updatedAt = new Date(token.updatedAt)
  if (Number.isNaN(updatedAt.getTime()) || updatedAt.toISOString() !== token.updatedAt) return null

  const unsignedCursor = {
    pinned: token.pinned,
    updatedAt: token.updatedAt,
    _id: token._id,
    snapshotId: token.snapshotId,
    offset: token.offset,
  }
  const expectedSignature = Buffer.from(cursorSignature(unsignedCursor))
  const suppliedSignature = Buffer.from(token.signature)
  if (
    expectedSignature.length !== suppliedSignature.length ||
    !crypto.timingSafeEqual(expectedSignature, suppliedSignature)
  ) return null

  return { ...unsignedCursor, updatedAt }
}
