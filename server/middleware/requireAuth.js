import Session from '../models/Session.js'
import { sessionCookie } from '../config.js'
import { hashToken, readCookie } from '../utils/session.js'

const activityUpdateIntervalMs = 5 * 60 * 1000

export async function requireAuth(request, response, next) {
  const token = readCookie(request, sessionCookie)
  if (!token) {
    return response.status(401).json({ error: 'Please sign in to continue.' })
  }

  const session = await Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  }).select('_id userId lastUsedAt').populate({
    path: 'userId',
    select: 'name email verifiedAt passwordHash passwordSalt',
  }).lean()

  if (!session || !session.userId || !session.userId.verifiedAt) {
    return response.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }

  const now = new Date()
  const lastUsedAt = session.lastUsedAt ? new Date(session.lastUsedAt).getTime() : 0
  if (now.getTime() - lastUsedAt >= activityUpdateIntervalMs) {
    const cutoff = new Date(now.getTime() - activityUpdateIntervalMs)
    await Session.updateOne({
      _id: session._id,
      $or: [
        { lastUsedAt: { $lt: cutoff } },
        { lastUsedAt: { $exists: false } },
        { lastUsedAt: null },
      ],
    }, { $set: { lastUsedAt: now } })
  }

  request.sessionId = String(session._id)
  request.user = {
    id: String(session.userId._id),
    email: session.userId.email,
    name: session.userId.name || '',
    hasPassword: typeof session.userId.passwordHash === 'string' ||
      typeof session.userId.passwordSalt === 'string',
  }
  return next()
}
