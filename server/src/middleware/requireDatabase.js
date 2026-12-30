import { isDatabaseConnected } from '../config/database.js'

export function requireDatabase(_request, response, next) {
  if (!isDatabaseConnected()) {
    return response.status(503).json({
      message: 'Room storage is unavailable. Configure and connect MongoDB, then try again.',
    })
  }

  next()
}
