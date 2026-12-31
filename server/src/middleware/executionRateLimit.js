import { rateLimit } from 'express-rate-limit'

export const executionRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Too many code execution requests. Please wait one minute.',
  },
})
