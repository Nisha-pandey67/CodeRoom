import { useState } from 'react'
import AuthLayout from '../components/AuthLayout.jsx'

export default function RegisterPage({ onAuthenticated, onNavigate, onNavigateHome }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())

    if (values.password !== values.confirmPassword) {
      setError('The passwords do not match.')
      setBusy(false)
      return
    }

    delete values.confirmPassword

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message || 'Account creation failed.')
      onAuthenticated(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Make room for good ideas."
      description="Create your CodeRoom account to start collaborating."
      alternateLabel="Already have an account?"
      alternateText="Sign in"
      alternateAction={() => onNavigate('/login')}
      onNavigateHome={onNavigateHome}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>Your name
          <input autoComplete="name" name="name" type="text" minLength="2" maxLength="60" placeholder="Alex Morgan" required />
        </label>
        <label>Email address
          <input autoComplete="email" name="email" type="email" maxLength="254" placeholder="you@example.com" required />
        </label>
        <label>Password
          <input autoComplete="new-password" name="password" type="password" minLength="15" maxLength="72" placeholder="At least 15 characters" required />
        </label>
        <label>Confirm password
          <input autoComplete="new-password" name="confirmPassword" type="password" minLength="15" maxLength="72" placeholder="Enter your password again" required />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} <span aria-hidden="true">↗</span></button>
      </form>
    </AuthLayout>
  )
}
