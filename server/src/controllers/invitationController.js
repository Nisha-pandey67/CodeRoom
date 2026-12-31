
import { randomBytes, randomUUID, createHash } from 'node:crypto'
import Room from '../models/Room.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

const INVITATION_LIFETIME_MS = 24 * 60 * 60 * 1000

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

// Create an invitation. Only the room owner can do this.
export const createInvitation = asyncHandler(async (request, response) => {
  const token = randomBytes(32).toString('base64url')
  const invitation = {
    invitationId: randomUUID(),
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
    createdAt: new Date(),
  }

  const result = await Room.updateOne(
    {
      _id: request.room._id,
      creatorId: request.user._id,
      legacy: false,
      status: 'active',
    },
    {
      $push: { invitations: invitation },
    },
  )

  if (result.modifiedCount !== 1) {
    return response.status(404).json({ message: 'Room not found or unavailable.' })
  }

  response.status(201).json({
    invitation: {
      invitationId: invitation.invitationId,
      token,
      roomId: request.room.roomId,
      expiresAt: invitation.expiresAt,
    },
  })
})

// Revoke an invitation. Only the room owner can do this.
export const revokeInvitation = asyncHandler(async (request, response) => {
  const { invitationId } = request.params

  const result = await Room.updateOne(
    {
      _id: request.room._id,
      creatorId: request.user._id,
      legacy: false,
      'invitations.invitationId': invitationId,
    },
    {
      $pull: {
        invitations: { invitationId },
      },
    },
  )

  if (result.modifiedCount !== 1) {
    return response.status(404).json({ message: 'Invitation not found.' })
  }

  response.json({ message: 'Invitation revoked successfully.' })
})

// Redeem an invitation. The operation consumes the token atomically.
export const redeemInvitation = asyncHandler(async (request, response) => {
  const token = typeof request.body?.token === 'string'
    ? request.body.token.trim()
    : ''

  if (!token || token.length > 200) {
    return response.status(400).json({ message: 'A valid invitation token is required.' })
  }

  const tokenHash = hashToken(token)
  const now = new Date()

  const room = await Room.findOneAndUpdate(
    {
      roomId: request.params.roomId,
      legacy: false,
      status: 'active',
      memberIds: { $ne: request.user._id },
      invitations: {
        $elemMatch: {
          tokenHash,
          expiresAt: { $gt: now },
          $or: [
            { userId: { $exists: false } },
            { userId: null },
            { userId: request.user._id },
          ],
        },
      },
    },
    {
      $addToSet: {
        memberIds: request.user._id,
        participants: request.user.name,
      },
      $pull: {
        invitations: { tokenHash },
      },
    },
    {
      new: true,
      runValidators: true,
    },
  )

  if (!room) {
    return response.status(404).json({
      message: 'Invitation is invalid, expired, already used, or unavailable.',
    })
  }

  response.json({
    message: 'You joined the room successfully.',
    room: {
      roomId: room.roomId,
      roomName: room.roomName,
      programmingLanguage: room.programmingLanguage,
      participants: room.participants,
    },
  })
})
