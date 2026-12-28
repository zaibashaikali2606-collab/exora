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
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  useEffect(() => {
    ensureCsrfToken(apiBaseUrl).catch(() => {
      // Show a connectivity error if registration is submitted while offline.
    })
  }, [apiBaseUrl])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    setSubmitError(null)
    setSubmitSuccess(null)

    if (!apiBaseUrl) {
      setSubmitError('Cannot register because the API base URL is not configured.')
      return
    }

    const trimmedFullName = fullName.trim()
    const trimmedEmail = email.trim()

    if (!trimmedFullName) {
      setSubmitError('Full name is required.')
      return
    }
    if (trimmedFullName.length > 255) {
      setSubmitError('Full name must be 255 characters or fewer.')
      return
    }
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
    if (!password.trim()) {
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
    <main className="student-register-page">
      <div className="student-register-layout">
        <aside className="student-register-intro">
          <div className="student-register-brand">
            <span className="student-register-brand__mark" aria-hidden="true">S</span>
            <span>
              <strong>Smart Exam</strong>
              <small>Smarter evaluation</small>
            </span>
          </div>

          <div className="student-register-intro__message">
            <p className="student-register-eyebrow">YOUR LEARNING SPACE</p>
            <h1>Get ready to show what you know.</h1>
            <p>
              Create your student account to join classrooms, take assigned exams,
              and keep track of your results.
            </p>

            <ul className="student-register-benefits">
              <li><span aria-hidden="true">✓</span> Join your teacher’s classroom</li>
              <li><span aria-hidden="true">✓</span> Take exams from one place</li>
              <li><span aria-hidden="true">✓</span> Check your results anytime</li>
            </ul>
          </div>

          <p className="student-register-intro__footer">
            A clearer way to prepare, participate, and progress.
          </p>
        </aside>

        <section className="student-register-card" aria-labelledby="student-register-heading">
          <div className="student-register-card__heading">
            <p className="student-register-eyebrow">STUDENT ACCOUNT</p>
            <h2 id="student-register-heading">Create your account</h2>
            <p>Enter your details below to get started.</p>
          </div>

          <form className="student-register-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="register-full-name">
                Full name <span aria-hidden="true">*</span>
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
                Email address <span aria-hidden="true">*</span>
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
              <div className="student-register-password">
                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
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
                <button
                  type="button"
                  className="student-register-password__toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  disabled={isSubmitting}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <span className="field-hint">Use 8 to 72 characters.</span>
            </div>

            <div className="field">
              <label htmlFor="register-confirm-password">
                Confirm password <span aria-hidden="true">*</span>
              </label>
              <div className="student-register-password">
                <input
                  id="register-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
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
                <button
                  type="button"
                  className="student-register-password__toggle"
                  aria-label={showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'}
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  disabled={isSubmitting}
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {submitError && (
              <p className="student-register-message student-register-message--error" role="alert">
                {submitError}
              </p>
            )}

            {submitSuccess && (
              <p className="student-register-message student-register-message--success" role="status">
                {submitSuccess}
              </p>
            )}

            <button
              type="submit"
              className="student-register-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating your account…' : 'Create student account'}
            </button>
          </form>

          <p className="student-register-signin">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </section>
      </div>
    </main>
  )
}

export default StudentRegisterPage