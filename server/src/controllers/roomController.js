import { randomUUID } from 'node:crypto'
import Room, { PROGRAMMING_LANGUAGES } from '../models/Room.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

export const createRoom = asyncHandler(async (request, response) => {
  const room = await Room.create({
    roomId: randomUUID(),
    roomName: request.body.roomName,
    creatorName: request.user.name,
    participants: [request.user.name],
    programmingLanguage: request.body.programmingLanguage || 'JavaScript',
    status: 'active',
  })

  response.status(201).json({ room })
})

export const getRoom = asyncHandler(async (request, response) => {
  const room = await Room.findOne({ roomId: request.params.roomId })

  if (!room) {
    return response.status(404).json({ message: 'Room not found.' })
  }

  response.json({ room })
})

export const joinRoom = asyncHandler(async (request, response) => {
  const existingRoom = await Room.findOne({ roomId: request.params.roomId })

  if (!existingRoom) {
    return response.status(404).json({ message: 'Room not found.' })
  }

  if (existingRoom.status !== 'active') {
    return response.status(409).json({ message: 'This room is no longer active.' })
  }

  await Room.updateOne(
    { roomId: request.params.roomId, status: 'active' },
    { $addToSet: { participants: request.user.name } },
  )

  const room = await Room.findOne({ roomId: request.params.roomId })
  response.json({ room })
})

export function validateRoomInput(request, response, next) {
  const body = request.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return response.status(400).json({ message: 'Request body must be a JSON object.' })
  }

  const roomName = typeof body.roomName === 'string' ? body.roomName.trim() : ''
  const programmingLanguage = body.programmingLanguage || 'JavaScript'
  const details = []

  if (roomName.length < 3 || roomName.length > 80) {
    details.push('roomName must be between 3 and 80 characters.')
  }
  if (!PROGRAMMING_LANGUAGES.includes(programmingLanguage)) {
    details.push('programmingLanguage must be one of: ' + PROGRAMMING_LANGUAGES.join(', ') + '.')
  }

  if (details.length > 0) {
    return response.status(400).json({ message: 'Please check the room details.', details })
  }

  request.body = { roomName, programmingLanguage }
  next()
}

export function validateRoomId(request, response, next) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  if (!isUuid.test(request.params.roomId)) {
    return response.status(400).json({ message: 'roomId must be a valid room ID.' })
  }

  next()
}
