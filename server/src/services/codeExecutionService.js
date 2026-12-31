const RUNTIMES = {
  JavaScript: { language: 'javascript', version: '20.11.1', extension: 'js' },
  TypeScript: { language: 'typescript', version: '5.0.3', extension: 'ts' },
  Python: { language: 'python', version: '3.12.0', extension: 'py' },
  Java: { language: 'java', version: '15.0.2', extension: 'java' },
  'C++': { language: 'c++', version: '10.2.0', extension: 'cpp' },
  Go: { language: 'go', version: '1.16.2', extension: 'go' },
  Rust: { language: 'rust', version: '1.68.2', extension: 'rs' },
  SQL: { language: 'sqlite3', version: '3.36.0', extension: 'sql' },
}

export async function executeCode({ language, code, stdin = '' }) {
  const runtime = RUNTIMES[language]

  if (!runtime) {
    throw new Error('Unsupported programming language.')
  }

  const response = await fetch('http://127.0.0.1:2000/api/v2/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      language: runtime.language,
      version: runtime.version,
      files: [
        {
          name: `main.${runtime.extension}`,
          content: code,
        },
      ],
      stdin,
      args: [],
      compile_timeout: 10000,
      run_timeout: 3000,
    }),
  })

  if (!response.ok) {
    throw new Error('Code execution service is unavailable.')
  }

  return response.json()
}