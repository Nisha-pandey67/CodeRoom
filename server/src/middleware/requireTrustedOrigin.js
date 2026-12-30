const localOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

function configuredOrigins() {
  const configured = process.env.CLIENT_ORIGIN
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (configured?.length) return new Set(configured)
  if (process.env.NODE_ENV === 'production') return new Set()
  return localOrigins
}

function requestOrigin(request) {
  const origin = request.get('origin')
  if (origin) return origin

  const referer = request.get('referer')
  if (!referer) return null

  try {
    return new URL(referer).origin
  } catch {
    return null
  }
}

export function requireTrustedOrigin(request, response, next) {
  const origin = requestOrigin(request)
  if (!origin || !configuredOrigins().has(origin)) {
    return response.status(403).json({ message: 'This request origin is not allowed.' })
  }

  next()
}
