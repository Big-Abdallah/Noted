import { promisify } from 'node:util'
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import express from 'express'
import User from '../models/User.js'
import VerificationCode from '../models/VerificationCode.js'
import Session from '../models/Session.js'
import Note from '../models/Note.js'
import NoteListSnapshot from '../models/NoteListSnapshot.js'
import { purgeNote } from '../utils/purgeNotes.js'
import { authLimiter, otpLimiter } from '../middleware/rateLimiters.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { googleClientId, googleClientSecret, googleRedirectUri, sessionCookie } from '../config.js'
import { hashOtp, issueOtp } from '../utils/otp.js'
import {
  appendGoogleFlowCookie,
  clearGoogleFlowCookie,
  createGoogleFlow,
  exchangeGoogleCode,
  getGoogleAuthorizationUrl,
  googleStateMatches,
  readGoogleFlowCookie,
  validateGoogleClaims,
} from '../utils/googleOAuth.js'
import { sendOtp } from '../utils/mailer.js'
import { createSession, clearSessionCookie, describeSessionIp, hashToken, parseUserAgent, readCookie } from '../utils/session.js'
import { readEmail, safeUser, validateName, validateRegistrationFields } from '../utils/validation.js'

const scrypt = promisify(scryptCallback)
const router = express.Router()
const forgotPasswordMessage = 'If an account exists for that email, a reset code has been sent.'
const resetPasswordError = 'This reset code is invalid or expired.'
const expiredSessionError = 'Your session has expired. Please sign in again.'
const dummyPasswordSalt = '00000000000000000000000000000000'

function hasExactKeys(value, keys) {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
}

async function passwordMatches(user, password) {
  const hasPassword = typeof user.passwordHash === 'string' && typeof user.passwordSalt === 'string'
  const actual = await scrypt(password, hasPassword ? user.passwordSalt : dummyPasswordSalt, 64)
  if (!hasPassword) return false
  const expected = Buffer.from(user.passwordHash, 'hex')
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

async function findOrLinkGoogleUser(claims) {
  const email = readEmail(claims.email)
  if (!email) throw new Error('Google returned an invalid email.')

  const linkedUser = await User.findOne({ googleId: claims.sub }).select('_id verifiedAt').lean()
  if (linkedUser) {
    if (!linkedUser.verifiedAt) {
      await User.updateOne({ _id: linkedUser._id }, { $set: { verifiedAt: new Date() } })
    }
    return linkedUser._id
  }

  const existingUser = await User.findOne({ email }).select('_id verifiedAt').lean()
  if (existingUser) {
    if (existingUser.verifiedAt) {
      await User.updateOne({ _id: existingUser._id }, { $set: { googleId: claims.sub } })
    } else {
      await User.updateOne(
        { _id: existingUser._id },
        { $unset: { passwordHash: 1, passwordSalt: 1 } },
      )
      await VerificationCode.deleteMany({ userId: existingUser._id })
      await User.updateOne(
        { _id: existingUser._id },
        { $set: { googleId: claims.sub, verifiedAt: new Date() } },
      )
    }
    return existingUser._id
  }

  const name = typeof claims.name === 'string' ? claims.name.trim().slice(0, 60) : ''
  const userDetails = {
    googleId: claims.sub,
    email,
    verifiedAt: new Date(),
  }
  if (name.length >= 3) userDetails.name = name
  const user = await User.create(userDetails)
  return user._id
}

router.get('/google', authLimiter, (request, response) => {
  void request
  try {
    const flow = createGoogleFlow()
    const authorizationUrl = getGoogleAuthorizationUrl(flow)
    if (!authorizationUrl) {
      console.warn('[Google OAuth] Google sign-in requested while OAuth environment variables are not configured.')
      clearGoogleFlowCookie(response)
      return response.redirect('/login?error=google_not_configured')
    }
    appendGoogleFlowCookie(response, flow)
    return response.redirect(authorizationUrl)
  } catch (error) {
    console.error('[Google OAuth] Could not start sign-in:', error instanceof Error ? error.name : 'UnknownError')
    clearGoogleFlowCookie(response)
    return response.redirect('/login?error=google_failed')
  }
})

router.get('/google/callback', authLimiter, async (request, response) => {
  try {
    const { code, state } = request.query
    if (
      typeof code !== 'string' ||
      code.length === 0 ||
      code.length > 4096 ||
      typeof state !== 'string' ||
      state.length > 256 ||
      !googleClientId ||
      !googleClientSecret ||
      !googleRedirectUri
    ) {
      throw new Error('Invalid Google callback.')
    }

    const flow = readGoogleFlowCookie(request)
    if (!flow || !googleStateMatches(flow.state, state)) {
      throw new Error('Invalid Google sign-in state.')
    }

    const claims = await exchangeGoogleCode(code, flow.verifier)
    if (!validateGoogleClaims(claims, flow.nonce)) {
      throw new Error('Google ID token validation failed.')
    }

    const userId = await findOrLinkGoogleUser(claims)
    await createSession(userId, request, response)
    clearGoogleFlowCookie(response)
    return response.redirect('/notes')
  } catch (error) {
    console.error('[Google OAuth] Callback failed:', error instanceof Error ? error.name : 'UnknownError')
    clearGoogleFlowCookie(response)
    return response.redirect('/login?error=google_failed')
  }
})

router.post('/register', authLimiter, async (request, response, next) => {
  const email = readEmail(request.body?.email)
  const password = request.body?.password
  if (!email || typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return response.status(400).json({
      error: 'Enter a valid email and a password between 10 and 128 characters.',
    })
  }
  if (!validateRegistrationFields(request.body?.name, request.body?.age, request.body?.phone)) {
    return response.status(400).json({
      error: 'Enter a valid name between 3 and 60 characters.',
    })
  }

  const salt = randomBytes(16).toString('hex')
  const passwordHash = await scrypt(password, salt, 64)
  const userPayload = {
    name: request.body.name.trim(),
    email,
    passwordHash: passwordHash.toString('hex'),
    passwordSalt: salt,
  }
  if (typeof request.body?.age === 'number') userPayload.age = request.body.age
  if (typeof request.body?.phone === 'string' && request.body.phone.trim()) userPayload.phone = request.body.phone.trim()

  let user
  try {
    user = await User.create(userPayload)
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ error: 'An account with this email already exists.' })
    }
    return next(error)
  }

  try {
    const code = await issueOtp(user._id)
    await sendOtp(email, code)
    return response.status(201).json({
      message: 'Check your email for a 6-digit verification code.',
      email,
    })
  } catch (error) {
    await VerificationCode.deleteOne({ userId: user._id })
    await User.deleteOne({ _id: user._id })
    return next(error)
  }
})

router.post('/verify-email', otpLimiter, async (request, response) => {
  const email = readEmail(request.body?.email)
  const code = request.body?.code
  if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return response.status(400).json({ error: 'Enter a valid email and 6-digit code.' })
  }

  const user = await User.findOne({ email }).select('_id email name verifiedAt passwordHash passwordSalt').lean()
  if (!user || user.verifiedAt) {
    return response.status(400).json({ error: 'This verification code is invalid or expired.' })
  }

  const verification = await VerificationCode.findOne({ userId: user._id }).lean()
  if (
    !verification ||
    (verification.purpose ?? 'verify-email') !== 'verify-email' ||
    verification.expiresAt <= new Date() ||
    verification.attempts >= 5
  ) {
    return response.status(400).json({ error: 'This verification code is invalid or expired.' })
  }

  const expected = Buffer.from(verification.codeHash, 'hex')
  const actual = Buffer.from(hashOtp(user._id, code), 'hex')
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await VerificationCode.updateOne(
      { _id: verification._id, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } },
    )
    return response.status(400).json({ error: 'This verification code is invalid or expired.' })
  }

  await User.updateOne({ _id: user._id }, { $set: { verifiedAt: new Date() } })
  await VerificationCode.deleteOne({ _id: verification._id })
  await createSession(user._id, request, response)
  return response.json({ user: safeUser(user) })
})

router.post('/resend-code', otpLimiter, async (request, response, next) => {
  const email = readEmail(request.body?.email)
  if (!email) return response.status(200).json({ message: 'If that account needs verification, a code has been sent.' })

  const user = await User.findOne({ email }).select('_id email verifiedAt').lean()
  if (!user || user.verifiedAt) {
    return response.status(200).json({ message: 'If that account needs verification, a code has been sent.' })
  }

  const existing = await VerificationCode.findOne({ userId: user._id })
    .select('lastSentAt expiresAt attempts')
    .lean()
  const now = new Date()
  if (existing && now.getTime() - existing.lastSentAt.getTime() < 60_000) {
    return response.status(429).json({ error: 'Please wait a minute before requesting another code.' })
  }
  const resetAttempts = Boolean(existing && existing.expiresAt <= now)
  if (existing && !resetAttempts && existing.attempts >= 5) {
    return response.status(429).json({
      error: 'Too many verification attempts. Wait for this code to expire before requesting another.',
    })
  }

  const code = await issueOtp(user._id, resetAttempts)
  try {
    await sendOtp(user.email, code)
    return response.json({ message: 'If that account needs verification, a code has been sent.' })
  } catch (error) {
    return next(error)
  }
})

router.post('/forgot-password', otpLimiter, async (request, response, next) => {
  const genericResponse = () => response.status(200).json({ message: forgotPasswordMessage })
  if (!hasExactKeys(request.body, ['email'])) return genericResponse()

  const email = readEmail(request.body.email)
  if (!email) return genericResponse()

  const user = await User.findOne({ email }).select('_id verifiedAt').lean()
  if (!user || !user.verifiedAt) return genericResponse()

  const existing = await VerificationCode.findOne({ userId: user._id })
    .select('purpose lastSentAt expiresAt attempts')
    .lean()
  const now = new Date()
  if (existing && now.getTime() - existing.lastSentAt.getTime() < 60_000) {
    return genericResponse()
  }
  if (
    existing &&
    (existing.purpose ?? 'verify-email') === 'reset-password' &&
    existing.expiresAt > now &&
    existing.attempts >= 5
  ) {
    return genericResponse()
  }

  const resetAttempts = Boolean(existing && existing.expiresAt <= now)
  const code = await issueOtp(user._id, resetAttempts, 'reset-password')
  try {
    await sendOtp(email, code, 'reset-password')
  } catch (error) {
    return next(error)
  }
  return genericResponse()
})

router.post('/reset-password', otpLimiter, async (request, response) => {
  if (!hasExactKeys(request.body, ['email', 'code', 'password'])) {
    return response.status(400).json({ error: resetPasswordError })
  }

  const email = readEmail(request.body.email)
  const { code, password } = request.body
  if (
    !email ||
    typeof code !== 'string' ||
    !/^\d{6}$/.test(code) ||
    typeof password !== 'string' ||
    password.length < 10 ||
    password.length > 128
  ) {
    return response.status(400).json({ error: resetPasswordError })
  }

  const user = await User.findOne({ email }).select('_id verifiedAt').lean()
  if (!user || !user.verifiedAt) {
    return response.status(400).json({ error: resetPasswordError })
  }

  const verification = await VerificationCode.findOne({ userId: user._id }).lean()
  if (
    !verification ||
    (verification.purpose ?? 'verify-email') !== 'reset-password' ||
    verification.expiresAt <= new Date() ||
    verification.attempts >= 5
  ) {
    return response.status(400).json({ error: resetPasswordError })
  }

  const expected = Buffer.from(verification.codeHash, 'hex')
  const actual = Buffer.from(hashOtp(user._id, code, 'reset-password'), 'hex')
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await VerificationCode.updateOne(
      { _id: verification._id, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } },
    )
    return response.status(400).json({ error: resetPasswordError })
  }

  const salt = randomBytes(16).toString('hex')
  const passwordHash = await scrypt(password, salt, 64)
  await User.updateOne(
    { _id: user._id },
    { $set: { passwordHash: passwordHash.toString('hex'), passwordSalt: salt } },
  )
  await VerificationCode.deleteOne({ _id: verification._id })
  await Session.deleteMany({ userId: user._id })
  return response.json({ message: 'Password updated. Sign in with your new password.' })
})

router.post('/change-password', requireAuth, authLimiter, async (request, response) => {
  if (!hasExactKeys(request.body, ['currentPassword', 'newPassword'])) {
    return response.status(400).json({ error: 'Enter your current password and a valid new password.' })
  }

  const { currentPassword, newPassword } = request.body
  if (
    typeof currentPassword !== 'string' ||
    currentPassword.length === 0 ||
    currentPassword.length > 128 ||
    typeof newPassword !== 'string' ||
    newPassword.length < 10 ||
    newPassword.length > 128
  ) {
    return response.status(400).json({ error: 'Enter your current password and a new password between 10 and 128 characters.' })
  }

  const user = await User.findById(request.user.id).select('_id passwordHash passwordSalt').lean()
  if (!user) return response.status(401).json({ error: expiredSessionError })
  if (!await passwordMatches(user, currentPassword)) {
    return response.status(400).json({ error: 'Current password is incorrect.' })
  }
  if (newPassword === currentPassword) {
    return response.status(400).json({ error: 'New password must be different from your current password.' })
  }

  const token = readCookie(request, sessionCookie)
  if (!token) return response.status(401).json({ error: expiredSessionError })
  const salt = randomBytes(16).toString('hex')
  const passwordHash = await scrypt(newPassword, salt, 64)
  await User.updateOne(
    { _id: user._id },
    { $set: { passwordHash: passwordHash.toString('hex'), passwordSalt: salt } },
  )
  await Session.deleteMany({
    userId: user._id,
    tokenHash: { $ne: hashToken(token) },
  })
  return response.json({ message: 'Password updated.' })
})

router.post('/set-password', requireAuth, authLimiter, async (request, response) => {
  if (!hasExactKeys(request.body, ['newPassword'])) {
    return response.status(400).json({ error: 'Enter a valid new password.' })
  }

  const { newPassword } = request.body
  if (typeof newPassword !== 'string' || newPassword.length < 10 || newPassword.length > 128) {
    return response.status(400).json({ error: 'Password must be between 10 and 128 characters.' })
  }

  const user = await User.findById(request.user.id).select('_id email name passwordHash passwordSalt').lean()
  if (!user) return response.status(401).json({ error: expiredSessionError })
  if (typeof user.passwordHash === 'string' || typeof user.passwordSalt === 'string') {
    return response.status(400).json({ error: 'Your account already has a password. Use change password instead.' })
  }

  const salt = randomBytes(16).toString('hex')
  const passwordHash = await scrypt(newPassword, salt, 64)
  await User.updateOne(
    { _id: user._id },
    { $set: { passwordHash: passwordHash.toString('hex'), passwordSalt: salt } },
  )
  return response.json({
    message: 'Password set. You can now sign in with email and password.',
    user: { id: String(user._id), email: user.email, name: user.name || '', hasPassword: true },
  })
})

router.patch('/profile', requireAuth, authLimiter, async (request, response) => {
  if (!hasExactKeys(request.body, ['name']) || !validateName(request.body.name)) {
    return response.status(400).json({ error: 'Name must be between 3 and 60 characters.' })
  }

  const trimmedName = request.body.name.trim()
  const updatedUser = await User.findByIdAndUpdate(
    request.user.id,
    { $set: { name: trimmedName } },
    { returnDocument: 'after', runValidators: true },
  ).select('_id email name passwordHash passwordSalt').lean()
  if (!updatedUser) return response.status(401).json({ error: expiredSessionError })

  return response.json({
    message: 'Profile updated.',
    user: safeUser(updatedUser),
  })
})

router.delete('/account', requireAuth, authLimiter, async (request, response) => {
  const user = await User.findById(request.user.id).select('_id passwordHash passwordSalt').lean()
  if (!user) return response.status(401).json({ error: expiredSessionError })

  const hasPassword = typeof user.passwordHash === 'string' || typeof user.passwordSalt === 'string'
  if (hasPassword) {
    if (
      !hasExactKeys(request.body, ['password']) ||
      typeof request.body.password !== 'string' ||
      request.body.password.length === 0 ||
      request.body.password.length > 128
    ) {
      return response.status(400).json({ error: 'Enter your password.' })
    }
    if (!await passwordMatches(user, request.body.password)) {
      return response.status(400).json({ error: 'Password is incorrect.' })
    }
  } else if (
    !hasExactKeys(request.body, ['confirmation']) ||
    request.body.confirmation !== 'DELETE'
  ) {
    return response.status(400).json({ error: 'Type DELETE to confirm account deletion.' })
  }

  const notes = await Note.find({ userId: user._id }).select('_id').lean()
  await Promise.all(notes.map((note) => purgeNote(note._id, { userId: user._id })))
  await NoteListSnapshot.deleteMany({ userId: user._id })
  await Session.deleteMany({ userId: user._id })
  await VerificationCode.deleteMany({ userId: user._id })
  await User.deleteOne({ _id: user._id })
  clearSessionCookie(response)
  return response.json({ message: 'Account deleted.' })
})

router.post('/login', authLimiter, async (request, response) => {
  const email = readEmail(request.body?.email)
  const password = request.body?.password
  if (!email || typeof password !== 'string' || password.length > 128) {
    return response.status(400).json({ error: 'Enter a valid email and password.' })
  }

  const user = await User.findOne({ email })
    .select('_id email name passwordHash passwordSalt verifiedAt')
    .lean()

  const hasPassword = typeof user?.passwordHash === 'string' && typeof user.passwordSalt === 'string'
  const actual = await scrypt(password, hasPassword ? user.passwordSalt : dummyPasswordSalt, 64)
  if (!user || !hasPassword) return response.status(401).json({ error: 'Email or password is incorrect.' })

  const expected = Buffer.from(user.passwordHash, 'hex')
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return response.status(401).json({ error: 'Email or password is incorrect.' })
  }
  if (!user.verifiedAt) {
    return response.status(403).json({
      error: 'Verify your email before signing in.',
      verificationRequired: true,
      email: user.email,
    })
  }

  await createSession(user._id, request, response)
  return response.json({ user: safeUser(user) })
})

router.get('/me', requireAuth, (request, response) => {
  return response.json({ user: request.user })
})

router.get('/sessions', requireAuth, authLimiter, async (request, response) => {
  const sessions = await Session.find({
    userId: request.user.id,
    expiresAt: { $gt: new Date() },
  })
    .select('_id userAgent ip createdAt lastUsedAt')
    .sort({ createdAt: -1, _id: -1 })
    .lean()

  return response.json({
    sessions: sessions.map((session) => ({
      id: String(session._id),
      device: parseUserAgent(session.userAgent),
      ip: session.ip || 'Unknown IP',
      location: describeSessionIp(session.ip),
      createdAt: session.createdAt ?? null,
      lastUsedAt: session.lastUsedAt ?? null,
      current: String(session._id) === request.sessionId,
    })),
  })
})

router.delete('/sessions/:id', requireAuth, authLimiter, async (request, response) => {
  if (!/^[\da-f]{24}$/i.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid session ID.' })
  }

  const session = await Session.findOneAndDelete({
    _id: request.params.id,
    userId: request.user.id,
  }).select('_id').lean()
  if (!session) return response.status(404).json({ error: 'Session not found.' })

  const current = String(session._id) === request.sessionId
  if (current) clearSessionCookie(response)
  return response.json({
    message: current ? 'This session has been signed out.' : 'Session revoked.',
    current,
  })
})

router.post('/sessions/revoke-others', requireAuth, authLimiter, async (request, response) => {
  const result = await Session.deleteMany({
    userId: request.user.id,
    _id: { $ne: request.sessionId },
  })
  return response.json({ revoked: result.deletedCount })
})

router.post('/logout', async (request, response) => {
  const token = readCookie(request, sessionCookie)
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) })
  clearSessionCookie(response)
  return response.json({ message: 'Signed out.' })
})

export default router
