import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLocalDocument } from '../src/lib/localDocument.js'

test('local document contains starter text and emits changes', () => {
  const { doc, text } = createLocalDocument('let value = 1')
  const changes = []
  const observer = (event) => changes.push(event.delta)
  text.observe(observer)
  text.insert(text.length, ';')
  assert.equal(text.toString(), 'let value = 1;')
  assert.equal(changes.length, 1)
  text.unobserve(observer)
  doc.destroy()
})

test('separate room documents do not share edits', () => {
  const first = createLocalDocument('first')
  const second = createLocalDocument('second')
  first.text.insert(0, 'updated ')
  assert.equal(first.text.toString(), 'updated first')
  assert.equal(second.text.toString(), 'second')
  first.doc.destroy()
  second.doc.destroy()
})
