
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { test } from 'node:test'
import * as Y from 'yjs'
import app from '../src/app.js'
import { connectDatabase } from '../src/config/database.js'
import Room from '../src/models/Room.js'
import RoomDocument from '../src/models/RoomDocument.js'
import User from '../src/models/User.js'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

test('account authentication protects MongoDB-backed room creation and invitation-based joining', {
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
  let ownerDoc
  let restoredDoc

  const suffix = randomUUID()
  const ownerEmail = 'coderoom-owner-' + suffix + '@example.test'
  const guestEmail = 'coderoom-guest-' + suffix + '@example.test'
  const ownerPassword = 'Owner-Test-Password-2026!'
  const guestPassword = 'Guest-Test-Password-2026!'

  let testFailed = false

  try {
    const invalidLoginResponse = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: ownerEmail,
        password: ownerPassword,
      }),
    })

    assert.equal(invalidLoginResponse.status, 401)

    const ownerRegisterResponse = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        name: 'Atlas Test Owner',
        email: ownerEmail,
        password: ownerPassword,
      }),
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
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: ownerEmail,
        password: 'Not-the-correct-password!',
      }),
    })

    assert.equal(wrongPasswordResponse.status, 401)

    const invalidTokenResponse = await fetch(baseUrl + '/api/auth/me', {
      headers: {
        Cookie: 'coderoom_session=not-a-valid-token',
      },
    })

    assert.equal(invalidTokenResponse.status, 401)

    const validLoginResponse = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: ownerEmail,
        password: ownerPassword,
      }),
    })

    const loggedIn = await validLoginResponse.json()

    assert.equal(validLoginResponse.status, 200)
    assert.equal(loggedIn.user.email, ownerEmail)

    const loggedInCookie = validLoginResponse.headers.get('set-cookie')?.split(';')[0]

    assert.ok(loggedInCookie)

    const ownerSessionResponse = await fetch(baseUrl + '/api/auth/me', {
      headers: {
        Cookie: loggedInCookie,
      },
    })

    assert.equal(ownerSessionResponse.status, 200)

    const guestRegisterResponse = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        name: 'Atlas Test Guest',
        email: guestEmail,
        password: guestPassword,
      }),
    })

    assert.equal(guestRegisterResponse.status, 201)

    const guestCookie = guestRegisterResponse.headers.get('set-cookie')?.split(';')[0]

    assert.ok(guestCookie)

    // Owner creates a room.
    const createResponse = await fetch(baseUrl + '/api/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: loggedInCookie,
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        roomName: 'Temporary Atlas API test',
        programmingLanguage: 'JavaScript',
      }),
    })

    const created = await createResponse.json()
    roomId = created.room?.roomId

    assert.equal(createResponse.status, 201)
    assert.equal(created.room.roomName, 'Temporary Atlas API test')
    assert.equal(created.room.creatorId, storedOwner._id.toString())
    assert.deepEqual(created.room.memberIds, [storedOwner._id.toString()])
    assert.equal(created.room.legacy, false)
    assert.deepEqual(created.room.participants, ['Atlas Test Owner'])

    // Guest cannot access the room before receiving an invitation.
    const guestBeforeInvite = await fetch(baseUrl + '/api/rooms/' + roomId, {
      headers: {
        Cookie: guestCookie,
      },
    })

    assert.equal(guestBeforeInvite.status, 404)

    // Guest cannot load or save a document before joining.
    const guestDocumentBeforeJoin = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/document',
      {
        headers: { Cookie: guestCookie },
      },
    )

    assert.equal(guestDocumentBeforeJoin.status, 404)

    const guestSaveBeforeJoin = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/document',
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ update: 'AQID' }),
      },
    )

    assert.equal(guestSaveBeforeJoin.status, 404)

    // Guest cannot create an invitation.
    const guestCreateInvite = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations',
      {
        method: 'POST',
        headers: {
          Cookie: guestCookie,
          Origin: 'http://localhost:5173',
        },
      },
    )

    assert.equal(guestCreateInvite.status, 404)

    // Owner creates the invitation that the guest will redeem.
    const invitationResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations',
      {
        method: 'POST',
        headers: {
          Cookie: loggedInCookie,
          Origin: 'http://localhost:5173',
        },
      },
    )

    const invitationResult = await invitationResponse.json()

    assert.equal(invitationResponse.status, 201)
    assert.ok(invitationResult.invitation.token)
    assert.ok(invitationResult.invitation.invitationId)
    assert.equal(invitationResult.invitation.roomId, roomId)

    const invitationToken = invitationResult.invitation.token

    // Create a second invitation to test revocation.
    const revokedInviteResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations',
      {
        method: 'POST',
        headers: {
          Cookie: loggedInCookie,
          Origin: 'http://localhost:5173',
        },
      },
    )

    const revokedInvite = await revokedInviteResponse.json()

    assert.equal(revokedInviteResponse.status, 201)

    // Owner revokes the second invitation.
    const revokeResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations/' +
        revokedInvite.invitation.invitationId,
      {
        method: 'DELETE',
        headers: {
          Cookie: loggedInCookie,
          Origin: 'http://localhost:5173',
        },
      },
    )

    assert.equal(revokeResponse.status, 200)

    // Create a third invitation to test expiration.
    const expiredInviteResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations',
      {
        method: 'POST',
        headers: {
          Cookie: loggedInCookie,
          Origin: 'http://localhost:5173',
        },
      },
    )

    const expiredInvite = await expiredInviteResponse.json()

    assert.equal(expiredInviteResponse.status, 201)

    // Expire the invitation directly in the test database.
    const expireResult = await Room.updateOne(
      {
        roomId,
        'invitations.invitationId': expiredInvite.invitation.invitationId,
      },
      {
        $set: {
          'invitations.$.expiresAt': new Date(Date.now() - 1000),
        },
      },
    )

    assert.equal(expireResult.modifiedCount, 1)

    // A revoked invitation must be rejected.
    const revokedRedeemResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations/redeem',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          token: revokedInvite.invitation.token,
        }),
      },
    )

    assert.equal(revokedRedeemResponse.status, 404)

    // An expired invitation must also be rejected.
    const expiredRedeemResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations/redeem',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          token: expiredInvite.invitation.token,
        }),
      },
    )

    assert.equal(expiredRedeemResponse.status, 404)

    // Guest redeems the valid invitation.
    const redeemResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations/redeem',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          token: invitationToken,
        }),
      },
    )

    const redeemed = await redeemResponse.json()

    assert.equal(redeemResponse.status, 200)
    assert.equal(redeemed.room.roomId, roomId)
    assert.deepEqual(
      redeemed.room.participants,
      ['Atlas Test Owner', 'Atlas Test Guest'],
    )

    // Document endpoints require authentication.
    const unauthenticatedDocumentResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/document',
    )

    assert.equal(unauthenticatedDocumentResponse.status, 401)

    // Owner can save a Yjs document.
    ownerDoc = new Y.Doc()
    ownerDoc.getText('code').insert(0, 'console.log("Hello CodeRoom")')

    const ownerUpdate = Buffer.from(
      Y.encodeStateAsUpdate(ownerDoc),
    ).toString('base64')

    const saveDocumentResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/document',
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Cookie: loggedInCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ update: ownerUpdate }),
      },
    )

    const savedDocument = await saveDocumentResponse.json()

    assert.equal(saveDocumentResponse.status, 200)
    assert.equal(savedDocument.revision, 1)

    // Guest can load the document after joining.
    const guestDocumentResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/document',
      {
        headers: { Cookie: guestCookie },
      },
    )

    const loadedDocument = await guestDocumentResponse.json()

    assert.equal(guestDocumentResponse.status, 200)

    restoredDoc = new Y.Doc()
    Y.applyUpdate(
      restoredDoc,
      new Uint8Array(Buffer.from(loadedDocument.update, 'base64')),
    )

    assert.equal(
      restoredDoc.getText('code').toString(),
      'console.log("Hello CodeRoom")',
    )

    // Invalid document updates are rejected.
    const invalidDocumentResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/document',
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Cookie: loggedInCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ update: 'not-valid-base64!' }),
      },
    )

    assert.equal(invalidDocumentResponse.status, 400)

    // Guest can access the room after redemption.
    const persistedResponse = await fetch(baseUrl + '/api/rooms/' + roomId, {
      headers: {
        Cookie: guestCookie,
      },
    })

    const persisted = await persistedResponse.json()

    assert.equal(persistedResponse.status, 200)
    assert.deepEqual(
      persisted.room.participants,
      ['Atlas Test Owner', 'Atlas Test Guest'],
    )

    // Invitation cannot be reused.
    const reusedResponse = await fetch(
      baseUrl + '/api/rooms/' + roomId + '/invitations/redeem',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: guestCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          token: invitationToken,
        }),
      },
    )

    assert.equal(reusedResponse.status, 404)

    // Logout guest.
    const logoutResponse = await fetch(baseUrl + '/api/auth/logout', {
      method: 'POST',
      headers: {
        Cookie: guestCookie,
        Origin: 'http://localhost:5173',
      },
    })

    assert.equal(logoutResponse.status, 200)

    const logoutCookie = logoutResponse.headers.get('set-cookie') || ''
    const hasZeroMaxAge = /Max-Age=0/i.test(logoutCookie)
    const expiresMatch = logoutCookie.match(/Expires=([^;]+)/i)
    const hasExpiredExpires = expiresMatch && Date.parse(expiresMatch[1]) < Date.now()

    assert.ok(
      hasZeroMaxAge || hasExpiredExpires,
      'Logout should clear the session cookie by expiring it',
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

    if (ownerDoc) ownerDoc.destroy()
    if (restoredDoc) restoredDoc.destroy()

    if (roomId) {
      await attempt('document deletion', () => RoomDocument.deleteOne({ roomId }))
      await attempt('room deletion', () => Room.deleteOne({ roomId }))
    }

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
