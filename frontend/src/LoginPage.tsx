
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import {
  ensureCsrfToken,
  getApiBaseUrl,
  loginAccount,
  type AuthenticatedUser,
} from './lib/authApi'

interface LoginPageProps {
  onLoginSuccess: (user: AuthenticatedUser) => void
  notice?: string | null
  onDismissNotice?: () => void
}

function LoginPage({
  onLoginSuccess,
  notice = null,
  onDismissNotice,
}: LoginPageProps) {
  const apiBaseUrl = getApiBaseUrl()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    ensureCsrfToken(apiBaseUrl).catch(() => {
      // Login submission will handle connection errors.
    })
  }, [apiBaseUrl])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting) return

    setSubmitError(null)

    if (notice && onDismissNotice) {
      onDismissNotice()
    }

    if (!apiBaseUrl) {
      setSubmitError('API connection is not configured.')
      return
    }

    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      setSubmitError('Email is required.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSubmitError('Please enter a valid email address.')
      return
    }

    if (!password || password.trim().length === 0) {
      setSubmitError('Password is required.')
      return
    }

    if (password.length > 72) {
      setSubmitError('Password must be 72 characters or fewer.')
      return
    }

    setIsSubmitting(true)

    try {
      const user = await loginAccount(
        apiBaseUrl,
        trimmedEmail,
        password,
      )

      setPassword('')
      onLoginSuccess(user)
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Failed to sign in. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="exam-layout">
      <section
        className="panel auth-panel"
        aria-labelledby="login-heading"
      >
        <h2 id="login-heading">Welcome Back to Exora</h2>

        <p className="panel-subtitle">
          Sign in using your student, teacher, or administrator account.
        </p>

        {notice && !submitError && (
          <p className="alert alert--success" role="status">
            {notice}
          </p>
        )}

        <form
          className="exam-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="field">
            <label htmlFor="login-email">
              Email <span aria-hidden="true">*</span>
            </label>

            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={email}
              disabled={isSubmitting}
              placeholder="name@example.com"
              onChange={(event) => {
                setEmail(event.target.value)
                setSubmitError(null)
                if (notice && onDismissNotice) onDismissNotice()
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">
              Password <span aria-hidden="true">*</span>
            </label>

            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={72}
              value={password}
              disabled={isSubmitting}
              placeholder="Enter your password"
              onChange={(event) => {
                setPassword(event.target.value)
                setSubmitError(null)
                if (notice && onDismissNotice) onDismissNotice()
              }}
            />
          </div>

          {submitError && (
            <p className="alert alert--error" role="alert">
              {submitError}
            </p>
          )}

          <div className="form-actions">
            <button
              type="submit"
              className="primary-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </form>

        <p className="auth-switch-text">
          New student?{' '}
          <Link to="/register" className="auth-switch-link">
            Register a student account
          </Link>
        </p>

        <p className="panel-subtitle">
          Teacher accounts are provided by your Exora administrator.
        </p>
      </section>
    </div>
  )
}

export default LoginPage
