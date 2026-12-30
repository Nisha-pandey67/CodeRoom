import { useEffect, useRef } from 'react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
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

export default function CodeEditor({ language }) {
  const container = useRef(null)
  const editor = useRef(null)
  const models = useRef(new Map())

  useEffect(() => {
    const instance = monaco.editor.create(container.current, {
      model: null,
      theme: 'vs-dark',
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 14,
      lineHeight: 23,
      scrollBeyondLastLine: false,
      padding: { top: 18, bottom: 18 },
      ariaLabel: 'Interview code editor',
    })
    editor.current = instance
    return () => {
      instance.dispose()
      editor.current = null
      for (const model of models.current.values()) model.dispose()
      models.current.clear()
    }
  }, [])

  useEffect(() => {
    const definition = editorLanguages[language]
    if (!definition || !editor.current) return
    if (!models.current.has(language)) {
      models.current.set(language, monaco.editor.createModel(definition.starter, definition.id))
    }
    editor.current.setModel(models.current.get(language))
  }, [language])

  return <div className="monaco-host" ref={container} />
}
