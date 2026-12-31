
import * as Y from 'yjs'
import { loadDocument, saveDocument } from '../services/documentService.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

// Load a room's persisted Yjs document.
export const getDocument = asyncHandler(async (request, response) => {
  const { doc, revision } = await loadDocument(request.room.roomId)

  try {
    const update = Y.encodeStateAsUpdate(doc)

    response.json({
      roomId: request.room.roomId,
      update: Buffer.from(update).toString('base64'),
      revision,
    })
  } finally {
    doc.destroy()
  }
})

// Save a Yjs update for a room.
export const updateDocument = asyncHandler(async (request, response) => {
  const encodedUpdate = request.body?.update

  if (
    typeof encodedUpdate !== 'string' ||
    encodedUpdate.length === 0 ||
    encodedUpdate.length > 100 * 1024 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encodedUpdate)
  ) {
    return response.status(400).json({
      message: 'A valid base64-encoded Yjs update is required.',
    })
  }

  const update = Buffer.from(encodedUpdate, 'base64')

  if (update.toString('base64') !== encodedUpdate) {
    return response.status(400).json({
      message: 'Invalid document update encoding.',
    })
  }

  const doc = new Y.Doc()

  try {
    try {
      Y.applyUpdate(doc, new Uint8Array(update))
    } catch {
      return response.status(400).json({
        message: 'The document update is invalid.',
      })
    }

    const revision = await saveDocument(request.room.roomId, doc)

    response.json({
      message: 'Document saved successfully.',
      revision,
    })
  } finally {
    doc.destroy()
  }
})
