
import Room from '../models/Room.js'
import { asyncHandler } from './asyncHandler.js'

export const requireRoomOwner = asyncHandler(async (request, response, next) => {
  const room = await Room.findOne({
    roomId: request.params.roomId,
    creatorId: request.user._id,
    legacy: false,
  })

  if (!room) {
    return response.status(404).json({ message: 'Room not found.' })
  }

  request.room = room
  next()
})
