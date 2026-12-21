import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ensureCsrfToken,
  getApiBaseUrl,
  registerStudent,
} from './lib/authApi'

function StudentRegisterPage() {
  const apiBaseUrl = getApiBaseUrl()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  useEffect(() => {
    ensureCsrfToken(apiBaseUrl).catch(() => {
      // Submission will display a connectivity error if the backend is unavailable.
    })
  }, [apiBaseUrl])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    setSubmitError(null)
    setSubmitSuccess(null)

    if (!apiBaseUrl) {
      setSubmitError('Cannot register because the API base URL is not configured.')
      return
    }

    const trimmedFullName = fullName.trim()
    if (!trimmedFullName) {
      setSubmitError('Full name is required.')
      return
    }
    if (trimmedFullName.length > 255) {
      setSubmitError('Full name must be 255 characters or fewer.')
      return
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setSubmitError('Email is required.')
      return
    }
    if (trimmedEmail.length > 255) {
      setSubmitError('Email must be 255 characters or fewer.')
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
    if (password.length < 8 || password.length > 72) {
      setSubmitError('Password must be between 8 and 72 characters.')
      return
    }
    if (!confirmPassword) {
      setSubmitError('Please confirm your password.')
      return
    }
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const createdUser = await registerStudent(
        apiBaseUrl,
        trimmedFullName,
        trimmedEmail,
        password,
        confirmPassword,
      )
      setFullName('')
      setEmail('')
      setPassword('')
      setConfirmPassword('')
      setSubmitSuccess(
        `Student account created for ${createdUser.fullName} (${createdUser.email}). You can now sign in.`,
      )
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to register.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="exam-layout">
      <section className="panel register-panel" aria-labelledby="student-register-heading">
        <h2 id="student-register-heading">Student Registration</h2>
        <p className="panel-subtitle">
          Create your student account. All self-registered accounts are assigned the student role.
        </p>

        <form className="exam-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="register-full-name">
              Full Name <span aria-hidden="true">*</span>
            </label>
            <input
              id="register-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              maxLength={255}
              value={fullName}
              disabled={isSubmitting}
              placeholder="e.g., Asha Verma"
              onChange={(event) => {
                setFullName(event.target.value)
                if (submitError) setSubmitError(null)
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="register-email">
              Email <span aria-hidden="true">*</span>
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={email}
              disabled={isSubmitting}
              placeholder="student@example.com"
              onChange={(event) => {
                setEmail(event.target.value)
                if (submitError) setSubmitError(null)
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="register-password">
              Password <span aria-hidden="true">*</span>
            </label>
            <input
              id="register-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              disabled={isSubmitting}
              placeholder="At least 8 characters"
              onChange={(event) => {
                setPassword(event.target.value)
                if (submitError) setSubmitError(null)
              }}
            />
            <span className="field-hint">8 to 72 characters.</span>
          </div>

          <div className="field">
            <label htmlFor="register-confirm-password">
              Confirm Password <span aria-hidden="true">*</span>
            </label>
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={confirmPassword}
              disabled={isSubmitting}
              placeholder="Re-enter your password"
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                if (submitError) setSubmitError(null)
              }}
            />
          </div>

          {submitError && (
            <p className="alert alert--error" role="alert">
              {submitError}
            </p>
          )}

          {submitSuccess && (
            <p className="alert alert--success" role="status">
              {submitSuccess}
            </p>
          )}

          <div className="form-actions">
            <button type="submit" className="primary-button" disabled={isSubmitting}>
              {isSubmitting ? 'Creating account...' : 'Register'}
            </button>
          </div>
        </form>

        <p className="auth-switch-text">
          Already have an account?{' '}
          <Link to="/login" className="auth-switch-link">
            Sign in
          </Link>
        </p>
      </section>
    </div>
  )
}

export default StudentRegisterPage
