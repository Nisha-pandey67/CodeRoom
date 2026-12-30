import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../models/User.js'
import { getJwtSecret } from '../config/auth.js'
import { isDatabaseConnected } from '../config/database.js'
import { asyncHandler } from './asyncHandler.js'

function readSessionToken(request) {
  const cookie = request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('coderoom_session='))

  return cookie?.slice('coderoom_session='.length)
}

export const requireAuth = asyncHandler(async (request, response, next) => {
  const token = readSessionToken(request)
  if (!token) {
    return response.status(401).json({ message: 'Please sign in to continue.' })
  }

  if (!isDatabaseConnected()) {
    return response.status(503).json({ message: 'Account storage is unavailable. Please try again shortly.' })
  }

  let secret
  try {
    secret = getJwtSecret()
  } catch (error) {
    return next(error)
  }

  let payload
  try {
    payload = jwt.verify(token, secret, { issuer: 'coderoom', algorithms: ['HS256'] })
  } catch {
    return response.status(401).json({ message: 'Your session is invalid or expired. Please sign in again.' })
  }

  if (!payload || typeof payload !== 'object' || typeof payload.sub !== 'string' || !mongoose.isValidObjectId(payload.sub)) {
    return response.status(401).json({ message: 'Your session is invalid or expired. Please sign in again.' })
  }

  const user = await User.findById(payload.sub)
  if (!user) {
    return response.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' })
  }

  request.user = user
  next()
})
