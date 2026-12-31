import { Router } from 'express'
import { runCode } from '../controllers/codeExecutionController.js'
import { requireAuth } from '../middleware/authenticate.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { requireRoomMember } from '../middleware/requireRoomMember.js'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.js'
import { validateRoomId } from '../controllers/roomController.js'
import { executionRateLimit } from '../middleware/executionRateLimit.js'

const router = Router()

router.post(
  '/:roomId/run',
  requireTrustedOrigin,
  validateRoomId,
  requireAuth,
  requireDatabase,
  requireRoomMember,
  executionRateLimit,
  runCode,
)

export default router