import jwt from 'jsonwebtoken'

const tokenLifetime = '8h'

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim()
  if (!secret || secret.length < 32 || secret.startsWith('replace_with_')) {
    const error = new Error('Authentication is not configured.')
    error.statusCode = 503
    error.code = 'AUTH_CONFIGURATION_MISSING'
    throw error
  }

  return secret
}

export function createAuthToken(userId, secret = getJwtSecret()) {
  return jwt.sign({ sub: userId.toString() }, secret, {
    algorithm: 'HS256',
    expiresIn: tokenLifetime,
    issuer: 'coderoom',
  })
}

export function setAuthCookie(response, token) {
  response.cookie('coderoom_session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  })
}

export function clearAuthCookie(response) {
  response.clearCookie('coderoom_session', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  })
}
