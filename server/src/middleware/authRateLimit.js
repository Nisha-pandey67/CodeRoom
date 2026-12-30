import { rateLimit } from 'express-rate-limit'

function createLimiter(limit, message, identifier) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    identifier,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message },
  })
}

export const registrationRateLimit = createLimiter(
  5,
  'Too many account creation attempts. Try again in 15 minutes.',
  'registration',
)

export const loginRateLimit = createLimiter(
  10,
  'Too many sign-in attempts. Try again in 15 minutes.',
  'login',
)
