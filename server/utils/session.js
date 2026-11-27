import { createHash, randomBytes } from 'node:crypto'
import Session from '../models/Session.js'
import { sessionCookie, sessionDurationMs } from '../config.js'

export function readCookie(request, name) {
  const cookies = request.headers.cookie?.split(';') ?? []
  for (const cookie of cookies) {
    const [key, ...value] = cookie.trim().split('=')
    if (key === name) return value.join('=')
  }
  return null
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function setSessionCookie(response, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.setHeader(
    'Set-Cookie',
    `${sessionCookie}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(sessionDurationMs / 1000)}${secure}`,
  )
}

export function clearSessionCookie(response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.setHeader(
    'Set-Cookie',
    `${sessionCookie}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`,
  )
}

export function parseUserAgent(userAgent) {
  if (typeof userAgent !== 'string' || !userAgent.trim()) return 'Unknown device'

  const browserMatchers = [
    [/\b(?:Edg|EdgA|EdgiOS|Edge)\//, 'Edge'],
    [/\bOPR\//, 'Opera'],
    [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
    [/\b(?:Chrome|CriOS)\//, 'Chrome'],
    [/\bSafari\//, 'Safari'],
    [/\b(?:MSIE|Trident)\//, 'Internet Explorer'],
  ]
  const operatingSystemMatchers = [
    [/\bAndroid\b/i, 'Android'],
    [/\b(?:iPhone|iPad|iPod)\b|Macintosh.*Mobile/i, 'iOS'],
    [/\bWindows NT\b/i, 'Windows'],
    [/\b(?:Mac OS X|Macintosh)\b/i, 'macOS'],
    [/\bCrOS\b/i, 'Chrome OS'],
    [/\bLinux\b/i, 'Linux'],
  ]
  const browser = browserMatchers.find(([pattern]) => pattern.test(userAgent))?.[1]
  const operatingSystem = operatingSystemMatchers.find(([pattern]) => pattern.test(userAgent))?.[1]

  if (!browser && !operatingSystem) return 'Unknown device'
  return `${browser || 'Unknown browser'} on ${operatingSystem || 'Unknown OS'}`
}

export function describeSessionIp(rawIp) {
  if (typeof rawIp !== 'string' || !rawIp.trim()) return 'Unknown location'
  const ip = rawIp.trim().replace(/^::ffff:/, '')
  if (ip === '127.0.0.1' || ip === '::1') return 'Local device (localhost)'
  if (
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    ip.startsWith('fc') ||
    ip.startsWith('fd')
  ) {
    return `Local network (${ip})`
  }
  return `IP ${ip}`
}

export async function createSession(userId, request, response) {
  const token = randomBytes(32).toString('base64url')
  const now = new Date()
  const expiresAt = new Date(now.getTime() + sessionDurationMs)
  const userAgent = request.get('user-agent') || ''
  await Session.create({
    tokenHash: hashToken(token),
    userId,
    expiresAt,
    userAgent: userAgent.slice(0, 255),
    ip: request.ip || '',
    createdAt: now,
    lastUsedAt: now,
  })
  setSessionCookie(response, token)
}
