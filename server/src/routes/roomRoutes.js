import { Router } from 'express'
import { createRoom, getRoom, joinRoom, validateRoomId, validateRoomInput } from '../controllers/roomController.js'
import { requireAuth } from '../middleware/authenticate.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.js'

const router = Router()

router.post('/', requireTrustedOrigin, validateRoomInput, requireAuth, requireDatabase, createRoom)
router.get('/:roomId', validateRoomId, requireAuth, requireDatabase, getRoom)
router.post('/:roomId/join', requireTrustedOrigin, validateRoomId, requireAuth, requireDatabase, joinRoom)

export default router
