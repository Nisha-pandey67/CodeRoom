export function errorHandler(error, _request, response, _next) {
  if (error.statusCode === 503 && error.code === 'AUTH_CONFIGURATION_MISSING') {
    return response.status(503).json({
      message: 'Authentication is not configured. Set a private JWT_SECRET in the root .env file.',
    })
  }

  if (error.name === 'ValidationError') {
    const details = Object.values(error.errors).map((item) => item.message)
    return response.status(400).json({ message: 'Room data is invalid.', details })
  }

  if (error.code === 11000) {
    if (error.keyPattern?.email) {
      return response.status(409).json({ message: 'An account with this email already exists.' })
    }
    return response.status(409).json({ message: 'A record with that ID already exists. Please try again.' })
  }

  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Request body must contain valid JSON.' })
  }

  console.error('Request failed (' + (error.name || 'Error') + ').')
  response.status(500).json({ message: 'An unexpected server error occurred.' })
}
