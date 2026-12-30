import { useEffect, useRef } from 'react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import { MonacoBinding } from 'y-monaco'
import { createLocalDocument } from '../lib/localDocument.js'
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
  JavaScript: { id: 'javascript', extension: 'js', starter: '// Write your solution here\n\n' },
  TypeScript: { id: 'typescript', extension: 'ts', starter: '// Write your solution here\n\n' },
  Python: { id: 'python', extension: 'py', starter: '# Write your solution here\n\n' },
  Java: { id: 'java', extension: 'java', starter: 'class Solution {\n    \n}\n' },
  'C++': { id: 'cpp', extension: 'cpp', starter: '// Write your solution here\n\n' },
  Go: { id: 'go', extension: 'go', starter: 'package main\n\n' },
  Rust: { id: 'rust', extension: 'rs', starter: '// Write your solution here\n\n' },
  SQL: { id: 'sql', extension: 'sql', starter: '-- Write your query here\n\n' },
}

export default function CodeEditor({ language, roomId }) {
  const container = useRef(null)
  const editor = useRef(null)
  const currentLanguage = useRef(language)
  currentLanguage.current = language

  useEffect(() => {
    const definition = editorLanguages[currentLanguage.current] || editorLanguages.JavaScript
    const { doc, text } = createLocalDocument(definition.starter)
    const model = monaco.editor.createModel('', definition.id)
    const instance = monaco.editor.create(container.current, {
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
    const binding = new MonacoBinding(text, model, new Set([instance]))
    editor.current = instance
    return () => {
      binding.destroy()
      instance.dispose()
      model.dispose()
      doc.destroy()
      editor.current = null
    }
  }, [roomId])

  useEffect(() => {
    const definition = editorLanguages[language]
    const model = editor.current?.getModel()
    if (definition && model) monaco.editor.setModelLanguage(model, definition.id)
  }, [language])

  return <div className="monaco-host" ref={container} />
}
