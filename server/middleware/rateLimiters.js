import rateLimit from 'express-rate-limit'

function rateLimitHandler(request, response, _next, options) {
  const resetTime = request.rateLimit?.resetTime
  const remainingMs = resetTime ? resetTime.getTime() - Date.now() : options.windowMs
  const minutes = Math.max(1, Math.ceil(remainingMs / 60_000))
  return response.status(options.statusCode).json({
    error: `Too many attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,
  })
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: rateLimitHandler,
})

export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: rateLimitHandler,
})
