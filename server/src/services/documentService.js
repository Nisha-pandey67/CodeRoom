import * as Y from 'yjs'
import RoomDocument from '../models/RoomDocument.js'

// The revision check makes a save conditional on the state we actually read.
const mongoStore = {
  find: (roomId) => RoomDocument.findOne({ roomId }).lean(),
  async insert(roomId, state) {
    await RoomDocument.init()
    return RoomDocument.create({ roomId, state, revision: 1 })
  },
  async replace(roomId, revision, state) {
    const result = await RoomDocument.updateOne(
      { roomId, revision },
      { $set: { state }, $inc: { revision: 1 } },
    )
    return result.modifiedCount === 1
  },
}

function stateBytes(state) {
  if (Buffer.isBuffer(state)) return new Uint8Array(state)
  if (typeof state?.value === 'function') {
    const value = state.value()
    if (value instanceof Uint8Array) return value
  }
  if (state?.buffer instanceof Uint8Array) return state.buffer
  throw new Error('Stored document state is not binary data.')
}

export function createDocumentService(store = mongoStore) {
  async function loadDocument(roomId) {
    const record = await store.find(roomId)
    const doc = new Y.Doc()
    try {
      if (record) Y.applyUpdate(doc, stateBytes(record.state))
      return { doc, revision: record?.revision ?? 0 }
    } catch (error) {
      doc.destroy()
      throw error
    }
  }

  async function saveDocument(roomId, doc) {
    const incoming = Y.encodeStateAsUpdate(doc)

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const record = await store.find(roomId)
      if (!record) {
        try {
          await store.insert(roomId, Buffer.from(incoming))
          return 1
        } catch (error) {
          if (error.code === 11000) continue
          throw error
        }
      }

      // Merge Yjs updates so a stale local document cannot erase other edits.
      const merged = Y.mergeUpdates([stateBytes(record.state), incoming])
      if (await store.replace(roomId, record.revision, Buffer.from(merged))) {
        return record.revision + 1
      }
    }

    throw new Error('Document changed repeatedly during saving. Please retry.')
  }

  return { loadDocument, saveDocument }
}

export const { loadDocument, saveDocument } = createDocumentService()
