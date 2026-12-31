
import { useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import { MonacoBinding } from 'y-monaco'

import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution'
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution'
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution'
import 'monaco-editor/esm/vs/basic-languages/go/go.contribution'
import 'monaco-editor/esm/vs/basic-languages/rust/rust.contribution'
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution'

import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import TypeScriptWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker'

self.MonacoEnvironment = {
  getWorker(_moduleId, label) {
    return label === 'typescript' || label === 'javascript'
      ? new TypeScriptWorker()
      : new EditorWorker()
  },
}

export const editorLanguages = {
  JavaScript: {
    id: 'javascript',
    extension: 'js',
    starter: '// Write your solution here\n\n',
  },
  TypeScript: {
    id: 'typescript',
    extension: 'ts',
    starter: '// Write your solution here\n\n',
  },
  Python: {
    id: 'python',
    extension: 'py',
    starter: '# Write your solution here\n\n',
  },
  Java: {
    id: 'java',
    extension: 'java',
    starter: 'class Solution {\n    \n}\n',
  },
  'C++': {
    id: 'cpp',
    extension: 'cpp',
    starter: '// Write your solution here\n\n',
  },
  Go: {
    id: 'go',
    extension: 'go',
    starter: 'package main\n\n',
  },
  Rust: {
    id: 'rust',
    extension: 'rs',
    starter: '// Write your solution here\n\n',
  },
  SQL: {
    id: 'sql',
    extension: 'sql',
    starter: '-- Write your query here\n\n',
  },
}

function decodeUpdate(encoded) {
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}

function encodeUpdate(update) {
  let binary = ''

  for (let index = 0; index < update.length; index += 1) {
    binary += String.fromCharCode(update[index])
  }

  return btoa(binary)
}

export default function CodeEditor({ language, roomId }) {
  const container = useRef(null)
  const editor = useRef(null)
  const currentLanguage = useRef(language)
  const [saveStatus, setSaveStatus] = useState('Loading saved code...')

  currentLanguage.current = language

  useEffect(() => {
    const controller = new AbortController()

    let disposed = false
    let saveTimer
    let doc
    let instance
    let model
    let binding
    let updateHandler

    async function initializeEditor() {
      try {
        setSaveStatus('Loading saved code...')

        // Load the previously saved Yjs document.
        const response = await fetch(
          '/api/rooms/' + encodeURIComponent(roomId) + '/document',
          {
            credentials: 'same-origin',
            signal: controller.signal,
          },
        )

        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.message || 'Could not load saved code.')
        }

        if (typeof result.update !== 'string') {
          throw new Error('The saved document response is invalid.')
        }

        if (disposed) return

        doc = new Y.Doc()
        const text = doc.getText('code')

        // Restore the saved document before opening the editor.
        Y.applyUpdate(doc, decodeUpdate(result.update))

        const definition =
          editorLanguages[currentLanguage.current] || editorLanguages.JavaScript

        // Only create starter code when this room has never been saved.
        const isNewDocument = result.revision === 0 && text.length === 0

        if (isNewDocument) {
          text.insert(0, definition.starter)
        }

        model = monaco.editor.createModel(
          text.toString(),
          definition.id,
        )

        instance = monaco.editor.create(container.current, {
          model,
          theme: 'vs-dark',
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: 14,
          lineHeight: 23,
          scrollBeyondLastLine: false,
          padding: { top: 18, bottom: 18 },
          ariaLabel: 'Interview code editor',
        })

        binding = new MonacoBinding(text, model, new Set([instance]))
        editor.current = instance

        // Save document changes automatically.
        updateHandler = () => {
          clearTimeout(saveTimer)

          setSaveStatus('Unsaved changes...')

          saveTimer = setTimeout(async () => {
            try {
              const update = Y.encodeStateAsUpdate(doc)

              const saveResponse = await fetch(
                '/api/rooms/' + encodeURIComponent(roomId) + '/document',
                {
                  method: 'PUT',
                  credentials: 'same-origin',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    update: encodeUpdate(update),
                  }),
                  signal: controller.signal,
                },
              )

              const saveResult = await saveResponse.json()

              if (!saveResponse.ok) {
                throw new Error(saveResult.message || 'Could not save code.')
              }

              if (!disposed) {
                setSaveStatus('All changes saved')
              }
            } catch (error) {
              if (!disposed && error.name !== 'AbortError') {
                setSaveStatus('Save failed: ' + error.message)
              }
            }
          }, 700)
        }

        doc.on('update', updateHandler)

        if (isNewDocument) {
          updateHandler()
        } else {
          setSaveStatus('All changes saved')
        }
      } catch (error) {
        if (!disposed && error.name !== 'AbortError') {
          setSaveStatus('Error: ' + error.message)
        }
      }
    }

    initializeEditor()

    return () => {
      disposed = true
      controller.abort()
      clearTimeout(saveTimer)

      if (doc && updateHandler) {
        doc.off('update', updateHandler)
      }

      binding?.destroy()
      instance?.dispose()
      model?.dispose()
      doc?.destroy()

      editor.current = null
    }
  }, [roomId])

  useEffect(() => {
    const definition = editorLanguages[language]
    const model = editor.current?.getModel()

    if (definition && model) {
      monaco.editor.setModelLanguage(model, definition.id)
    }
  }, [language])

  return (
    <div>
      <div
        role="status"
        style={{
          padding: '8px 12px',
          fontSize: '12px',
          color: '#aaa',
        }}
      >
        {saveStatus}
      </div>

      <div className="monaco-host" ref={container} />
    </div>
  )
}
