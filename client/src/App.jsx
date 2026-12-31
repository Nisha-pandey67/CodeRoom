
import { useEffect, useState } from 'react'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import InterviewRoomPage from './pages/InterviewRoomPage.jsx'

const features = [
  { number: '01', title: 'A shared space to think', description: 'Work through the problem side by side, with every idea in sync.', icon: '↗' },
  { number: '02', title: 'Conversation stays close', description: 'Keep questions, context, and code together in one focused room.', icon: '⌁' },
  { number: '03', title: 'Pick up the thread', description: 'Return to the important moments and how the solution took shape.', icon: '◷' },
]

async function readApiResponse(response) {
  const contentType = response.headers.get('content-type') || ''

  if (!contentType.includes('application/json')) {
    await response.text()
    throw new Error(
      'The server returned an unexpected response. Check that the backend is running.',
    )
  }

  return response.json()
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [authUser, setAuthUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [returnTo, setReturnTo] = useState('/')
  const [creatingRoom, setCreatingRoom] = useState(false)
  const [joiningRoom, setJoiningRoom] = useState(false)
  const [creatingInvitation, setCreatingInvitation] = useState(false)
  const [createError, setCreateError] = useState('')
  const [joinError, setJoinError] = useState('')
  const [invitationError, setInvitationError] = useState('')
  const [createdRoom, setCreatedRoom] = useState(null)
  const [invitation, setInvitation] = useState(null)
  const [copyMessage, setCopyMessage] = useState('')

  useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    let active = true

    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) return null
        const result = await readApiResponse(response)
        return result.user
      })
      .then((user) => {
        if (active) setAuthUser(user)
      })
      .catch(() => {
        if (active) setAuthUser(null)
      })
      .finally(() => {
        if (active) setAuthChecked(true)
      })

    return () => {
      active = false
    }
  }, [])

  function navigate(nextPath) {
    window.history.pushState({}, '', nextPath)
    setPath(nextPath)
    window.scrollTo(0, 0)
  }

  function handleAuthenticated(user) {
    setAuthUser(user)
    navigate(returnTo)
    setReturnTo('/')
  }

  async function handleLogout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      })

      const result = await readApiResponse(response)
      if (!response.ok) throw new Error(result.message || 'Sign out failed.')

      setAuthUser(null)
      navigate('/login')
    } catch (error) {
      setJoinError(error.message)
    }
  }

  if (path === '/login') {
    return (
      <LoginPage
        onAuthenticated={handleAuthenticated}
        onNavigate={navigate}
        onNavigateHome={() => navigate('/')}
      />
    )
  }

  if (path === '/register') {
    return (
      <RegisterPage
        onAuthenticated={handleAuthenticated}
        onNavigate={navigate}
        onNavigateHome={() => navigate('/')}
      />
    )
  }

  async function handleCreateRoom(event) {
    event.preventDefault()
    setCreatingRoom(true)
    setCreateError('')
    setInvitation(null)
    setInvitationError('')
    setCreatedRoom(null)

    const form = new FormData(event.currentTarget)
    const payload = Object.fromEntries(form.entries())

    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const result = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(result.message || 'Could not create the room.')
      }

      setCreatedRoom(result.room)
    } catch (error) {
      setCreateError(error.message)
    } finally {
      setCreatingRoom(false)
    }
  }

  async function handleCreateInvitation() {
    if (!createdRoom?.roomId) return

    setCreatingInvitation(true)
    setInvitationError('')
    setInvitation(null)
    setCopyMessage('')

    try {
      const response = await fetch(
        '/api/rooms/' + encodeURIComponent(createdRoom.roomId) + '/invitations',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
        },
      )

      const result = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(result.message || 'Could not create an invitation.')
      }

      if (!result.invitation?.token) {
        throw new Error('The server did not return an invitation token.')
      }

      setInvitation(result.invitation)
    } catch (error) {
      setInvitationError(error.message)
    } finally {
      setCreatingInvitation(false)
    }
  }

  async function handleCopyInvitation() {
    if (!invitation?.token || !invitation?.roomId) return

    const shareText =
      `CodeRoom invitation\nRoom ID: ${invitation.roomId}\nInvitation token: ${invitation.token}`

    try {
      await navigator.clipboard.writeText(shareText)
      setCopyMessage('Invitation details copied. Share them securely.')
    } catch {
      setCopyMessage('Copy unavailable. Select and copy the invitation details manually.')
    }
  }

  async function handleJoinRoom(event) {
    event.preventDefault()
    setJoiningRoom(true)
    setJoinError('')

    const form = new FormData(event.currentTarget)
    const roomId = String(form.get('roomId') || '').trim()
    const token = String(form.get('token') || '').trim()

    if (!roomId || !token) {
      setJoinError('Enter both the room ID and invitation token.')
      setJoiningRoom(false)
      return
    }

    try {
      const response = await fetch(
        '/api/rooms/' + encodeURIComponent(roomId) + '/invitations/redeem',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        },
      )

      const result = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(result.message || 'Could not join the room.')
      }

      if (!result.room?.roomId) {
        throw new Error('The server returned an incomplete room response.')
      }

      navigate('/rooms/' + encodeURIComponent(result.room.roomId))
    } catch (error) {
      setJoinError(error.message)
    } finally {
      setJoiningRoom(false)
    }
  }

  if (path.startsWith('/rooms/')) {
    if (!authChecked) {
      return (
        <main className="workspace-page">
          <div className="workspace-state" role="status">
            Checking your session…
          </div>
        </main>
      )
    }

    const roomId = path.slice('/rooms/'.length)

    if (!authUser) {
      return (
        <main className="workspace-page">
          <div className="workspace-state">
            <h1>Sign in to open this room</h1>
            <button
              className="primary-button"
              type="button"
              onClick={() => {
                setReturnTo(path)
                navigate('/login')
              }}
            >
              Sign in
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => navigate('/')}
            >
              Back to home
            </button>
          </div>
        </main>
      )
    }

    return (
      <InterviewRoomPage
        key={roomId}
        roomId={roomId}
        onLeave={() => navigate('/')}
        onSignIn={() => {
          setAuthUser(null)
          setReturnTo(path)
          navigate('/login')
        }}
      />
    )
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#080b16] text-slate-100">
      <div className="ambient-glow pointer-events-none absolute inset-x-0 top-0 h-[760px]" />

      <nav className="relative mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <a
          className="flex items-center gap-3"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            navigate('/')
          }}
          aria-label="CodeRoom home"
        >
          <span className="brand-mark"><span /></span>
          <span className="text-lg font-semibold tracking-tight">coderoom</span>
        </a>

        <div className="hidden items-center gap-9 text-sm text-slate-400 sm:flex">
          <a className="transition hover:text-white" href="#how-it-works">How it works</a>
          <a className="transition hover:text-white" href="#features">Features</a>
        </div>

        <div className="flex items-center gap-3">
          {authUser ? (
            <>
              <span className="hidden text-xs text-slate-400 sm:block">
                Signed in as {authUser.name}
              </span>
              <button className="nav-cta" onClick={handleLogout} type="button">
                Sign out
              </button>
            </>
          ) : (
            <>
              <a
                className="auth-nav-link"
                href="/login"
                onClick={(event) => {
                  event.preventDefault()
                  navigate('/login')
                }}
              >
                Sign in
              </a>
              <a
                className="nav-cta"
                href="/register"
                onClick={(event) => {
                  event.preventDefault()
                  navigate('/register')
                }}
              >
                Create account <span aria-hidden="true">↗</span>
              </a>
            </>
          )}
        </div>
      </nav>

      <section
        id="top"
        className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.02fr_.98fr] lg:px-10 lg:pb-32 lg:pt-24"
      >
        <div className="max-w-2xl">
          <div className="eyebrow">
            <span className="pulse-dot" /> BUILT FOR BETTER TECHNICAL INTERVIEWS
          </div>

          <h1 className="mt-7 text-5xl font-semibold leading-[1.08] tracking-[-0.055em] sm:text-6xl lg:text-[4.45rem]">
            Great ideas happen <span className="text-gradient">together.</span>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-400">
            A calmer, more collaborative space for coding interviews. Think out loud,
            solve problems side by side, and make the conversation count.
          </p>

          <div id="get-started" className="mt-9 flex flex-wrap items-center gap-4">
            <a
              className="primary-button"
              href={authUser ? '#room-actions' : '/login'}
              onClick={authUser ? undefined : (event) => {
                event.preventDefault()
                navigate('/login')
              }}
            >
              Start a room <span aria-hidden="true">↗</span>
            </a>
            <a className="secondary-button" href="#features">Explore the space</a>
          </div>

          <div className="mt-12 flex items-center gap-3 text-sm text-slate-500">
            <div className="avatar-stack" aria-hidden="true">
              <span>J</span><span>M</span><span>A</span>
            </div>
            <span>A better way to solve it, together.</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] lg:ml-auto">
          <div className="preview-halo" />
          <div className="editor-card">
            <div className="editor-topbar">
              <div className="flex items-center gap-2"><i /><i /><i /></div>
              <div className="room-label"><span className="pulse-dot" /> interview-room-08</div>
              <div className="avatar-stack mini" aria-label="Two participants">
                <span>J</span><span>M</span>
              </div>
            </div>
            <div className="editor-content">
              <div className="file-tab">
                <span className="file-icon">JS</span> solution.js <span className="tab-dot" />
              </div>
              <div className="code-area" aria-label="Decorative code preview">
                <div><span className="line-no">1</span><span className="code-muted">// find the first pair that adds up</span></div>
                <div><span className="line-no">2</span><span><b className="code-purple">function</b> <b className="code-blue">twoSum</b>(nums, target) {'{'}</span></div>
                <div><span className="line-no">3</span><span className="indent"><b className="code-purple">const</b> seen = <b className="code-purple">new</b> <b className="code-blue">Map</b>()</span></div>
                <div><span className="line-no">4</span><span className="indent" /></div>
                <div className="highlight-line"><span className="line-no">5</span><span className="indent"><b className="code-purple">for</b> (<b className="code-purple">let</b> i = <b className="code-orange">0</b>; i &lt; nums.length; i++) {'{'}</span></div>
                <div><span className="line-no">6</span><span className="indent-2"><b className="code-purple">const</b> complement = target - nums[i]</span></div>
                <div><span className="line-no">7</span><span className="indent-2"><b className="code-purple">if</b> (seen.has(complement)) {'{'}</span></div>
                <div><span className="line-no">8</span><span className="indent-3"><b className="code-purple">return</b> [seen.get(complement), i]</span></div>
                <div><span className="line-no">9</span><span className="indent-2">{'}'}</span></div>
                <div><span className="line-no">10</span><span className="indent-2">seen.set(nums[i], i)</span></div>
                <div><span className="line-no">11</span><span className="indent">{'}'}</span></div>
                <div><span className="line-no">12</span><span>{'}'}</span></div>
                <div className="cursor-row"><span className="line-no">13</span><span className="cursor" /><span className="cursor-tag">Maya</span></div>
              </div>
              <div className="editor-status">
                <span>⌘ &nbsp;JavaScript</span><span>Preview <b>●</b></span>
              </div>
            </div>
          </div>

          <div className="chat-float">
            <span className="chat-avatar">J</span>
            <div><span className="chat-name">Jordan</span><p>What if we track the complement?</p></div>
            <span className="chat-time">now</span>
          </div>
          <div className="floating-note"><span>✦</span> Workspace preview</div>
        </div>
      </section>

      <section id="how-it-works" className="relative border-y border-white/[.06] bg-white/[.018]">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-7 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <p className="text-sm font-medium text-slate-300">
            Less interview friction. More room for good thinking.
          </p>
          <div className="flex flex-wrap gap-x-8 gap-y-3 text-xs font-medium uppercase tracking-[.15em] text-slate-500">
            <span><b className="mr-2 text-violet-300">✳</b>Shared editor</span>
            <span><b className="mr-2 text-violet-300">⌁</b>Live conversation</span>
            <span><b className="mr-2 text-violet-300">◷</b>Session replay</span>
          </div>
        </div>
      </section>

      <section id="features" className="relative mx-auto max-w-7xl px-6 py-24 lg:px-10 lg:py-28">
        <div className="mb-12 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="section-kicker">A BETTER INTERVIEW, BY DESIGN</div>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Stay in the flow.</h2>
          </div>
          <p className="max-w-md text-base leading-7 text-slate-400">
            Everything you need to focus on the problem and the person solving it with you.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {features.map((feature) => (
            <article className="feature-card" key={feature.number}>
              <div className="flex items-start justify-between">
                <span className="feature-number">{feature.number}</span>
                <span className="feature-icon">{feature.icon}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="room-actions" className="relative border-y border-white/[.06] bg-white/[.018]">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
          <div className="mb-10">
            <div className="section-kicker">YOUR NEXT CONVERSATION</div>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              Make a room. Bring a teammate.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
              Create an interview room or join one using an invitation from its creator.
            </p>
          </div>

          {!authChecked ? (
            <p className="text-sm text-slate-400">Checking your session…</p>
          ) : !authUser ? (
            <div className="auth-prompt">
              <div>
                <h3>Sign in to use interview rooms</h3>
                <p>Room creation and joining are available to CodeRoom account holders.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button className="primary-button" onClick={() => navigate('/login')} type="button">
                  Sign in
                </button>
                <button className="secondary-button" onClick={() => navigate('/register')} type="button">
                  Create account
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              <form className="room-form-card" onSubmit={handleCreateRoom}>
                <h3>Create an interview room</h3>
                <p className="room-form-hint">Creating as {authUser.name}</p>

                <label>
                  Room name
                  <input
                    name="roomName"
                    type="text"
                    minLength="3"
                    maxLength="80"
                    placeholder="Frontend problem-solving"
                    required
                  />
                </label>

                <label>
                  Programming language
                  <select name="programmingLanguage" defaultValue="JavaScript">
                    <option>JavaScript</option>
                    <option>TypeScript</option>
                    <option>Python</option>
                    <option>Java</option>
                    <option>C++</option>
                    <option>Go</option>
                    <option>Rust</option>
                    <option>SQL</option>
                  </select>
                </label>

                <button className="primary-button w-fit" type="submit" disabled={creatingRoom}>
                  {creatingRoom ? 'Creating…' : 'Create room'} <span aria-hidden="true">↗</span>
                </button>

                {createError && (
                  <p className="form-message error-message" role="alert">{createError}</p>
                )}

                {createdRoom && (
                  <div className="form-message success-message" aria-live="polite">
                    <strong>Room created successfully.</strong>
                    <span>{createdRoom.roomName} · {createdRoom.programmingLanguage}</span>
                    <code>{createdRoom.roomId}</code>

                    <button
                      className="auth-link self-start"
                      type="button"
                      onClick={() => navigate('/rooms/' + encodeURIComponent(createdRoom.roomId))}
                    >
                      Open interview room →
                    </button>

                    <button
                      className="secondary-button w-fit"
                      type="button"
                      onClick={handleCreateInvitation}
                      disabled={creatingInvitation}
                    >
                      {creatingInvitation ? 'Generating invitation…' : 'Generate invitation'}
                    </button>

                    {invitationError && (
                      <p className="error-message" role="alert">{invitationError}</p>
                    )}

                    {invitation && (
                      <div className="mt-3 flex flex-col gap-2">
                        <strong>Invitation ready</strong>
                        <span>Room ID</span>
                        <code>{invitation.roomId}</code>
                        <span>Invitation token</span>
                        <textarea
                          readOnly
                          rows={3}
                          value={invitation.token}
                          aria-label="Invitation token"
                        />
                        <span>
                          Expires: {new Date(invitation.expiresAt).toLocaleString()}
                        </span>
                        <button
                          className="primary-button w-fit"
                          type="button"
                          onClick={handleCopyInvitation}
                        >
                          Copy invitation details
                        </button>
                        {copyMessage && (
                          <span role="status">{copyMessage}</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </form>

              <form className="room-form-card" onSubmit={handleJoinRoom}>
                <h3>Join an interview room</h3>
                <p className="room-form-hint">
                  Ask the room creator for the room ID and invitation token.
                </p>

                <label>
                  Room ID
                  <input
                    name="roomId"
                    type="text"
                    placeholder="Paste the room ID here"
                    required
                  />
                </label>

                <label>
                  Invitation token
                  <textarea
                    name="token"
                    rows={3}
                    placeholder="Paste the invitation token here"
                    required
                  />
                </label>

                <button
                  className="secondary-button w-fit"
                  type="submit"
                  disabled={joiningRoom}
                >
                  {joiningRoom ? 'Joining…' : 'Join room'} <span aria-hidden="true">↗</span>
                </button>

                {joinError && (
                  <p className="form-message error-message" role="alert">{joinError}</p>
                )}
              </form>
            </div>
          )}
        </div>
      </section>

      <footer className="relative border-t border-white/[.06] px-6 py-7 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2025 CodeRoom. Made for better conversations.</span>
          <span>Think together. Build together.</span>
        </div>
      </footer>
    </main>
  )
}

export default App
