import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { createAuthToken, clearAuthCookie, getJwtSecret, setAuthCookie } from '../config/auth.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

const bcryptRounds = 12

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  }
}

export const register = asyncHandler(async (request, response) => {
  const secret = getJwtSecret()
  const passwordHash = await bcrypt.hash(request.body.password, bcryptRounds)
  const user = await User.create({
    name: request.body.name,
    email: request.body.email,
    passwordHash,
  })

  setAuthCookie(response, createAuthToken(user._id, secret))
  response.status(201).json({ user: publicUser(user) })
})

export const login = asyncHandler(async (request, response) => {
  const secret = getJwtSecret()
  const user = await User.findOne({ email: request.body.email }).select('+passwordHash')
  const passwordMatches = user && await bcrypt.compare(request.body.password, user.passwordHash)

  if (!passwordMatches) {
    return response.status(401).json({ message: 'Email or password is incorrect.' })
  }

  setAuthCookie(response, createAuthToken(user._id, secret))
  response.json({ user: publicUser(user) })
})

export function logout(_request, response) {
  clearAuthCookie(response)
  response.json({ message: 'You have signed out.' })
}

export function currentUser(request, response) {
  response.json({ user: publicUser(request.user) })
}
