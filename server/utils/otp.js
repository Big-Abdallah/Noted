import { createHmac, randomInt } from 'node:crypto'
import VerificationCode from '../models/VerificationCode.js'
import { otpDurationMs, sessionSecret } from '../config.js'

export function hashOtp(userId, code, purpose = 'verify-email') {
  return createHmac('sha256', sessionSecret)
    .update(purpose === 'verify-email' ? `${userId}:${code}` : `${userId}:${purpose}:${code}`)
    .digest('hex')
}

export async function issueOtp(userId, resetAttempts = false, purpose = 'verify-email') {
  const existing = await VerificationCode.findOne({ userId }).select('purpose').lean()
  const purposeChanged = existing && (existing.purpose ?? 'verify-email') !== purpose
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const now = new Date()
  const set = {
    codeHash: hashOtp(userId, code, purpose),
    purpose,
    expiresAt: new Date(now.getTime() + otpDurationMs),
    lastSentAt: now,
  }
  const setOnInsert = { userId }
  if (resetAttempts || purposeChanged) {
    set.attempts = 0
  } else {
    setOnInsert.attempts = 0
  }

  await VerificationCode.findOneAndUpdate(
    { userId },
    { $set: set, $setOnInsert: setOnInsert },
    { upsert: true, new: true, runValidators: true },
  )
  return code
}
