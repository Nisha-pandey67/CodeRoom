import * as Y from 'yjs'

// Each open room gets its own document. Nothing is sent over the network.
export function createLocalDocument(initialText = '') {
  const doc = new Y.Doc()
  const text = doc.getText('code')
  if (initialText) text.insert(0, initialText)
  return { doc, text }
}
