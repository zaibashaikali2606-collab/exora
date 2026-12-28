import { useCallback, useEffect, useState, type FormEvent } from 'react'

import {
  createTeacherAccount,
  fetchTeacherAccounts,
  fetchAdminExams,
  getApiBaseUrl,
  type AuthenticatedUser,
  type TeacherAccount,
  type AdminExam,
} from './lib/authApi'

import AdminLegacyExamPanel from './AdminLegacyExamPanel'

interface AdminDashboardPageProps {
  admin: AuthenticatedUser
  onSignedOut: () => void
  onLogout: () => Promise<void>
  isLoggingOut: boolean
  apiStatus: string
}

function AdminDashboardPage({
  admin,
  onLogout,
  isLoggingOut,
  apiStatus,
}: AdminDashboardPageProps) {
  const apiBaseUrl = getApiBaseUrl()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createSuccess, setCreateSuccess] = useState<string | null>(null)

  const [teachers, setTeachers] = useState<TeacherAccount[]>([])
  const [adminExams, setAdminExams] = useState<AdminExam[]>([])
  const [isLoadingExams, setIsLoadingExams] = useState(Boolean(apiBaseUrl))
  const [examsError, setExamsError] = useState<string | null>(null)
  const [teacherSearch, setTeacherSearch] = useState('')
  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(null)
  const [isLoadingTeachers, setIsLoadingTeachers] = useState(Boolean(apiBaseUrl))
  const [teachersError, setTeachersError] = useState<string | null>(
    apiBaseUrl ? null : 'API base URL is not configured.',
  )

  const [showLegacyExams, setShowLegacyExams] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

const [activeSection, setActiveSection] = useState<
  'overview' | 'teachers' | 'exams' | 'settings' | 'profile'
>('overview')
const navigationItems = [
  { id: 'overview', label: 'Overview', icon: '⌂' },
  { id: 'teachers', label: 'Teacher Management', icon: '♙' },
  { id: 'exams', label: 'Exam Management', icon: '▤' },
] as const
  const loadTeachers = useCallback(async () => {
    if (!apiBaseUrl) {
      setTeachersError('API base URL is not configured.')
      setIsLoadingTeachers(false)
      return
    }

    setIsLoadingTeachers(true)
    setTeachersError(null)

    try {
      setTeachers(await fetchTeacherAccounts(apiBaseUrl))
    } catch (error) {
      setTeachersError(
        error instanceof Error
          ? error.message
          : 'Failed to load teacher accounts.',
      )
    } finally {
      setIsLoadingTeachers(false)
    }
  }, [apiBaseUrl])

  const loadAdminExams = useCallback(async () => {
    if (!apiBaseUrl) {
      setExamsError('API base URL is not configured.')
      setIsLoadingExams(false)
      return
    }

    setIsLoadingExams(true)
    setExamsError(null)

    try {
      setAdminExams(await fetchAdminExams(apiBaseUrl))
    } catch (error) {
      setExamsError(
        error instanceof Error ? error.message : 'Failed to load exams.',
      )
    } finally {
      setIsLoadingExams(false)
    }
  }, [apiBaseUrl])

  const filteredTeachers = teachers.filter((teacher) => {
    const search = teacherSearch.trim().toLowerCase()

    return (
      teacher.fullName.toLowerCase().includes(search) ||
      teacher.email.toLowerCase().includes(search)
    )
  })

  const selectedTeacher = teachers.find(
    (teacher) => teacher.id === selectedTeacherId,
  )

  useEffect(() => {
    void loadTeachers()
  }, [loadTeachers])
  useEffect(() => {
  void loadAdminExams()
}, [loadAdminExams])

  async function handleCreateTeacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isCreating) return

    setCreateError(null)
    setCreateSuccess(null)

    if (!apiBaseUrl) {
      setCreateError('Cannot create an account because the API base URL is not configured.')
      return
    }

    const trimmedFullName = fullName.trim()
    const trimmedEmail = email.trim()

    if (!trimmedFullName) {
      setCreateError('Full name is required.')
      return
    }
    if (trimmedFullName.length > 255) {
      setCreateError('Full name must be 255 characters or fewer.')
      return
    }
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
    if (!password.trim()) {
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
      setCreateSuccess(`Teacher account created for ${created.fullName}.`)
      await loadTeachers()
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : 'Failed to create teacher account.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <main
      className={`admin-dashboard-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
    data-admin-theme="light"
    >
      {mobileSidebarOpen && (
        <button
          className="admin-sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      <aside className={`admin-sidebar ${mobileSidebarOpen ? 'mobile-open' : ''}`}>
        <div className="admin-sidebar__brand">
          <span className="admin-sidebar__logo">E</span>
          {!sidebarCollapsed && (
            <span className="admin-sidebar__brand-name">Exora</span>
          )}
          <button
            type="button"
            className="admin-sidebar__collapse"
            onClick={() => setSidebarCollapsed((value) => !value)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? '»' : '«'}
          </button>
        </div>

        <p className="admin-sidebar__label">
          {!sidebarCollapsed && 'WORKSPACE'}
        </p>

        <nav className="admin-sidebar__nav" aria-label="Admin navigation">
          {navigationItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-sidebar__link ${
                activeSection === item.id ? 'active' : ''
              }`}
              title={sidebarCollapsed ? item.label : undefined}
              aria-current={activeSection === item.id ? 'page' : undefined}
              onClick={() => {
                setActiveSection(item.id)
                setMobileSidebarOpen(false)
              }}
            >
              <span className="admin-sidebar__icon" aria-hidden="true">
                {item.icon}
              </span>
              {!sidebarCollapsed && <span>{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar__bottom">
        <div className="admin-sidebar__account">
  {!sidebarCollapsed && (
    <p className="admin-sidebar__label">ACCOUNT</p>
  )}
  <button
    type="button"
    className={`admin-sidebar__link ${
      activeSection === 'settings' ? 'active' : ''
    }`}
    title={sidebarCollapsed ? 'Settings' : undefined}
    onClick={() => {
      setActiveSection('settings')
      setMobileSidebarOpen(false)
    }}
  >
    <span className="admin-sidebar__icon" aria-hidden="true">⚙</span>
    {!sidebarCollapsed && <span>Settings</span>}
  </button>
</div>
          {!sidebarCollapsed && (
            <span className="admin-sidebar__admin-label">ADMINISTRATOR</span>
          )}
          <div className="admin-sidebar__identity">
            <span className="admin-sidebar__avatar">
              {admin.fullName.trim().charAt(0).toUpperCase() || 'A'}
            </span>
            {!sidebarCollapsed && (
              <span className="admin-sidebar__identity-text">
                <strong>{admin.fullName}</strong>
                <small>{admin.role}</small>
              </span>
            )}
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button
              type="button"
              className="admin-mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileSidebarOpen(true)}
            >
              ☰
            </button>
            <div>
              <p className="admin-topbar__breadcrumb">Exora / Administration</p>
              <h1>
                {activeSection === 'profile'
  ? 'View Profile'
  : navigationItems.find((item) => item.id === activeSection)?.label}
              </h1>
            </div>
          </div>

          <div className="admin-topbar__right">
            {import.meta.env.DEV && (
              <span className={`admin-backend-status ${
                apiStatus === 'UP' ? 'is-up' : 'is-down'
              }`}>
                <span />
                Backend {apiStatus}
              </span>
            )}

            <div className="admin-account">
              <span className="admin-account__avatar">
                {admin.fullName.trim().charAt(0).toUpperCase() || 'A'}
              </span>
              <div className="admin-account__details">
                <strong>{admin.fullName}</strong>
                <small>Administrator</small>
              </div>
            </div>
          </div>
        </header>

        <div className="admin-main__content">
          {activeSection === 'overview' && (
            <div className="admin-section">
              <section className="admin-dashboard__welcome">
                <div>
                  <p className="admin-dashboard__eyebrow">ADMINISTRATION</p>
                  <h2>
                    Welcome back, {admin.fullName.trim().split(/\s+/)[0]}.
                  </h2>
                  <p>Manage your examination platform from one workspace.</p>
                </div>
                <span className="admin-dashboard__role">{admin.role}</span>
              </section>

              <section className="admin-dashboard__summary">
                <article className="admin-summary-card">
                  <span className="admin-summary-card__icon">T</span>
                  <div>
                    <p>Teacher accounts</p>
                    <strong>{isLoadingTeachers ? '…' : teachers.length}</strong>
                  </div>
                </article>
                <article className="admin-summary-card">
                  <span className="admin-summary-card__icon">✓</span>
                  <div>
                    <p>Account role</p>
                    <strong>{admin.role}</strong>
                  </div>
                </article>
                <article className="admin-summary-card">
                  <span className="admin-summary-card__icon">@</span>
                  <div>
                    <p>Admin email</p>
                    <strong className="admin-summary-card__email">{admin.email}</strong>
                  </div>
                </article>
              </section>

              <div className="admin-dashboard__grid">
                <section className="admin-dashboard__card">
                  <div className="admin-dashboard__section-heading">
                    <div>
                      <p className="admin-dashboard__eyebrow">ACCOUNT ACCESS</p>
                      <h2>Create a teacher account</h2>
                    </div>
                    <span className="admin-dashboard__section-icon">+</span>
                  </div>

                  <p className="admin-dashboard__description">
                    Add a teacher to the platform. Their account will automatically receive the teacher role.
                  </p>

                  <form className="exam-form" onSubmit={handleCreateTeacher} noValidate>
                    <div className="field">
                      <label htmlFor="teacher-full-name">Full name *</label>
                      <input
                        id="teacher-full-name"
                        name="fullName"
                        type="text"
                        required
                        maxLength={255}
                        value={fullName}
                        disabled={isCreating}
                        placeholder="e.g., Professor Meera Rao"
                        onChange={(event) => {
                          setFullName(event.target.value)
                          if (createError) setCreateError(null)
                        }}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="teacher-email">Email address *</label>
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
                      <label htmlFor="teacher-password">Initial password *</label>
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
                        placeholder="Create a temporary password"
                        onChange={(event) => {
                          setPassword(event.target.value)
                          if (createError) setCreateError(null)
                        }}
                      />
                      <span className="field-hint">Use 8 to 72 characters.</span>
                    </div>

                    {createError && (
                      <p className="alert alert--error" role="alert">{createError}</p>
                    )}
                    {createSuccess && (
                      <p className="alert alert--success" role="status">{createSuccess}</p>
                    )}

                    <button
                      type="submit"
                      className="admin-dashboard__primary-button"
                      disabled={isCreating}
                    >
                      {isCreating ? 'Creating account…' : 'Create teacher account'}
                    </button>
                  </form>
                </section>

                <section className="admin-dashboard__card">
                  <div className="admin-dashboard__section-heading">
                    <div>
                      <p className="admin-dashboard__eyebrow">YOUR TEAM</p>
                      <h2>Teacher accounts</h2>
                    </div>
                    <button
                      type="button"
                      className="admin-dashboard__secondary-button"
                      onClick={() => void loadTeachers()}
                      disabled={isLoadingTeachers}
                    >
                      {isLoadingTeachers ? 'Loading…' : 'Refresh'}
                    </button>
                  </div>

                  <p className="admin-dashboard__description">
                    Review teachers who currently have access to Exora.
                  </p>

                  {isLoadingTeachers && (
                    <p className="alert alert--info" role="status">Loading teacher accounts…</p>
                  )}
                  {teachersError && (
                    <p className="alert alert--error" role="alert">{teachersError}</p>
                  )}
                  {!isLoadingTeachers && !teachersError && teachers.length === 0 && (
                    <div className="admin-dashboard__empty">
                      <span>T</span>
                      <strong>No teachers yet</strong>
                      <p>Create the first teacher account using the form.</p>
                    </div>
                  )}
                  {!teachersError && teachers.length > 0 && (
                    <ul className="admin-teacher-list">
                      {teachers.map((teacher) => (
                        <li className="admin-teacher-row" key={teacher.id}>
                          <span className="admin-teacher-row__avatar">
                            {teacher.fullName.trim().charAt(0).toUpperCase() || 'T'}
                          </span>
                          <span className="admin-teacher-row__details">
                            <strong>{teacher.fullName}</strong>
                            <small>{teacher.email}</small>
                          </span>
                          <span className="admin-teacher-row__role">{teacher.role}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <section className="admin-dashboard__legacy">
                <div className="admin-dashboard__section-heading">
                  <div>
                    <p className="admin-dashboard__eyebrow">EXAM MANAGEMENT</p>
                    <h2>Legacy exams</h2>
                    <p className="admin-dashboard__description">
                      Assign older exams to the teacher who should manage them.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="admin-dashboard__secondary-button admin-dashboard__legacy-toggle"
                    aria-expanded={showLegacyExams}
                    aria-controls="legacy-exams-content"
                    onClick={() => setShowLegacyExams((value) => !value)}
                  >
                    {showLegacyExams ? 'Hide exams' : 'View legacy exams'}
                  </button>
                </div>
                {showLegacyExams && (
                  <div className="admin-dashboard__legacy-content" id="legacy-exams-content">
                    <AdminLegacyExamPanel />
                  </div>
                )}
              </section>
            </div>
          )}

{activeSection === 'teachers' && (
  <section className="admin-dashboard__card">
    <p className="admin-dashboard__eyebrow">ACCOUNT ACCESS</p>
    <h2>Teacher Management</h2>
    <p className="admin-dashboard__description">
      Search teacher accounts and view their account information.
    </p>

    <input
      type="search"
      className="admin-dashboard__input"
      placeholder="Search by teacher name or email..."
      value={teacherSearch}
      onChange={(event) => setTeacherSearch(event.target.value)}
    />

    {isLoadingTeachers && <p>Loading teacher accounts...</p>}

    {teachersError && <p role="alert">{teachersError}</p>}

    {!isLoadingTeachers && !teachersError && (
      <div className="admin-teacher-management">
        <div className="admin-teacher-management__list">
          <h3>Teacher Accounts ({filteredTeachers.length})</h3>

          {filteredTeachers.length === 0 ? (
            <p>No matching teacher accounts found.</p>
          ) : (
            filteredTeachers.map((teacher) => (
              <button
                key={teacher.id}
                type="button"
                className="admin-dashboard__secondary-button"
                aria-pressed={selectedTeacherId === teacher.id}
                onClick={() => setSelectedTeacherId(teacher.id)}
              >
                <strong>{teacher.fullName}</strong>
                <span>{teacher.email}</span>
              </button>
            ))
          )}
        </div>

        <div className="admin-teacher-management__details">
          <h3>Teacher Details</h3>

          {selectedTeacher ? (
            <>
              <p><strong>Full name:</strong> {selectedTeacher.fullName}</p>
              <p><strong>Email:</strong> {selectedTeacher.email}</p>
              <p><strong>Role:</strong> {selectedTeacher.role}</p>
              <p>
                <strong>Account created:</strong>{' '}
                {new Date(selectedTeacher.createdAt).toLocaleString()}
              </p>
            </>
          ) : (
            <p>Select a teacher to view their details.</p>
          )}
        </div>
      </div>
    )}
  </section>
)}

          {activeSection === 'exams' && (
  <section className="admin-dashboard__legacy">
    <p className="admin-dashboard__eyebrow">EXAM MANAGEMENT</p>
    <h2>Teacher-wise exam overview</h2>
    <p className="admin-dashboard__description">
      View exams created by each teacher and monitor their settings.
    </p>

    {isLoadingExams && <p>Loading exams...</p>}

    {examsError && (
      <div>
        <p>{examsError}</p>
        <button type="button" onClick={() => void loadAdminExams()}>
          Retry
        </button>
      </div>
    )}

    {!isLoadingExams && !examsError && (
      <>
        <p>
          <strong>Total exams:</strong> {adminExams.length}
        </p>

        {teachers.map((teacher) => {
          const teacherExams = adminExams.filter(
            (exam) => exam.teacherId === teacher.id,
          )

          return (
            <article key={teacher.id} className="admin-dashboard__card">
              <h3>{teacher.fullName}</h3>
              <p>{teacher.email}</p>
              <p>
                <strong>Total exams:</strong> {teacherExams.length}
              </p>

              {teacherExams.length === 0 ? (
                <p>No exams created yet.</p>
              ) : (
                <div>
                  {teacherExams.map((exam) => (
                    <div key={exam.id}>
                      <h4>{exam.title}</h4>
                      <p>Status: {exam.status}</p>
                      <p>Duration: {exam.durationMinutes} minutes</p>
                      <p>Attempt limit: {exam.attemptLimit}</p>
                      <p>
                        Created:{' '}
                        {new Date(exam.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          )
        })}

        <article className="admin-dashboard__card">
          <h3>Unassigned exams</h3>
          {adminExams.filter((exam) => exam.teacherId === null).length ===
          0 ? (
            <p>No unassigned exams.</p>
          ) : (
            adminExams
              .filter((exam) => exam.teacherId === null)
              .map((exam) => (
                <div key={exam.id}>
                  <h4>{exam.title}</h4>
                  <p>Status: {exam.status}</p>
                  <p>Duration: {exam.durationMinutes} minutes</p>
                  <p>Attempt limit: {exam.attemptLimit}</p>
                </div>
              ))
          )}
        </article>

        <div>
          <h3>Legacy exam assignment</h3>
          <p>
            Assign older exams that do not have a teacher attached.
          </p>
          <AdminLegacyExamPanel />
        </div>

        <button type="button" onClick={() => void loadAdminExams()}>
          Refresh exams
        </button>
      </>
    )}
  </section>
)}
          {activeSection === 'profile' && (
  <section className="admin-dashboard__card admin-profile">
    <p className="admin-dashboard__eyebrow">ACCOUNT INFORMATION</p>
    <h2>Administrator Profile</h2>
    <p className="admin-dashboard__description">
      View your administrator account information.
    </p>

    <div className="admin-profile__identity">
      <span className="admin-profile__avatar">
        {admin.fullName.trim().charAt(0).toUpperCase() || 'A'}
      </span>
      <div>
        <h3>{admin.fullName}</h3>
        <span>{admin.role}</span>
      </div>
    </div>

    <div className="admin-profile__details">
      <div>
        <span>Full name</span>
        <strong>{admin.fullName}</strong>
      </div>
      <div>
        <span>Email address</span>
        <strong>{admin.email}</strong>
      </div>
      <div>
        <span>Account role</span>
        <strong>{admin.role}</strong>
      </div>
    </div>
  </section>
)}
{activeSection === 'settings' && (
  <section className="admin-dashboard__card admin-settings-page">
    <p className="admin-dashboard__eyebrow">PREFERENCES & ACCOUNT</p>
    <h2>Settings</h2>
    <p className="admin-dashboard__description">
      Manage your administrator account and application preferences.
    </p>

    <div className="admin-settings-page__section">
      <div className="admin-settings-page__heading">
        <span className="admin-settings-page__icon">♙</span>
        <div>
          <h3>Administrator Account</h3>
          <p>Your Exora administrator information.</p>
        </div>
      </div>

      <div className="admin-profile__details">
        <div>
          <span>Full name</span>
          <strong>{admin.fullName}</strong>
        </div>
        <div>
          <span>Email address</span>
          <strong>{admin.email}</strong>
        </div>
        <div>
          <span>Account role</span>
          <strong>{admin.role}</strong>
        </div>
      </div>

      <button
        type="button"
        className="admin-dashboard__secondary-button"
        onClick={() => setActiveSection('profile')}
      >
        View Full Profile
      </button>
    </div>

    <div className="admin-settings-page__section">
      <div className="admin-settings-page__heading">
        <span className="admin-settings-page__icon">☼</span>
        <div>
          <h3>Application Appearance</h3>
          <p>Exora uses a consistent light appearance.</p>
        </div>
      </div>
      <span className="admin-settings-page__status">
        Light appearance enabled
      </span>
    </div>

    <div className="admin-settings-page__section admin-settings-page__logout">
      <div>
        <h3>Account Actions</h3>
        <p>Sign out of your administrator account.</p>
      </div>
      <button
        type="button"
        className="admin-settings-page__logout-button"
        onClick={() => void onLogout()}
        disabled={isLoggingOut}
      >
        {isLoggingOut ? 'Signing out…' : 'Log Out'}
      </button>
    </div>
  </section>
)}
          <footer className="admin-dashboard__footer">
            <span>Exora</span>
            <span>Smarter evaluation.</span>
          </footer>
        </div>
      </div>
    </main>
  )
}
export default AdminDashboardPage