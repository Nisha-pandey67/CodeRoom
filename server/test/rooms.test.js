
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import app from '../src/app.js'
import Room from '../src/models/Room.js'

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = 'http://127.0.0.1:' + server.address().port
})

after(async () => {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    )
  }
})

test('health endpoint reports the database as disconnected when no connection exists', async () => {
  const response = await fetch(baseUrl + '/api/health')
  const result = await response.json()

  assert.equal(response.status, 200)
  assert.equal(result.status, 'degraded')
  assert.equal(result.database, 'disconnected')
})

test('room creation validates its room name and language', async () => {
  const response = await fetch(baseUrl + '/api/rooms', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:5173',
    },
    body: JSON.stringify({
      roomName: 'x',
      programmingLanguage: 'Cobol',
    }),
  })
  const result = await response.json()

  assert.equal(response.status, 400)
  assert.equal(result.message, 'Please check the room details.')
  assert.equal(result.details.length, 2)
})

test('room creation and invitation operations require authentication', async () => {
  const headers = {
    'Content-Type': 'application/json',
    Origin: 'http://localhost:5173',
  }

  const createResponse = await fetch(baseUrl + '/api/rooms', {
    method: 'POST',
    headers,
    body: JSON.stringify({ roomName: 'Pairing session' }),
  })
  const createResult = await createResponse.json()

  assert.equal(createResponse.status, 401)
  assert.match(createResult.message, /sign in/i)

  const roomId = '72b6a68d-aa45-4b35-9b56-06e2f4c3e01a'

  const invitationResponse = await fetch(
    baseUrl + '/api/rooms/' + roomId + '/invitations',
    {
      method: 'POST',
      headers,
    },
  )

  assert.equal(invitationResponse.status, 401)

  const redeemResponse = await fetch(
    baseUrl + '/api/rooms/' + roomId + '/invitations/redeem',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ token: 'invalid-test-token' }),
    },
  )

  assert.equal(redeemResponse.status, 401)
})

test('room IDs are validated before access checks', async () => {
  const badIdResponse = await fetch(baseUrl + '/api/rooms/not-a-room-id')
  assert.equal(badIdResponse.status, 400)

  const badInvitationIdResponse = await fetch(
    baseUrl + '/api/rooms/not-a-room-id/invitations',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
    },
  )

  assert.equal(badInvitationIdResponse.status, 400)
})

test('room model supplies the default participants, language, date, and status', async () => {
  const room = new Room({
    roomId: '72b6a68d-aa45-4b35-9b56-06e2f4c3e01a',
    roomName: 'Pairing session',
    creatorName: 'Alex',
    participants: ['Alex'],
  })

  await room.validate()

  assert.deepEqual(room.participants, ['Alex'])
  assert.equal(room.programmingLanguage, 'JavaScript')
  assert.equal(room.status, 'active')
  assert.ok(room.createdAt instanceof Date)
})
