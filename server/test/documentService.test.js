import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDocumentService } from '../src/services/documentService.js'
import * as Y from 'yjs'

function memoryStore() {
  const records = new Map()
  return {
    async find(roomId) {
      const record = records.get(roomId)
      return record ? { ...record, state: Buffer.from(record.state) } : null
    },
    async insert(roomId, state) {
      if (records.has(roomId)) throw Object.assign(new Error('Duplicate'), { code: 11000 })
      records.set(roomId, { state: Buffer.from(state), revision: 1 })
    },
    async replace(roomId, revision, state) {
      const record = records.get(roomId)
      if (!record || record.revision !== revision) return false
      records.set(roomId, { state: Buffer.from(state), revision: revision + 1 })
      return true
    },
  }
}

test('missing rooms start with an empty document and save and restore updates', async () => {
  const service = createDocumentService(memoryStore())
  const { doc, revision } = await service.loadDocument('room-a')
  assert.equal(revision, 0)
  doc.getText('code').insert(0, 'hello')
  assert.equal(await service.saveDocument('room-a', doc), 1)

  const restored = await service.loadDocument('room-a')
  assert.equal(restored.doc.getText('code').toString(), 'hello')
  restored.doc.getText('code').insert(5, ' world')
  assert.equal(await service.saveDocument('room-a', restored.doc), 2)
  const updated = await service.loadDocument('room-a')
  assert.equal(updated.doc.getText('code').toString(), 'hello world')
  for (const item of [doc, restored.doc, updated.doc]) item.destroy()
})

test('rooms remain separate and concurrent saves merge Yjs updates', async () => {
  const service = createDocumentService(memoryStore())
  const first = new Y.Doc()
  const second = new Y.Doc()
  first.getText('code').insert(0, 'A')
  second.getText('code').insert(0, 'B')
  await Promise.all([
    service.saveDocument('room-a', first),
    service.saveDocument('room-a', second),
  ])
  const restored = await service.loadDocument('room-a')
  const value = restored.doc.getText('code').toString()
  assert.equal(value.length, 2)
  assert.ok(value.includes('A') && value.includes('B'))
  const other = await service.loadDocument('room-b')
  assert.equal(other.doc.getText('code').toString(), '')
  for (const doc of [first, second, restored.doc, other.doc]) doc.destroy()
})

test('find failures are returned to the caller', async () => {
  const failure = new Error('Storage unavailable')
  const service = createDocumentService({ find: async () => { throw failure } })
  const doc = new Y.Doc()
  await assert.rejects(service.loadDocument('room-a'), failure)
  await assert.rejects(service.saveDocument('room-a', doc), failure)
  doc.destroy()
})

// Capture both snapshots before allowing either save to proceed.
function holdFirstTwoReads(store) {
  let release
  const barrier = new Promise((resolve) => { release = resolve })
  const reads = []
  return {
    reads,
    store: {
      ...store,
      async find(roomId) {
        const snapshot = await store.find(roomId)
        reads.push(snapshot?.revision ?? 0)
        if (reads.length <= 2) {
          if (reads.length === 2) release()
          await barrier
        }
        return snapshot
      },
    },
  }
}

test('conflicting revisions are retried with both edits preserved', async (t) => {
  const base = memoryStore()
  const baseline = new Y.Doc()
  const first = new Y.Doc()
  const second = new Y.Doc()
  t.after(() => { baseline.destroy(); first.destroy(); second.destroy() })
  baseline.getText('code').insert(0, 'base')
  const initial = Y.encodeStateAsUpdate(baseline)
  await base.insert('room-a', Buffer.from(initial))
  Y.applyUpdate(first, initial)
  Y.applyUpdate(second, initial)
  first.getText('code').insert(4, 'A')
  second.getText('code').insert(4, 'B')

  const controlled = holdFirstTwoReads(base)
  const replacements = []
  const service = createDocumentService({
    ...controlled.store,
    async replace(roomId, revision, state) {
      const success = await base.replace(roomId, revision, state)
      replacements.push({ revision, success })
      return success
    },
  })
  const revisions = await Promise.all([
    service.saveDocument('room-a', first),
    service.saveDocument('room-a', second),
  ])
  assert.deepEqual(revisions.sort((a, b) => a - b), [2, 3])
  assert.deepEqual(controlled.reads, [1, 1, 2])
  assert.deepEqual(replacements, [
    { revision: 1, success: true },
    { revision: 1, success: false },
    { revision: 2, success: true },
  ])
  const restored = await service.loadDocument('room-a')
  t.after(() => restored.doc.destroy())
  const code = restored.doc.getText('code').toString()
  assert.equal(restored.revision, 3)
  assert.ok(code.startsWith('base'))
  assert.equal(code.length, 6)
  assert.ok(code.includes('A') && code.includes('B'))
})

test('simultaneous initial inserts retry after a duplicate key', async (t) => {
  const base = memoryStore()
  const controlled = holdFirstTwoReads(base)
  const inserts = []
  const service = createDocumentService({
    ...controlled.store,
    async insert(roomId, state) {
      try {
        await base.insert(roomId, state)
        inserts.push('success')
      } catch (error) {
        inserts.push(error.code)
        throw error
      }
    },
  })
  const first = new Y.Doc()
  const second = new Y.Doc()
  t.after(() => { first.destroy(); second.destroy() })
  first.getText('code').insert(0, 'A')
  second.getText('code').insert(0, 'B')
  const revisions = await Promise.all([
    service.saveDocument('room-a', first),
    service.saveDocument('room-a', second),
  ])
  assert.deepEqual(revisions.sort((a, b) => a - b), [1, 2])
  assert.deepEqual(inserts, ['success', 11000])
  assert.deepEqual(controlled.reads, [0, 0, 1])
  const restored = await service.loadDocument('room-a')
  t.after(() => restored.doc.destroy())
  const code = restored.doc.getText('code').toString()
  assert.equal(code.length, 2)
  assert.ok(code.includes('A') && code.includes('B'))
})

test('save rejects after eight unsuccessful revision attempts', async (t) => {
  const doc = new Y.Doc()
  t.after(() => doc.destroy())
  const state = Buffer.from(Y.encodeStateAsUpdate(doc))
  let reads = 0
  let replacements = 0
  const service = createDocumentService({
    async find() { reads += 1; return { state, revision: 1 } },
    async replace() { replacements += 1; return false },
  })
  await assert.rejects(service.saveDocument('room-a', doc), /changed repeatedly during saving/)
  assert.equal(reads, 8)
  assert.equal(replacements, 8)
})

test('insert failure propagates to the caller', async (t) => {
  const doc = new Y.Doc()
  t.after(() => doc.destroy())
  const failure = new Error('Insert failed')
  const service = createDocumentService({
    async find() { return null },
    async insert() { throw failure },
  })
  await assert.rejects(service.saveDocument('room-a', doc), (error) => error === failure)
})

test('replace failure propagates to the caller', async (t) => {
  const doc = new Y.Doc()
  t.after(() => doc.destroy())
  const state = Buffer.from(Y.encodeStateAsUpdate(doc))
  const failure = new Error('Replace failed')
  const service = createDocumentService({
    async find() { return { state, revision: 1 } },
    async replace() { throw failure },
  })
  await assert.rejects(service.saveDocument('room-a', doc), (error) => error === failure)
})
