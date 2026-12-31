
import { useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import { MonacoBinding } from 'y-monaco'
import { io } from 'socket.io-client'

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
const [isRunning, setIsRunning] = useState(false)
const [output, setOutput] = useState('')
const [stdin, setStdin] = useState('')
const [executionStatus, setExecutionStatus] = useState('idle')

currentLanguage.current = language
function handleClearOutput() {
  setOutput('')
  setExecutionStatus('idle')
}
  async function handleRunCode() {
    if (!editor.current || isRunning) return

    const code = editor.current.getValue()

    setIsRunning(true)
    setExecutionStatus('running')
    setOutput('Running your code...')

    try {
      const response = await fetch(
        '/api/execute/' + encodeURIComponent(roomId) + '/run',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            language,
            code,
            stdin,
          }),
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Code execution failed.')
      }

      const compileOutput = result.compile
        ? (result.compile.stderr || result.compile.output || '')
        : ''

      const runOutput = result.run
        ? (result.run.stdout || '') +
          (result.run.stderr || '')
        : ''
      const hasError =
  Boolean(result.compile?.stderr) ||
  Boolean(result.run?.stderr) ||
  (result.run?.code !== 0 && result.run?.code !== undefined)

setExecutionStatus(hasError ? 'error' : 'success')

setOutput(
  [compileOutput, runOutput].filter(Boolean).join('\n') ||
    'Program executed successfully. No output.',
)
} catch (error) {
  setExecutionStatus('error')
  setOutput('Error: ' + error.message)
} finally {
  setIsRunning(false)
}
  }

  useEffect(() => {
    const controller = new AbortController()

    let disposed = false
    let saveTimer
    let doc
    let instance
    let model
    let binding
    let socket
    let roomJoined = false
    let updateHandler
    let remoteUpdateHandler
    let connectHandler
    let disconnectHandler
    let connectErrorHandler

    async function initializeEditor() {
      try {
        setSaveStatus('Loading saved code...')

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

        Y.applyUpdate(doc, decodeUpdate(result.update))

        const definition =
          editorLanguages[currentLanguage.current] || editorLanguages.JavaScript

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

        // Connect to the authenticated Socket.IO server.
        socket = io({
          withCredentials: true,
          autoConnect: false,
        })

        connectHandler = () => {
          roomJoined = false
          setSaveStatus('Connecting to live collaboration...')

          socket.emit('room:join', roomId, (joinResult) => {
            if (disposed) return

            if (!joinResult?.ok) {
              roomJoined = false
              setSaveStatus('Live sync unavailable; changes still autosave.')
              return
            }

            try {
              // Merge the latest server state into this editor.
              Y.applyUpdate(
                doc,
                decodeUpdate(joinResult.update),
                socket,
              )

              roomJoined = true
              setSaveStatus('Live collaboration connected')
            } catch {
              roomJoined = false
              setSaveStatus('Live sync failed; changes still autosave.')
            }
          })
        }

        remoteUpdateHandler = (payload) => {
          if (
            disposed ||
            !roomJoined ||
            payload?.roomId !== roomId ||
            typeof payload.update !== 'string'
          ) {
            return
          }

          try {
            Y.applyUpdate(doc, decodeUpdate(payload.update), socket)
          } catch {
            setSaveStatus('Received an invalid update.')
          }
        }

        disconnectHandler = () => {
          roomJoined = false

          if (!disposed) {
            setSaveStatus('Live sync reconnecting; changes still autosave.')
          }
        }

        connectErrorHandler = () => {
          roomJoined = false

          if (!disposed) {
            setSaveStatus('Live sync unavailable; changes still autosave.')
          }
        }

        socket.on('connect', connectHandler)
        socket.on('document:update', remoteUpdateHandler)
        socket.on('disconnect', disconnectHandler)
        socket.on('connect_error', connectErrorHandler)

        // Save local edits and send incremental Yjs updates.
        updateHandler = (update, origin) => {
          // Remote updates are already persisted by the server.
          if (origin === socket) return

          clearTimeout(saveTimer)
          setSaveStatus('Unsaved changes...')

          if (socket.connected && roomJoined) {
            socket.emit(
              'document:update',
              {
                roomId,
                update: encodeUpdate(update),
              },
              (saveResult) => {
                if (disposed) return

                if (!saveResult?.ok) {
                  setSaveStatus(
                    'Live update failed; retrying with autosave.',
                  )
                }
              },
            )
          }

          // Keep REST autosave as a persistence fallback.
          saveTimer = setTimeout(async () => {
            try {
              const fullUpdate = Y.encodeStateAsUpdate(doc)

              const saveResponse = await fetch(
                '/api/rooms/' + encodeURIComponent(roomId) + '/document',
                {
                  method: 'PUT',
                  credentials: 'same-origin',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    update: encodeUpdate(fullUpdate),
                  }),
                  signal: controller.signal,
                },
              )

              const saveResult = await saveResponse.json()

              if (!saveResponse.ok) {
                throw new Error(saveResult.message || 'Could not save code.')
              }

              if (!disposed && !roomJoined) {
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
          updateHandler(Y.encodeStateAsUpdate(doc), null)
        } else {
          setSaveStatus('Connecting to live collaboration...')
        }

        socket.connect()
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

      if (socket) {
        if (connectHandler) socket.off('connect', connectHandler)
        if (remoteUpdateHandler) socket.off('document:update', remoteUpdateHandler)
        if (disconnectHandler) socket.off('disconnect', disconnectHandler)
        if (connectErrorHandler) socket.off('connect_error', connectErrorHandler)

        socket.disconnect()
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

 
<div
  style={{
    display: 'flex',
    gap: '10px',
    padding: '10px 12px',
    background: '#171923',
    borderBottom: '1px solid #303044',
  }}
>
  <button
    onClick={handleRunCode}
    disabled={isRunning}
    style={{
      background: isRunning ? '#555' : '#7c3aed',
      color: '#fff',
      border: 'none',
      borderRadius: '6px',
      padding: '9px 20px',
      cursor: isRunning ? 'not-allowed' : 'pointer',
      fontWeight: '600',
    }}
  >
    {isRunning ? 'Running...' : '▶ Run Code'}
  </button>

  <button
    onClick={handleClearOutput}
    disabled={isRunning}
    style={{
      background: '#303044',
      color: '#fff',
      border: '1px solid #45455a',
      borderRadius: '6px',
      padding: '9px 20px',
      cursor: isRunning ? 'not-allowed' : 'pointer',
    }}
  >
    Clear Output
  </button>
</div>
<div className="monaco-host" ref={container} />
<div style={{ padding: '12px', background: '#11131c' }}>
  <label
    style={{
      display: 'block',
      color: '#aaa',
      fontSize: '12px',
      marginBottom: '6px',
    }}
  >
    Custom Input (stdin)
  </label>

  <textarea
    value={stdin}
    onChange={(event) => setStdin(event.target.value)}
    placeholder="Enter input for your program..."
    rows={3}
    style={{
      width: '100%',
      boxSizing: 'border-box',
      background: '#1b1d29',
      color: '#fff',
      border: '1px solid #39394d',
      borderRadius: '6px',
      padding: '10px',
      resize: 'vertical',
    }}
  />
<div
  style={{
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '12px',
    marginBottom: '8px',
  }}
>
  <span style={{ color: '#aaa', fontSize: '12px' }}>
    OUTPUT
  </span>
  <span
  style={{
    fontSize: '12px',
    fontWeight: '600',
    color:
      executionStatus === 'success'
        ? '#4ade80'
        : executionStatus === 'error'
          ? '#f87171'
          : executionStatus === 'running'
            ? '#facc15'
            : '#aaa',
  }}
>
  {executionStatus === 'success'
    ? '● SUCCESS'
    : executionStatus === 'error'
      ? '● ERROR'
      : executionStatus === 'running'
        ? '● RUNNING'
        : '● READY'}
</span>
</div>

  <pre
    style={{
      minHeight: '55px',
      maxHeight: '220px',
      overflow: 'auto',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
      background: '#090b12',
      color: '#d4d4d8',
      padding: '12px',
      borderRadius: '6px',
      fontSize: '13px',
    }}
  >
    {output || 'Your program output will appear here.'}
  </pre>
</div>
    </div>
  )
}
