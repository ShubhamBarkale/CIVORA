import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, Eye, EyeOff, Loader2 } from 'lucide-react'
import useAuth from '../hooks/useAuth'

/**
 * LoginPage — admin sign-in screen.
 *
 * Accepts username or email (single field) + password with show/hide toggle.
 * On success, redirects to ?next= (validated as relative path) or /dashboard.
 * If already authenticated, redirects to /dashboard immediately.
 *
 * Error messages come directly from the backend response.data.detail — the
 * backend always returns the same generic string to prevent credential
 * enumeration, so displaying it verbatim is safe.
 */
export default function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword]     = useState('')
  const [showPass, setShowPass]     = useState(false)
  const [error, setError]           = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Redirect away if already authenticated (after session restore completes).
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate('/dashboard', { replace: true })
    }
  }, [isAuthenticated, isLoading, navigate])

  // Resolve the post-login destination from ?next=, allowing only relative paths
  // to prevent open-redirect attacks.
  function getNext() {
    const raw = searchParams.get('next') || ''
    // A safe relative path starts with / and contains no protocol separator.
    if (raw.startsWith('/') && !raw.startsWith('//')) return raw
    return '/dashboard'
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login({ username: identifier.trim(), password })
      navigate(getNext(), { replace: true })
    } catch (err) {
      // Display the backend's generic error message, or a fallback.
      const msg = err?.response?.data?.detail ?? 'Login failed. Please try again.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  // Don't render the form while checking session (avoids flicker for returning users).
  if (isLoading) return null

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ backgroundColor: 'var(--color-bg)' }}
    >
      <div className="card w-full max-w-sm">

        {/* Logo + title */}
        <div className="flex flex-col items-center mb-6">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center mb-3"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            <Building2 size={24} color="#ffffff" strokeWidth={1.75} />
          </div>
          <h1
            className="text-xl font-bold tracking-tight"
            style={{ color: 'var(--color-primary)' }}
          >
            CIVORA
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
            Admin Portal
          </p>
        </div>

        {/* Error banner */}
        {error && (
          <div
            className="text-sm rounded-md px-3 py-2 mb-4"
            style={{
              backgroundColor: '#fef2f2',
              color: 'var(--color-error)',
              border: '1px solid #fecaca',
            }}
            role="alert"
          >
            {error}
          </div>
        )}

        {/* Login form */}
        <form onSubmit={handleSubmit} noValidate>
          {/* Username / email */}
          <div className="mb-4">
            <label
              htmlFor="identifier"
              className="block text-sm font-medium mb-1"
              style={{ color: 'var(--color-text)' }}
            >
              Username or email
            </label>
            <input
              id="identifier"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={submitting}
              className="w-full text-sm rounded-md px-3 py-2 outline-none transition-colors"
              style={{
                border: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-surface)',
                color: 'var(--color-text)',
              }}
              onFocus={(e) => (e.target.style.borderColor = 'var(--color-secondary)')}
              onBlur={(e)  => (e.target.style.borderColor = 'var(--color-border)')}
            />
          </div>

          {/* Password */}
          <div className="mb-6">
            <label
              htmlFor="password"
              className="block text-sm font-medium mb-1"
              style={{ color: 'var(--color-text)' }}
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                className="w-full text-sm rounded-md px-3 py-2 pr-10 outline-none transition-colors"
                style={{
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-surface)',
                  color: 'var(--color-text)',
                }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--color-secondary)')}
                onBlur={(e)  => (e.target.style.borderColor = 'var(--color-border)')}
              />
              {/* Show / hide toggle */}
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--color-text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: '2px' }}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass
                  ? <EyeOff size={16} />
                  : <Eye size={16} />
                }
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting || !identifier.trim() || !password}
            className="btn-primary w-full justify-center"
            style={{ opacity: submitting || !identifier.trim() || !password ? 0.6 : 1 }}
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-xs mt-6" style={{ color: 'var(--color-text-muted)' }}>
          CIVORA Municipal Management Platform
        </p>
      </div>
    </div>
  )
}
