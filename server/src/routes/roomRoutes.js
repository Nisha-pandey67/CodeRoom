
import { Router } from 'express'
import {
  createRoom,
  getRoom,
  validateRoomId,
  validateRoomInput,
} from '../controllers/roomController.js'
import {
  createInvitation,
  revokeInvitation,
  redeemInvitation,
} from '../controllers/invitationController.js'
import {
  getDocument,
  updateDocument,
} from '../controllers/documentController.js'
import { requireAuth } from '../middleware/authenticate.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { requireRoomMember } from '../middleware/requireRoomMember.js'
import { requireRoomOwner } from '../middleware/requireRoomOwner.js'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.js'

const router = Router()

// Create a room
router.post(
  '/',
  requireTrustedOrigin,
  validateRoomInput,
  requireAuth,
  requireDatabase,
  createRoom,
)

// Create an invitation (owner only)
router.post(
  '/:roomId/invitations',
  requireTrustedOrigin,
  validateRoomId,
  requireAuth,
  requireDatabase,
  requireRoomOwner,
  createInvitation,
)

// Revoke an invitation (owner only)
router.delete(
  '/:roomId/invitations/:invitationId',
  requireTrustedOrigin,
  validateRoomId,
  requireAuth,
  requireDatabase,
  requireRoomOwner,
  revokeInvitation,
)

// Redeem an invitation
router.post(
  '/:roomId/invitations/redeem',
  requireTrustedOrigin,
  validateRoomId,
  requireAuth,
  requireDatabase,
  redeemInvitation,
)

// Load a room document (members only)
router.get(
  '/:roomId/document',
  validateRoomId,
  requireAuth,
  requireDatabase,
  requireRoomMember,
  getDocument,
)

// Save a room document (members only)
router.put(
  '/:roomId/document',
  requireTrustedOrigin,
  validateRoomId,
  requireAuth,
  requireDatabase,
  requireRoomMember,
  updateDocument,
)

// Get room details (members only)
router.get(
  '/:roomId',
  validateRoomId,
  requireAuth,
  requireDatabase,
  requireRoomMember,
  getRoom,
)

export default router
