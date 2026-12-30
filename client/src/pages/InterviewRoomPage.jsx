import { lazy, Suspense, useEffect, useState } from 'react'

const CodeEditor = lazy(() => import('../components/CodeEditor.jsx'))
const languages = ['JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'Go', 'Rust', 'SQL']
const roomIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export default function InterviewRoomPage({ roomId, onLeave, onSignIn }) {
  const [room, setRoom] = useState(null)
  const [language, setLanguage] = useState('JavaScript')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [unauthorized, setUnauthorized] = useState(false)
  const [copyMessage, setCopyMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setRoom(null)
    setError('')
    setUnauthorized(false)
    setLoading(true)

    if (!roomIdPattern.test(roomId)) {
      setError('This room ID is invalid. Check the ID and try again.')
      setLoading(false)
      return () => controller.abort()
    }

    async function loadRoom() {
      try {
        const response = await fetch('/api/rooms/' + encodeURIComponent(roomId), {
          credentials: 'same-origin',
          signal: controller.signal,
        })
        if (response.status === 401) {
          setUnauthorized(true)
          setError('Sign in to open this room.')
          return
        }
        const result = await response.json()
        if (!response.ok) throw new Error(result.message || 'Could not load this room.')
        if (!result.room) throw new Error('The room response was incomplete.')
        setRoom(result.room)
        setLanguage(languages.includes(result.room.programmingLanguage) ? result.room.programmingLanguage : 'JavaScript')
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Could not load this room.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadRoom()
    return () => controller.abort()
  }, [roomId])

  async function copyRoomId() {
    try {
      await navigator.clipboard.writeText(roomId)
      setCopyMessage('Room ID copied.')
    } catch {
      setCopyMessage('Copy is unavailable. Select the room ID to copy it manually.')
    }
  }

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <button className="workspace-brand" onClick={onLeave} type="button">
          <span className="brand-mark"><span /></span> coderoom
        </button>
        <span className="workspace-header-label">Interview workspace</span>
        <button className="secondary-button" onClick={onLeave} type="button">Leave room</button>
      </header>

      {loading ? <div className="workspace-state" role="status">Loading interview room…</div> : error ? (
        <div className="workspace-state">
          <h1>Unable to open room</h1>
          <p role="alert">{error}</p>
          {unauthorized && <button className="primary-button" onClick={onSignIn} type="button">Sign in</button>}
          <button className="secondary-button" onClick={onLeave} type="button">Back to home</button>
        </div>
      ) : room && (
        <div className="workspace-body">
          <section className="workspace-heading">
            <div>
              <div className="section-kicker">INTERVIEW ROOM</div>
              <h1>{room.roomName}</h1>
              <p>Created by {room.creatorName} · {room.status}</p>
            </div>
            <div className="room-code-box">
              <span>Room ID</span><code>{room.roomId}</code>
              <button className="auth-link" onClick={copyRoomId} type="button">Copy ID</button>
              <span className="copy-message" role="status">{copyMessage}</span>
            </div>
          </section>
          <div className="workspace-grid">
            <section className="workspace-editor">
              <div className="workspace-toolbar">
                <div><h2>Code editor</h2><p>Local Yjs document · Changes are not synced or saved.</p></div>
                <label>Language
                  <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                    {languages.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
              </div>
              <Suspense fallback={<div className="monaco-host editor-loading" role="status">Loading editor…</div>}>
                <CodeEditor roomId={roomId} language={language} />
              </Suspense>
            </section>
            <aside className="workspace-participants">
              <h2>Participants</h2>
              <p>Names recorded in this room</p>
              <ul>
                {room.participants.map((name, index) => (
                  <li key={name + index}><span className="participant-initial">{name.charAt(0).toUpperCase()}</span>{name}</li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      )}
    </main>
  )
}
