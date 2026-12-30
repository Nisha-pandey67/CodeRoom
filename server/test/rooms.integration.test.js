import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { test } from 'node:test'
import app from '../src/app.js'
import { connectDatabase } from '../src/config/database.js'
import Room from '../src/models/Room.js'
import User from '../src/models/User.js'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

test('account authentication protects MongoDB-backed room creation, retrieval, and joining', {
  skip: !process.env.MONGODB_URI?.trim() && 'MONGODB_URI is not configured.',
}, async (context) => {
  const connected = await connectDatabase()
  if (!connected) {
    context.skip('MongoDB did not become reachable; API checks run in the non-database tests.')
    return
  }

  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  let roomId
  const suffix = randomUUID()
  const ownerEmail = 'coderoom-owner-' + suffix + '@example.test'
  const guestEmail = 'coderoom-guest-' + suffix + '@example.test'
  const ownerPassword = 'Owner-Test-Password-2026!'
  const guestPassword = 'Guest-Test-Password-2026!'
  let testFailed = false

  try {
    const invalidLoginResponse = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ email: ownerEmail, password: ownerPassword }),
    })
    assert.equal(invalidLoginResponse.status, 401)

    const ownerRegisterResponse = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ name: 'Atlas Test Owner', email: ownerEmail, password: ownerPassword }),
    })
    const ownerRegistered = await ownerRegisterResponse.json()
    assert.equal(ownerRegisterResponse.status, 201)
    assert.equal(ownerRegistered.user.name, 'Atlas Test Owner')
    assert.equal('password' in ownerRegistered.user, false)
    assert.equal('passwordHash' in ownerRegistered.user, false)
    const ownerCookie = ownerRegisterResponse.headers.get('set-cookie')?.split(';')[0]
    assert.ok(ownerCookie)
    assert.match(ownerRegisterResponse.headers.get('set-cookie'), /HttpOnly/i)
    assert.match(ownerRegisterResponse.headers.get('set-cookie'), /SameSite=Lax/i)
    if (process.env.NODE_ENV === 'production') {
      assert.match(ownerRegisterResponse.headers.get('set-cookie'), /;\s*Secure/i)
    } else {
      assert.doesNotMatch(ownerRegisterResponse.headers.get('set-cookie'), /;\s*Secure/i)
    }
    const ownerToken = ownerCookie.slice('coderoom_session='.length)
    const claims = jwt.decode(ownerToken)
    assert.equal(claims.iss, 'coderoom')
    assert.equal(claims.exp - claims.iat, 8 * 60 * 60)

    const storedOwner = await User.findOne({ email: ownerEmail }).select('+passwordHash')
    assert.ok(storedOwner.passwordHash)
    assert.notEqual(storedOwner.passwordHash, ownerPassword)
    assert.match(storedOwner.passwordHash, /^\$2[aby]\$/)

    const wrongPasswordResponse = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ email: ownerEmail, password: 'Not-the-correct-password!' }),
    })
    assert.equal(wrongPasswordResponse.status, 401)

    const invalidTokenResponse = await fetch(baseUrl + '/api/auth/me', {
      headers: { Cookie: 'coderoom_session=not-a-valid-token' },
    })
    assert.equal(invalidTokenResponse.status, 401)

    const validLoginResponse = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ email: ownerEmail, password: ownerPassword }),
    })
    const loggedIn = await validLoginResponse.json()
    assert.equal(validLoginResponse.status, 200)
    assert.equal(loggedIn.user.email, ownerEmail)
    const loggedInCookie = validLoginResponse.headers.get('set-cookie')?.split(';')[0]
    assert.ok(loggedInCookie)

    const ownerSessionResponse = await fetch(baseUrl + '/api/auth/me', {
      headers: { Cookie: loggedInCookie },
    })
    assert.equal(ownerSessionResponse.status, 200)

    const guestRegisterResponse = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ name: 'Atlas Test Guest', email: guestEmail, password: guestPassword }),
    })
    assert.equal(guestRegisterResponse.status, 201)
    const guestCookie = guestRegisterResponse.headers.get('set-cookie')?.split(';')[0]
    assert.ok(guestCookie)

    const createResponse = await fetch(baseUrl + '/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: loggedInCookie, Origin: 'http://localhost:5173' },
      body: JSON.stringify({
        roomName: 'Temporary Atlas API test',
        programmingLanguage: 'JavaScript',
      }),
    })
    const created = await createResponse.json()
    roomId = created.room?.roomId
    assert.equal(createResponse.status, 201)
    assert.equal(created.room.roomName, 'Temporary Atlas API test')
    assert.deepEqual(created.room.participants, ['Atlas Test Owner'])

    const getResponse = await fetch(baseUrl + '/api/rooms/' + roomId, {
      headers: { Cookie: guestCookie },
    })
    const retrieved = await getResponse.json()
    assert.equal(getResponse.status, 200)
    assert.equal(retrieved.room.roomId, roomId)
    assert.equal(retrieved.room.status, 'active')

    const joinResponse = await fetch(baseUrl + '/api/rooms/' + roomId + '/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: guestCookie, Origin: 'http://localhost:5173' },
      body: JSON.stringify({}),
    })
    const joined = await joinResponse.json()
    assert.equal(joinResponse.status, 200)
    assert.deepEqual(joined.room.participants, ['Atlas Test Owner', 'Atlas Test Guest'])

    const persistedResponse = await fetch(baseUrl + '/api/rooms/' + roomId, {
      headers: { Cookie: guestCookie, Origin: 'http://localhost:5173' },
    })
    const persisted = await persistedResponse.json()
    assert.deepEqual(persisted.room.participants, ['Atlas Test Owner', 'Atlas Test Guest'])

    const logoutResponse = await fetch(baseUrl + '/api/auth/logout', {
      method: 'POST',
      headers: { Cookie: guestCookie, Origin: 'http://localhost:5173' },
    })
    assert.equal(logoutResponse.status, 200)
    const logoutCookie = logoutResponse.headers.get('set-cookie') || ''

const hasZeroMaxAge = /Max-Age=0/i.test(logoutCookie)

const expiresMatch = logoutCookie.match(/Expires=([^;]+)/i)

const hasExpiredExpires =
  expiresMatch && Date.parse(expiresMatch[1]) < Date.now()

assert.ok(
  hasZeroMaxAge || hasExpiredExpires,
  'Logout should clear the session cookie by expiring it'
)
  } catch (error) {
    testFailed = true
    throw error
  } finally {
    const failures = []
    async function attempt(label, action) {
      try {
        await action()
      } catch {
        failures.push(label)
      }
    }

    if (roomId) await attempt('room deletion', () => Room.deleteOne({ roomId }))
    await attempt('owner deletion', () => User.deleteOne({ email: ownerEmail }))
    await attempt('guest deletion', () => User.deleteOne({ email: guestEmail }))
    await attempt('HTTP server closure', () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    }))
    await attempt('MongoDB disconnection', () => mongoose.disconnect())

    if (failures.length) {
      const message = 'Integration test cleanup failed: ' + failures.join(', ')
      if (testFailed) console.error(message)
      else throw new Error(message)
    }
  }
})
