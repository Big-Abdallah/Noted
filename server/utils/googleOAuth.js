import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { googleClientId, googleClientSecret, googleRedirectUri, sessionSecret } from '../config.js'
import { readCookie } from './session.js'

const flowCookieName = 'noted_google_flow'
const flowCookiePath = '/api/auth/google'
const flowDurationMs = 10 * 60 * 1000

function equalStrings(left, right) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

export function createGoogleFlow() {
  const verifier = randomBytes(32).toString('base64url')
  return {
    state: randomBytes(32).toString('base64url'),
    nonce: randomBytes(32).toString('base64url'),
    verifier,
    challenge: createHash('sha256').update(verifier).digest('base64url'),
    issuedAt: Date.now(),
  }
}

export function appendGoogleFlowCookie(response, flow) {
  const payload = Buffer.from(JSON.stringify(flow)).toString('base64url')
  const signature = createHmac('sha256', sessionSecret).update(payload).digest('base64url')
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.append(
    'Set-Cookie',
    `${flowCookieName}=${payload}.${signature}; HttpOnly; SameSite=Lax; Path=${flowCookiePath}; Max-Age=600${secure}`,
  )
}

export function clearGoogleFlowCookie(response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.append(
    'Set-Cookie',
    `${flowCookieName}=; HttpOnly; SameSite=Lax; Path=${flowCookiePath}; Max-Age=0${secure}`,
  )
}

export function readGoogleFlowCookie(request) {
  const value = readCookie(request, flowCookieName)
  if (!value || value.length > 4096) return null

  const parts = value.split('.')
  if (parts.length !== 2) return null
  const [payload, suppliedSignature] = parts
  const expectedSignature = createHmac('sha256', sessionSecret).update(payload).digest()
  const actualSignature = Buffer.from(suppliedSignature, 'base64url')
  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(expectedSignature, actualSignature)
  ) {
    return null
  }

  try {
    const flow = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    const age = Date.now() - flow.issuedAt
    if (
      !flow ||
      typeof flow.state !== 'string' ||
      typeof flow.nonce !== 'string' ||
      typeof flow.verifier !== 'string' ||
      !Number.isFinite(flow.issuedAt) ||
      age < 0 ||
      age > flowDurationMs
    ) {
      return null
    }
    return flow
  } catch {
    return null
  }
}

export function googleStateMatches(expected, actual) {
  return typeof expected === 'string' &&
    typeof actual === 'string' &&
    equalStrings(expected, actual)
}

export async function exchangeGoogleCode(code, verifier) {
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: googleClientId,
      client_secret: googleClientSecret,
      redirect_uri: googleRedirectUri,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!tokenResponse.ok) throw new Error('Google token exchange failed.')

  const tokenBody = await tokenResponse.json()
  if (!tokenBody || typeof tokenBody.id_token !== 'string' || tokenBody.id_token.length > 16_384) {
    throw new Error('Google did not return a valid ID token.')
  }

  const tokenParts = tokenBody.id_token.split('.')
  if (tokenParts.length !== 3) throw new Error('Google returned a malformed ID token.')

  // The token is received directly from Google's token endpoint over TLS; its signature is not re-verified here.
  const claims = JSON.parse(Buffer.from(tokenParts[1], 'base64url').toString('utf8'))
  if (!claims || typeof claims !== 'object' || Array.isArray(claims)) {
    throw new Error('Google returned invalid ID token claims.')
  }

  return claims
}

export function validateGoogleClaims(claims, nonce) {
  const validIssuer = claims.iss === 'accounts.google.com' ||
    claims.iss === 'https://accounts.google.com'
  return validIssuer &&
    claims.aud === googleClientId &&
    typeof claims.exp === 'number' &&
    Number.isFinite(claims.exp) &&
    claims.exp > Date.now() / 1000 &&
    typeof claims.nonce === 'string' &&
    googleStateMatches(nonce, claims.nonce) &&
    claims.email_verified === true &&
    typeof claims.email === 'string' &&
    typeof claims.sub === 'string' &&
    claims.sub.length > 0 &&
    claims.sub.length <= 255
}

export function getGoogleAuthorizationUrl(flow) {
  if (!googleClientId || !googleClientSecret || !googleRedirectUri) return null

  new URL(googleRedirectUri)
  const authorizationUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  authorizationUrl.search = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: googleRedirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: flow.challenge,
    code_challenge_method: 'S256',
    state: flow.state,
    nonce: flow.nonce,
  }).toString()
  return authorizationUrl.toString()
}
