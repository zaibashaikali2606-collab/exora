import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  createTeacherAccount,
  fetchTeacherAccounts,
  getApiBaseUrl,
  logoutAccount,
  type AuthenticatedUser,
  type TeacherAccount,
} from './lib/authApi'
import AdminLegacyExamPanel from './AdminLegacyExamPanel'

interface AdminDashboardPageProps {
  admin: AuthenticatedUser
  onSignedOut: () => void
}

function AdminDashboardPage({ admin, onSignedOut }: AdminDashboardPageProps) {
  const apiBaseUrl = getApiBaseUrl()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createSuccess, setCreateSuccess] = useState<string | null>(null)

  const [teachers, setTeachers] = useState<TeacherAccount[]>([])
  const [isLoadingTeachers, setIsLoadingTeachers] = useState<boolean>(() => Boolean(apiBaseUrl))
  const [teachersError, setTeachersError] = useState<string | null>(() =>
    apiBaseUrl ? null : 'API base URL is not configured.',
  )

  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  const loadTeachers = useCallback(async () => {
    if (!apiBaseUrl) {
      setTeachersError('API base URL is not configured.')
      setIsLoadingTeachers(false)
      return
    }

    setIsLoadingTeachers(true)
    setTeachersError(null)
    try {
      const loaded = await fetchTeacherAccounts(apiBaseUrl)
      setTeachers(loaded)
    } catch (error) {
      setTeachersError(
        error instanceof Error ? error.message : 'Failed to load teacher accounts.',
      )
    } finally {
      setIsLoadingTeachers(false)
    }
  }, [apiBaseUrl])

  useEffect(() => {
    if (!apiBaseUrl) {
      return
    }

    let cancelled = false

    fetchTeacherAccounts(apiBaseUrl)
      .then((loaded) => {
        if (!cancelled) {
          setTeachers(loaded)
          setTeachersError(null)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setTeachersError(
            error instanceof Error ? error.message : 'Failed to load teacher accounts.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingTeachers(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [apiBaseUrl])

  async function handleCreateTeacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isCreating) {
      return
    }

    setCreateError(null)
    setCreateSuccess(null)

    if (!apiBaseUrl) {
      setCreateError('Cannot create teacher account because the API base URL is not configured.')
      return
    }

    const trimmedFullName = fullName.trim()
    if (!trimmedFullName) {
      setCreateError('Full name is required.')
      return
    }
    if (trimmedFullName.length > 255) {
      setCreateError('Full name must be 255 characters or fewer.')
      return
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setCreateError('Email is required.')
      return
    }
    if (trimmedEmail.length > 255) {
      setCreateError('Email must be 255 characters or fewer.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setCreateError('Please enter a valid email address.')
      return
    }

    if (!password || password.trim().length === 0) {
      setCreateError('Initial password is required.')
      return
    }
    if (password.length < 8 || password.length > 72) {
      setCreateError('Initial password must be between 8 and 72 characters.')
      return
    }

    setIsCreating(true)
    try {
      const created = await createTeacherAccount(
        apiBaseUrl,
        trimmedFullName,
        trimmedEmail,
        password,
      )
      setFullName('')
      setEmail('')
      setPassword('')
      setCreateSuccess(
        `Teacher account created for ${created.fullName} (${created.email}).`,
      )
      await loadTeachers()
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : 'Failed to create teacher account.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  async function handleLogout() {
    if (isLoggingOut || !apiBaseUrl) {
      return
    }
    setLogoutError(null)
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
      <section className="panel" aria-labelledby="admin-overview-heading">
        <div className="panel-header">
          <h2 id="admin-overview-heading">Admin Dashboard</h2>
          <span className="status-badge status-badge--published">{admin.role}</span>
        </div>
        <p className="panel-subtitle">
          Signed in as <strong>{admin.fullName}</strong> ({admin.email}).
        </p>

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

      <AdminLegacyExamPanel />

      <section className="panel" aria-labelledby="create-teacher-heading">
        <h2 id="create-teacher-heading">Create Teacher Account</h2>
        <p className="panel-subtitle">
          Only administrators can create teacher accounts. Created accounts automatically receive
          the TEACHER role.
        </p>

        <form className="exam-form" onSubmit={handleCreateTeacher} noValidate>
          <div className="field">
            <label htmlFor="teacher-full-name">
              Full Name <span aria-hidden="true">*</span>
            </label>
            <input
              id="teacher-full-name"
              name="fullName"
              type="text"
              required
              maxLength={255}
              value={fullName}
              disabled={isCreating}
              placeholder="e.g., Prof. Meera Rao"
              onChange={(event) => {
                setFullName(event.target.value)
                if (createError) setCreateError(null)
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="teacher-email">
              Email <span aria-hidden="true">*</span>
            </label>
            <input
              id="teacher-email"
              name="email"
              type="email"
              required
              maxLength={255}
              value={email}
              disabled={isCreating}
              placeholder="teacher@example.com"
              onChange={(event) => {
                setEmail(event.target.value)
                if (createError) setCreateError(null)
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="teacher-password">
              Initial Password <span aria-hidden="true">*</span>
            </label>
            <input
              id="teacher-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              disabled={isCreating}
              placeholder="8 to 72 characters"
              onChange={(event) => {
                setPassword(event.target.value)
                if (createError) setCreateError(null)
              }}
            />
            <span className="field-hint">8 to 72 characters.</span>
          </div>

          {createError && (
            <p className="alert alert--error" role="alert">
              {createError}
            </p>
          )}

          {createSuccess && (
            <p className="alert alert--success" role="status">
              {createSuccess}
            </p>
          )}

          <div className="form-actions">
            <button type="submit" className="primary-button" disabled={isCreating}>
              {isCreating ? 'Creating teacher...' : 'Create Teacher Account'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel" aria-labelledby="teacher-list-heading">
        <div className="panel-header">
          <h2 id="teacher-list-heading">Teacher Accounts</h2>
          <button
            type="button"
            className="secondary-button"
            onClick={loadTeachers}
            disabled={isLoadingTeachers}
          >
            {isLoadingTeachers ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {isLoadingTeachers && (
          <p className="alert alert--info" role="status">
            Loading teacher accounts...
          </p>
        )}

        {teachersError && (
          <p className="alert alert--error" role="alert">
            {teachersError}
          </p>
        )}

        {!isLoadingTeachers && !teachersError && teachers.length === 0 && (
          <p className="empty-state">No teacher accounts have been created yet.</p>
        )}

        {!teachersError && teachers.length > 0 && (
          <ul className="exam-list">
            {teachers.map((teacher) => (
              <li key={teacher.id} className="exam-card">
                <div className="exam-card-header">
                  <div className="exam-card-title-group">
                    <h3>{teacher.fullName}</h3>
                    <span className="status-badge status-badge--published">{teacher.role}</span>
                  </div>
                </div>
                <p className="exam-description">{teacher.email}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default AdminDashboardPage
