
import Room from '../models/Room.js'
import { asyncHandler } from './asyncHandler.js'

export const requireRoomMember = asyncHandler(async (request, response, next) => {
  const room = await Room.findOne({
    roomId: request.params.roomId,
    legacy: false,
    memberIds: request.user._id,
  })

  if (!room) {
    return response.status(404).json({ message: 'Room not found.' })
  }

  request.room = room
  next()
})
