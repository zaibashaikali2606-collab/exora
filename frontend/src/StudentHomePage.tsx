import { useState } from 'react'
import {
  getApiBaseUrl,
  logoutAccount,
  type AuthenticatedUser,
} from './lib/authApi'

interface StudentHomePageProps {
  student: AuthenticatedUser
  onSignedOut: () => void
}

function StudentHomePage({ student, onSignedOut }: StudentHomePageProps) {
  const apiBaseUrl = getApiBaseUrl()

  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  async function handleLogout() {
    if (isLoggingOut) {
      return
    }

    setLogoutError(null)

    if (!apiBaseUrl) {
      setLogoutError('Cannot sign out because the API base URL is not configured.')
      return
    }

    setIsLoggingOut(true)
    try {
      await logoutAccount(apiBaseUrl)
      onSignedOut()
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Failed to sign out.')
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div className="exam-layout">
      <section className="panel auth-panel" aria-labelledby="student-dashboard-heading">
        <div className="panel-header">
          <h2 id="student-dashboard-heading">Student Dashboard</h2>
          <span className="status-badge status-badge--published">{student.role}</span>
        </div>

        <p className="panel-subtitle">Welcome back to your Exora student portal.</p>

        <dl className="student-details">
          <div className="student-detail-row">
            <dt>Name</dt>
            <dd>{student.fullName}</dd>
          </div>
          <div className="student-detail-row">
            <dt>Email</dt>
            <dd>{student.email}</dd>
          </div>
        </dl>

        {logoutError && (
          <p className="alert alert--error" role="alert">
            {logoutError}
          </p>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing out...' : 'Log Out'}
          </button>
        </div>
      </section>
    </div>
  )
}

export default StudentHomePage
