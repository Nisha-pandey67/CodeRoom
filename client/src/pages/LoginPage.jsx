import { useState } from 'react'
import AuthLayout from '../components/AuthLayout.jsx'

export default function LoginPage({ onAuthenticated, onNavigate, onNavigateHome }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message || 'Sign in failed.')
      onAuthenticated(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back."
      description="Sign in to return to your interview rooms."
      alternateLabel="New to CodeRoom?"
      alternateText="Create an account"
      alternateAction={() => onNavigate('/register')}
      onNavigateHome={onNavigateHome}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>Email address
          <input autoComplete="email" name="email" type="email" maxLength="254" placeholder="you@example.com" required />
        </label>
        <label>Password
          <input autoComplete="current-password" name="password" type="password" minLength="15" maxLength="72" placeholder="Enter your password" required />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">↗</span></button>
      </form>
    </AuthLayout>
  )
}
