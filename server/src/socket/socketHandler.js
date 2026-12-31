
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import * as Y from 'yjs'
import User from '../models/User.js'
import Room from '../models/Room.js'
import { getJwtSecret } from '../config/auth.js'
import { isDatabaseConnected } from '../config/database.js'
import { loadDocument, saveDocument } from '../services/documentService.js'

const ROOM_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const MAX_UPDATE_LENGTH = 100 * 1024

function readSessionToken(cookieHeader) {
  const cookie = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('coderoom_session='))

  return cookie?.slice('coderoom_session='.length)
}

function decodeUpdate(encodedUpdate) {
  if (
    typeof encodedUpdate !== 'string' ||
    encodedUpdate.length === 0 ||
    encodedUpdate.length > MAX_UPDATE_LENGTH ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encodedUpdate)
  ) {
    throw new Error('A valid document update is required.')
  }

  const update = Buffer.from(encodedUpdate, 'base64')

  if (update.toString('base64') !== encodedUpdate) {
    throw new Error('Invalid document update encoding.')
  }

  return new Uint8Array(update)
}

export function configureSocketServer(io) {
  io.use(async (socket, next) => {
    try {
      if (!isDatabaseConnected()) {
        return next(new Error('Account storage is unavailable.'))
      }

      const token = readSessionToken(socket.handshake.headers.cookie)

      if (!token) {
        return next(new Error('Authentication required.'))
      }

      const payload = jwt.verify(token, getJwtSecret(), {
        issuer: 'coderoom',
        algorithms: ['HS256'],
      })

      if (
        !payload ||
        typeof payload !== 'object' ||
        typeof payload.sub !== 'string' ||
        !mongoose.isValidObjectId(payload.sub)
      ) {
        return next(new Error('Invalid session.'))
      }

      const user = await User.findById(payload.sub)

      if (!user) {
        return next(new Error('Session is no longer valid.'))
      }

      socket.data.user = user
      next()
    } catch {
      next(new Error('Authentication failed. Please sign in again.'))
    }
  })

  io.on('connection', (socket) => {
    const joinedRooms = new Set()

    socket.on('room:join', async (roomId, acknowledge) => {
      const reply = typeof acknowledge === 'function' ? acknowledge : () => {}

      try {
        if (typeof roomId !== 'string' || !ROOM_ID_PATTERN.test(roomId)) {
          return reply({ ok: false, message: 'Invalid room ID.' })
        }

        if (!isDatabaseConnected()) {
          return reply({ ok: false, message: 'Database unavailable.' })
        }

        const room = await Room.findOne({
          roomId,
          legacy: false,
          status: 'active',
          memberIds: socket.data.user._id,
        }).select({ roomId: 1 }).lean()

        if (!room) {
          return reply({ ok: false, message: 'Room not found or access denied.' })
        }

        await socket.join(roomId)
        joinedRooms.add(roomId)

        const { doc, revision } = await loadDocument(roomId)

        try {
          reply({
            ok: true,
            update: Buffer.from(Y.encodeStateAsUpdate(doc)).toString('base64'),
            revision,
          })
        } finally {
          doc.destroy()
        }
      } catch {
        reply({ ok: false, message: 'Could not join the room.' })
      }
    })

    socket.on('document:update', async (payload, acknowledge) => {
      const reply = typeof acknowledge === 'function' ? acknowledge : () => {}
      const roomId = payload?.roomId

      if (
        typeof roomId !== 'string' ||
        !joinedRooms.has(roomId) ||
        !socket.rooms.has(roomId)
      ) {
        return reply({ ok: false, message: 'Join the room before sending updates.' })
      }

      let update

      try {
        update = decodeUpdate(payload.update)
      } catch (error) {
        return reply({ ok: false, message: error.message })
      }

      const doc = new Y.Doc()

      try {
        try {
          Y.applyUpdate(doc, update)
        } catch {
          return reply({ ok: false, message: 'The document update is invalid.' })
        }

        const revision = await saveDocument(roomId, doc)

        socket.to(roomId).emit('document:update', {
          roomId,
          update: payload.update,
          revision,
        })

        reply({ ok: true, revision })
      } catch {
        reply({ ok: false, message: 'Could not save the document update.' })
      } finally {
        doc.destroy()
      }
    })

    socket.on('disconnect', () => {
      joinedRooms.clear()
    })
  })
}
