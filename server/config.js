import 'dotenv/config'

export const port = Number(process.env.PORT || 3000)
export const sessionSecret = process.env.APP_SECRET
export const googleClientId = process.env.GOOGLE_CLIENT_ID
export const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET
export const googleRedirectUri = process.env.GOOGLE_REDIRECT_URI
export const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/'
export const mongoDatabase = process.env.MONGODB_DB || 'noted'
export const sessionCookie = 'noted_session'
export const sessionDurationMs = 7 * 24 * 60 * 60 * 1000
export const otpDurationMs = 10 * 60 * 1000
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error('APP_SECRET must be set to a random value of at least 32 characters.')
}

export const mailConfigured = Boolean(
  process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.MAIL_FROM,
)
