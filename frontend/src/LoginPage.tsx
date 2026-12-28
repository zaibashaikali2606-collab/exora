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
  const [showPassword, setShowPassword] = useState(false)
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
      const user = await loginAccount(apiBaseUrl, trimmedEmail, password)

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

  function clearMessages() {
    setSubmitError(null)

    if (notice && onDismissNotice) {
      onDismissNotice()
    }
  }

  return (
    <main className="login-page">
      <div className="login-shell">

        <section className="login-brand" aria-label="About Exora">

          <div className="login-brand__top">
            <span className="login-brand__mark" aria-hidden="true">
              E
            </span>
            <span className="login-brand__name">Exora</span>
          </div>

          <div className="login-brand__content">

            <p className="login-brand__eyebrow">
              SMART EXAMS. SMARTER EVALUATION.
            </p>

            <h1>Focus on what you’ve learned.</h1>

            <p className="login-brand__description">
              One focused place for students and educators to manage
              exams, assignments, and results.
            </p>

            <div className="login-brand__features">
              <div>
                <span className="login-brand__feature-icon">✓</span>
                <span>One account for your Exora role</span>
              </div>

              <div>
                <span className="login-brand__feature-icon">✓</span>
                <span>Exams, classrooms, and results in one place</span>
              </div>
            </div>

          </div>

        </section>

        <section className="login-card" aria-labelledby="login-heading">

          <div className="login-card__topbar">

            <div className="login-mobile-brand">
              <span className="login-brand__mark">E</span>
              <span className="login-brand__name">Exora</span>
            </div>

          </div>

          <p className="login-card__eyebrow">
            YOUR EXORA ACCOUNT
          </p>

          <h2 id="login-heading">Welcome back</h2>

          <p className="login-card__subtitle">
            Sign in to continue to your account.
          </p>

          {notice && !submitError && (
            <p className="login-alert login-alert--success" role="status">
              {notice}
            </p>
          )}

          <form
            className="login-form"
            onSubmit={handleSubmit}
            noValidate
          >

            <div className="login-field">
              <label htmlFor="login-email">Email address</label>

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
                onChange={event => {
                  setEmail(event.target.value)
                  clearMessages()
                }}
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>

              <div className="login-password-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  maxLength={72}
                  value={password}
                  disabled={isSubmitting}
                  placeholder="Enter your password"
                  onChange={event => {
                    setPassword(event.target.value)
                    clearMessages()
                  }}
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(visible => !visible)}
                  disabled={isSubmitting}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {submitError && (
              <p className="login-alert login-alert--error" role="alert">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>

          </form>

          <div className="login-register">
            <span>New student to Exora?</span>
            <Link to="/register">
              Create a student account
            </Link>
          </div>

          <p className="login-card__note">
            Teacher and administrator accounts are provided by your
            Exora administrator.
          </p>

        </section>
      </div>
    </main>
  )
}

export default LoginPage
