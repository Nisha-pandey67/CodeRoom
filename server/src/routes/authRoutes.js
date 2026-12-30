import { Router } from 'express'
import { currentUser, login, logout, register } from '../controllers/authController.js'
import { requireAuth } from '../middleware/authenticate.js'
import { loginRateLimit, registrationRateLimit } from '../middleware/authRateLimit.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.js'
import { validateLogin, validateRegistration } from '../middleware/authValidation.js'

const router = Router()

router.post('/register', requireTrustedOrigin, registrationRateLimit, validateRegistration, requireDatabase, register)
router.post('/login', requireTrustedOrigin, loginRateLimit, validateLogin, requireDatabase, login)
router.post('/logout', requireTrustedOrigin, logout)
router.get('/me', requireAuth, currentUser)

export default router
