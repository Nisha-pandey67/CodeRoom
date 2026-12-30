import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import { clearAuthCookie, createAuthToken, getJwtSecret, setAuthCookie } from '../src/config/auth.js'

test('JWT secret validation rejects missing, short, and placeholder values', () => {
  const originalSecret = process.env.JWT_SECRET
  try {
    delete process.env.JWT_SECRET
    assert.throws(getJwtSecret, { code: 'AUTH_CONFIGURATION_MISSING' })
    process.env.JWT_SECRET = 'short'
    assert.throws(getJwtSecret, { code: 'AUTH_CONFIGURATION_MISSING' })
    process.env.JWT_SECRET = 'replace_with_a_secure_random_secret_at_least_32_characters'
    assert.throws(getJwtSecret, { code: 'AUTH_CONFIGURATION_MISSING' })
    process.env.JWT_SECRET = 's'.repeat(32)
    assert.equal(getJwtSecret(), 's'.repeat(32))
  } finally {
    if (originalSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = originalSecret
  }
})

test('JWTs use a fixed algorithm, issuer, and eight-hour lifetime', () => {
  const secret = 'j'.repeat(48)
  const token = createAuthToken('507f1f77bcf86cd799439011', secret)
  const claims = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'coderoom' })

  assert.equal(claims.sub, '507f1f77bcf86cd799439011')
  assert.equal(claims.exp - claims.iat, 8 * 60 * 60)
})

test('session cookie stays HTTP-only and works on localhost while secure in production', () => {
  const originalEnvironment = process.env.NODE_ENV
  let cookie
  let cleared
  const response = {
    cookie: (_name, _value, options) => { cookie = options },
    clearCookie: (_name, options) => { cleared = options },
  }

  try {
    process.env.NODE_ENV = 'development'
    setAuthCookie(response, 'test-token')
    assert.equal(cookie.httpOnly, true)
    assert.equal(cookie.sameSite, 'lax')
    assert.equal(cookie.secure, false)

    process.env.NODE_ENV = 'production'
    setAuthCookie(response, 'test-token')
    assert.equal(cookie.secure, true)
    clearAuthCookie(response)
    assert.equal(cleared.httpOnly, true)
    assert.equal(cleared.sameSite, 'lax')
    assert.equal(cleared.secure, true)
  } finally {
    if (originalEnvironment === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = originalEnvironment
  }
})

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = 'http://127.0.0.1:' + server.address().port
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

test('registration rejects invalid names, email addresses, and passwords', async () => {
  const response = await fetch(baseUrl + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ name: 'A', email: 'not-an-email', password: 'short' }),
  })
  const result = await response.json()

  assert.equal(response.status, 400)
  assert.equal(result.message, 'Please check your registration details.')
  assert.equal(result.details.length, 3)
})

test('login validates required credentials', async () => {
  const response = await fetch(baseUrl + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ email: 'not-an-email' }),
  })

  assert.equal(response.status, 400)
})

test('current-user and room routes require an authenticated session', async () => {
  const sessionResponse = await fetch(baseUrl + '/api/auth/me')
  const roomResponse = await fetch(baseUrl + '/api/rooms/72b6a68d-aa45-4b35-9b56-06e2f4c3e01a')

  assert.equal(sessionResponse.status, 401)
  assert.equal(roomResponse.status, 401)
})

test('state-changing endpoints reject requests without a trusted browser origin', async () => {
  const response = await fetch(baseUrl + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://untrusted.example' },
    body: JSON.stringify({ name: 'Test User', email: 'test@example.test', password: 'this is a long test password' }),
  })

  assert.equal(response.status, 403)
})

test('registration accepts a long passphrase without composition rules', async () => {
  const response = await fetch(baseUrl + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({
      name: 'Test User',
      email: 'test@example.test',
      password: 'correct horse battery',
    }),
  })

  assert.equal(response.status, 503)
})

test('login and registration are rate limited by client address', async () => {
  let loginResponse
  for (let index = 0; index < 12; index += 1) {
    loginResponse = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ email: 'not-an-email', password: 'x' }),
    })
  }
  assert.equal(loginResponse.status, 429)

  let registrationResponse
  for (let index = 0; index < 7; index += 1) {
    registrationResponse = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ name: 'A', email: 'bad', password: 'short' }),
    })
  }
  assert.equal(registrationResponse.status, 429)
})
