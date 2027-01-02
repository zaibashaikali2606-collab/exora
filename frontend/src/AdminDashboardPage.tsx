
import { useCallback, useEffect, useState, type FormEvent } from 'react'

import {
  createTeacherAccount,
  fetchTeacherAccounts,
  fetchAdminExams,
  archiveAdminExam,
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
}

type AdminSection = 'overview' | 'teachers' | 'exams' | 'profile'

function AdminDashboardPage({
  admin,
  onLogout,
  isLoggingOut,
}: AdminDashboardPageProps) {

  const apiBaseUrl = getApiBaseUrl()

  const [activeSection, setActiveSection] =
    useState<AdminSection>('overview')

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createSuccess, setCreateSuccess] = useState<string | null>(null)

  const [teachers, setTeachers] = useState<TeacherAccount[]>([])
  const [adminExams, setAdminExams] = useState<AdminExam[]>([])
  const [archivingExamId, setArchivingExamId] = useState<string | null>(null)

  const [isLoadingTeachers, setIsLoadingTeachers] =
    useState(Boolean(apiBaseUrl))
  const [isLoadingExams, setIsLoadingExams] =
    useState(Boolean(apiBaseUrl))

  const [teachersError, setTeachersError] = useState<string | null>(
    apiBaseUrl ? null : 'API base URL is not configured.',
  )
  const [examsError, setExamsError] = useState<string | null>(null)

  const [teacherSearch, setTeacherSearch] = useState('')
  const [selectedTeacherId, setSelectedTeacherId] =
    useState<number | null>(null)

  const [examSearch, setExamSearch] = useState('')
  const [examStatusFilter, setExamStatusFilter] = useState('ALL')
  const [showLegacyExams, setShowLegacyExams] = useState(false)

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
    async function handleArchiveExam(exam: AdminExam) {
    if (exam.status.toUpperCase() === 'ARCHIVED') {
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to archive "${exam.title}"?`,
    )

    if (!confirmed) {
      return
    }

    setArchivingExamId(exam.id)
    setExamsError(null)

    try {
      const archivedExam = await archiveAdminExam(apiBaseUrl, exam.id)

      setAdminExams((currentExams) =>
        currentExams.map((item) =>
          item.id === exam.id ? archivedExam : item,
        ),
      )
    } catch (error) {
      setExamsError(
        error instanceof Error ? error.message : 'Failed to archive exam.',
      )
    } finally {
      setArchivingExamId(null)
    }
  }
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

  useEffect(() => {
    void Promise.resolve().then(() => {
    void loadTeachers()
    void loadAdminExams()
    })
  }, [loadTeachers, loadAdminExams])

  function changeSection(section: AdminSection) {
  setActiveSection(section)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

  async function handleCreateTeacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isCreating) return

    setCreateError(null)
    setCreateSuccess(null)

    if (!apiBaseUrl) {
      setCreateError('API base URL is not configured.')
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
        error instanceof Error
          ? error.message
          : 'Failed to create teacher account.',
      )
    } finally {
      setIsCreating(false)
    }
  }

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

  const filteredExams = adminExams.filter((exam) => {
    const search = examSearch.trim().toLowerCase()

    const matchesSearch =
      exam.title.toLowerCase().includes(search) ||
      (exam.teacherName || '').toLowerCase().includes(search)

    const matchesStatus =
      examStatusFilter === 'ALL' ||
      exam.status.toUpperCase() === examStatusFilter

    return matchesSearch && matchesStatus
  })

  const publishedCount = adminExams.filter(
    (exam) => exam.status.toUpperCase() === 'PUBLISHED',
  ).length

  const draftCount = adminExams.filter(
    (exam) => exam.status.toUpperCase() === 'DRAFT',
  ).length

  const archivedCount = adminExams.filter(
    (exam) => exam.status.toUpperCase() === 'ARCHIVED',
  ).length

  const firstName =
    admin.fullName.trim().split(/\s+/)[0] || 'Admin'

  const recentActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))

    const count = adminExams.filter((exam) => {
      const created = new Date(exam.createdAt)

      return (
        created.getFullYear() === date.getFullYear() &&
        created.getMonth() === date.getMonth() &&
        created.getDate() === date.getDate()
      )
    }).length

    return {
      label: date.toLocaleDateString('en', { weekday: 'short' }),
      count,
    }
  })

  const maxActivity = Math.max(
    ...recentActivity.map((item) => item.count),
    1,
  )

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 disabled:opacity-60'

  const primaryButton =
    'inline-flex items-center justify-center rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus:ring-4 focus:ring-teal-500/20 disabled:cursor-not-allowed disabled:opacity-60'

  const secondaryButton =
    'inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <main className="min-h-screen bg-[#F4F7FB] text-slate-800">

      <div className="min-h-screen">

        <div className="mx-auto max-w-[1600px] space-y-7 p-4 sm:p-7 lg:p-9">

          {/* Dashboard overview */}
          {activeSection === 'overview' && (
            <>
              <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#142844] via-[#173C55] to-[#087E80] p-7 text-white shadow-lg sm:p-9">
                <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
                  <div>
                    <p className="mb-3 text-xs font-bold tracking-[0.2em] text-teal-300">
                      ADMINISTRATION WORKSPACE
                    </p>
                    <h2 className="text-2xl font-bold sm:text-3xl">
                      Welcome back, {firstName}!
                    </h2>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                      Manage teachers, oversee examinations and monitor your Exora platform.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => changeSection('teachers')}
                      className="rounded-xl bg-teal-400 px-5 py-3 text-sm font-bold text-[#10283B] transition hover:bg-teal-300"
                    >
                      + Create Teacher
                    </button>
                    <button
                      type="button"
                      onClick={() => changeSection('exams')}
                      className="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                    >
                      View Exams →
                    </button>
                  </div>
                </div>
                <div className="absolute -right-10 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />
                <div className="absolute -bottom-32 right-40 h-64 w-64 rounded-full border-[30px] border-white/5" />
              </section>

              {/* Statistics */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: 'Total Teachers',
                    value: isLoadingTeachers ? '…' : teachers.length,
                    icon: '♙',
                    color: 'bg-blue-50 text-blue-700',
                  },
                  {
                    label: 'Total Exams',
                    value: isLoadingExams ? '…' : adminExams.length,
                    icon: '▤',
                    color: 'bg-violet-50 text-violet-700',
                  },
                  {
                    label: 'Published Exams',
                    value: isLoadingExams ? '…' : publishedCount,
                    icon: '✓',
                    color: 'bg-emerald-50 text-emerald-700',
                  },
                  {
                    label: 'Draft Exams',
                    value: isLoadingExams ? '…' : draftCount,
                    icon: '✎',
                    color: 'bg-amber-50 text-amber-700',
                  },
                ].map((stat) => (
                  <article
                    key={stat.label}
                    className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-slate-500">
                        {stat.label}
                      </p>
                      <span className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${stat.color}`}>
                        {stat.icon}
                      </span>
                    </div>
                    <p className="mt-4 text-3xl font-bold tracking-tight text-[#172B49]">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Current platform records
                    </p>
                  </article>
                ))}
              </section>

              {/* Analytics */}
              <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <article className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                  <div className="mb-6">
                    <p className="text-xs font-bold tracking-wider text-teal-700">
                      ANALYTICS
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-[#172B49]">
                      Examination Activity
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Exams created over the last seven days
                    </p>
                  </div>

                  {isLoadingExams ? (
                    <p className="py-8 text-sm text-slate-400">Loading activity…</p>
                  ) : (
                    <div className="flex h-40 items-end justify-between gap-3">
                      {recentActivity.map((item) => (
                        <div
                          key={item.label}
                          className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                        >
                          <span className="text-xs font-semibold text-slate-500">
                            {item.count}
                          </span>
                          <div className="flex h-28 w-full items-end overflow-hidden rounded-t-lg bg-slate-50">
                            <div
                              className="w-full rounded-t-lg bg-gradient-to-t from-teal-700 to-teal-400 transition-all"
                              style={{
                                height: `${item.count === 0 ? 3 : (item.count / maxActivity) * 100}%`,
                                minHeight: '3px',
                              }}
                            />
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {item.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

                <article className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                  <div className="mb-6">
                    <p className="text-xs font-bold tracking-wider text-teal-700">
                      OVERVIEW
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-[#172B49]">
                      Exam Distribution
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Breakdown by examination status
                    </p>
                  </div>

                  {isLoadingExams ? (
                    <p className="py-8 text-sm text-slate-400">Loading distribution…</p>
                  ) : (
                    <div className="space-y-5">
                      {[
                        {
                          label: 'Published',
                          count: publishedCount,
                          color: 'bg-emerald-500',
                        },
                        {
                          label: 'Draft',
                          count: draftCount,
                          color: 'bg-amber-400',
                        },
                        {
                          label: 'Archived',
                          count: archivedCount,
                          color: 'bg-slate-400',
                        },
                      ].map((item) => (
                        <div key={item.label}>
                          <div className="mb-2 flex justify-between text-sm">
                            <span className="font-medium text-slate-600">
                              {item.label}
                            </span>
                            <span className="font-bold text-[#172B49]">
                              {item.count}
                            </span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${item.color}`}
                              style={{
                                width: `${adminExams.length ? (item.count / adminExams.length) * 100 : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              </section>

              {/* Management overview */}
              <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <article className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-bold tracking-wider text-teal-700">
                        ACCOUNT ACCESS
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-[#172B49]">
                        Teacher Management
                      </h3>
                    </div>
                    <span className="rounded-xl bg-blue-50 p-3 text-xl text-blue-700">
                      ♙
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Create teacher accounts and review existing teacher information.
                  </p>
                  <p className="mt-5 text-2xl font-bold text-[#172B49]">
                    {isLoadingTeachers ? '…' : teachers.length}
                    <span className="ml-2 text-sm font-normal text-slate-400">
                      teacher accounts
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => changeSection('teachers')}
                    className={`${secondaryButton} mt-5`}
                  >
                    Manage Teachers →
                  </button>
                </article>

                <article className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-bold tracking-wider text-teal-700">
                        EXAMINATION OVERSIGHT
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-[#172B49]">
                        Exam Management
                      </h3>
                    </div>
                    <span className="rounded-xl bg-violet-50 p-3 text-xl text-violet-700">
                      ▤
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Review examinations, publication status, durations and attempt limits.
                  </p>
                  <p className="mt-5 text-2xl font-bold text-[#172B49]">
                    {isLoadingExams ? '…' : adminExams.length}
                    <span className="ml-2 text-sm font-normal text-slate-400">
                      examinations
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => changeSection('exams')}
                    className={`${secondaryButton} mt-5`}
                  >
                    Manage Exams →
                  </button>
                </article>
              </section>
              <article className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
  <div className="flex items-start justify-between">
    <div>
      <p className="text-xs font-bold tracking-wider text-teal-700">
        ACCOUNT SETTINGS
      </p>
      <h3 className="mt-1 text-lg font-bold text-[#172B49]">
        Administrator Profile
      </h3>
    </div>
    <span className="rounded-xl bg-teal-50 p-3 text-xl text-teal-700">
      ◎
    </span>
  </div>
  <p className="mt-3 text-sm leading-6 text-slate-500">
    View your administrator account information and profile details.
  </p>
  <p className="mt-5 text-sm font-semibold text-[#172B49]">
    {admin.fullName}
  </p>
  <button
    type="button"
    onClick={() => changeSection('profile')}
    className={`${secondaryButton} mt-5`}
  >
    View Profile →
  </button>
</article>
                  <div className="mt-10 flex justify-end border-t border-slate-200 pt-6">
  <button
    type="button"
    onClick={() => void onLogout()}
    disabled={isLoggingOut}
    className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
  >
    ↪ {isLoggingOut ? 'Signing out…' : 'Log Out'}
  </button>
</div>
            </>
          )}

          {/* Teacher Management */}
          {activeSection === 'teachers' && (
            <>
            <button
            type="button"
            onClick={() => changeSection('overview')}
            className={`${secondaryButton} mb-5`}
            >
            ← Back to Overview
            </button>
              <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold tracking-wider text-teal-700">
                    ACCOUNT ACCESS
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-[#172B49]">
                    Teacher Management
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Create accounts and manage your teaching team.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCreateError(null)
                    setCreateSuccess(null)
                    document.getElementById('create-teacher-form')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    })
                  }}
                  className={primaryButton}
                >
                  + Create Teacher
                </button>
              </section>

              <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">

                {/* Teacher list */}
                <section className="min-w-0 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-[#172B49]">
                        Teacher Accounts
                      </h3>
                      <p className="text-xs text-slate-400">
                        {filteredTeachers.length} matching accounts
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadTeachers()}
                      disabled={isLoadingTeachers}
                      className={secondaryButton}
                    >
                      {isLoadingTeachers ? 'Loading…' : '↻ Refresh'}
                    </button>
                  </div>

                  <input
                    type="search"
                    value={teacherSearch}
                    onChange={(event) => setTeacherSearch(event.target.value)}
                    placeholder="Search by teacher name or email…"
                    className={inputClass}
                  />

                  {isLoadingTeachers && (
                    <p className="py-8 text-center text-sm text-slate-400">
                      Loading teacher accounts…
                    </p>
                  )}

                  {teachersError && (
                    <div className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">
                      {teachersError}
                      <button
                        type="button"
                        onClick={() => void loadTeachers()}
                        className="ml-2 font-bold underline"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {!isLoadingTeachers && !teachersError && (
                    <div className="mt-5 space-y-2">
                      {filteredTeachers.length === 0 ? (
                        <div className="rounded-xl bg-slate-50 p-8 text-center">
                          <p className="font-semibold text-slate-600">
                            No matching teachers
                          </p>
                          <p className="mt-1 text-sm text-slate-400">
                            Try another search or create a teacher account.
                          </p>
                        </div>
                      ) : (
                        filteredTeachers.map((teacher) => (
                          <button
                            type="button"
                            key={teacher.id}
                            onClick={() => setSelectedTeacherId(teacher.id)}
                            aria-pressed={selectedTeacherId === teacher.id}
                            className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition ${
                              selectedTeacherId === teacher.id
                                ? 'border-teal-300 bg-teal-50'
                                : 'border-slate-100 hover:border-teal-200 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E9F3F5] font-bold text-teal-800">
                              {teacher.fullName.trim().charAt(0).toUpperCase() || 'T'}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold text-slate-800">
                                {teacher.fullName}
                              </span>
                              <span className="block truncate text-xs text-slate-400">
                                {teacher.email}
                              </span>
                            </span>
                            <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700 sm:block">
                              {teacher.role}
                            </span>
                            <span className="text-slate-400">›</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </section>

                {/* Teacher details */}
                <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-[#172B49]">
                    Teacher Details
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Select an account to view its information.
                  </p>

                  {selectedTeacher ? (
                    <div className="mt-6">
                      <div className="flex flex-col items-center rounded-xl bg-[#F3F7FA] p-6 text-center">
                        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#152642] text-2xl font-bold text-white">
                          {selectedTeacher.fullName.trim().charAt(0).toUpperCase() || 'T'}
                        </span>
                        <h4 className="mt-3 text-lg font-bold text-[#172B49]">
                          {selectedTeacher.fullName}
                        </h4>
                        <span className="mt-2 rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800">
                          {selectedTeacher.role}
                        </span>
                      </div>

                      <div className="mt-5 space-y-4">
                        <div>
                          <p className="text-xs text-slate-400">Full name</p>
                          <p className="mt-1 break-words text-sm font-semibold text-slate-700">
                            {selectedTeacher.fullName}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-400">Email address</p>
                          <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                            {selectedTeacher.email}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-400">Account created</p>
                          <p className="mt-1 text-sm font-semibold text-slate-700">
                            {new Date(selectedTeacher.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-8 rounded-xl bg-slate-50 p-8 text-center">
                      <span className="text-3xl text-slate-300">♙</span>
                      <p className="mt-3 text-sm font-semibold text-slate-600">
                        No teacher selected
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Choose a teacher from the list.
                      </p>
                    </div>
                  )}
                </section>
              </div>

              {/* Create teacher form */}
              <section
                id="create-teacher-form"
                className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm"
              >
                <div className="mb-6">
                  <p className="text-xs font-bold tracking-wider text-teal-700">
                    NEW ACCOUNT
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-[#172B49]">
                    Create a Teacher Account
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    The new account will automatically receive the teacher role.
                  </p>
                </div>

                <form onSubmit={handleCreateTeacher} noValidate className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    <div>
                      <label htmlFor="teacher-full-name" className="mb-2 block text-sm font-semibold text-slate-700">
                        Full name *
                      </label>
                      <input
                        id="teacher-full-name"
                        type="text"
                        required
                        maxLength={255}
                        value={fullName}
                        disabled={isCreating}
                        placeholder="e.g. Professor Meera Rao"
                        onChange={(event) => {
                          setFullName(event.target.value)
                          setCreateError(null)
                        }}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="teacher-email" className="mb-2 block text-sm font-semibold text-slate-700">
                        Email address *
                      </label>
                      <input
                        id="teacher-email"
                        type="email"
                        required
                        maxLength={255}
                        value={email}
                        disabled={isCreating}
                        placeholder="teacher@example.com"
                        onChange={(event) => {
                          setEmail(event.target.value)
                          setCreateError(null)
                        }}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="teacher-password" className="mb-2 block text-sm font-semibold text-slate-700">
                        Initial password *
                      </label>
                      <input
                        id="teacher-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        maxLength={72}
                        value={password}
                        disabled={isCreating}
                        placeholder="Temporary password"
                        onChange={(event) => {
                          setPassword(event.target.value)
                          setCreateError(null)
                        }}
                        className={inputClass}
                      />
                      <p className="mt-1 text-xs text-slate-400">
                        Use 8 to 72 characters.
                      </p>
                    </div>
                  </div>

                  {createError && (
                    <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
                      {createError}
                    </p>
                  )}

                  {createSuccess && (
                    <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700" role="status">
                      {createSuccess}
                    </p>
                  )}

                  <button type="submit" disabled={isCreating} className={primaryButton}>
                    {isCreating ? 'Creating account…' : 'Create Teacher Account'}
                  </button>
                </form>
              </section>
            </>
          )}

          {/* Exam Management */}
          {activeSection === 'exams' && (
            <>
            <button
            type="button"
            onClick={() => changeSection('overview')}
            className={`${secondaryButton} mb-5`}
            >
            ← Back to Overview
            </button>
              <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold tracking-wider text-teal-700">
                    EXAMINATION OVERSIGHT
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-[#172B49]">
                    Exam Management
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Review exams created by teachers across the platform.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void loadAdminExams()}
                  disabled={isLoadingExams}
                  className={secondaryButton}
                >
                  {isLoadingExams ? 'Refreshing…' : '↻ Refresh Exams'}
                </button>
              </section>

              <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                {[
                  ['Total Exams', adminExams.length],
                  ['Published', publishedCount],
                  ['Draft', draftCount],
                  ['Archived', archivedCount],
                ].map(([label, value]) => (
                  <article key={String(label)} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                    <p className="text-xs font-medium text-slate-500">{label}</p>
                    <p className="mt-2 text-2xl font-bold text-[#172B49]">
                      {isLoadingExams ? '…' : value}
                    </p>
                  </article>
                ))}
              </section>

              <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-5 flex flex-col gap-4 md:flex-row">
                  <input
                    type="search"
                    value={examSearch}
                    onChange={(event) => setExamSearch(event.target.value)}
                    placeholder="Search exam title or teacher…"
                    className={`${inputClass} flex-1`}
                  />

                  <select
                    value={examStatusFilter}
                    onChange={(event) => setExamStatusFilter(event.target.value)}
                    className={`${inputClass} md:max-w-[210px]`}
                    aria-label="Filter by exam status"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>

                {isLoadingExams && (
                  <p className="py-8 text-center text-sm text-slate-400">
                    Loading examinations…
                  </p>
                )}

                {examsError && (
                  <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">
                    {examsError}
                    <button
                      type="button"
                      onClick={() => void loadAdminExams()}
                      className="ml-2 font-bold underline"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {!isLoadingExams && !examsError && (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400">
                          <th className="px-4 py-4 font-semibold">Examination</th>
                          <th className="px-4 py-4 font-semibold">Teacher</th>
                          <th className="px-4 py-4 font-semibold">Status</th>
                          <th className="px-4 py-4 font-semibold">Duration</th>
                          <th className="px-4 py-4 font-semibold">Attempts</th>
                          <th className="px-4 py-4 font-semibold">Created</th>
                          <th className="px-4 py-4 font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredExams.map((exam) => (
                          <tr key={exam.id} className="border-b border-slate-50 transition hover:bg-slate-50">
                            <td className="px-4 py-4">
                              <p className="font-semibold text-slate-800">{exam.title}</p>
                              <p className="mt-1 max-w-[230px] truncate text-xs text-slate-400">
                                {exam.description || 'No description'}
                              </p>
                            </td>
                            <td className="px-4 py-4 text-sm text-slate-600">
                              {exam.teacherId === null
                                ? 'Unassigned'
                                : exam.teacherName || 'Teacher'}
                            </td>
                            <td className="px-4 py-4">
                              <span className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                                exam.status.toUpperCase() === 'PUBLISHED'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : exam.status.toUpperCase() === 'DRAFT'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}>
                                {exam.status}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-sm text-slate-600">
                              {exam.durationMinutes} min
                            </td>
                            <td className="px-4 py-4 text-sm text-slate-600">
                              {exam.attemptLimit}
                            </td>
                            <td className="px-4 py-4 text-xs text-slate-500">
                              {new Date(exam.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-4">
  {exam.status.toUpperCase() === 'ARCHIVED' ? (
    <span className="text-xs font-semibold text-slate-400">
      Archived
    </span>
  ) : (
    <button
      type="button"
      onClick={() => void handleArchiveExam(exam)}
      disabled={archivingExamId === exam.id}
      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {archivingExamId === exam.id ? 'Archiving…' : 'Archive'}
    </button>
  )}
</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {filteredExams.length === 0 && (
                      <div className="py-12 text-center">
                        <p className="font-semibold text-slate-600">
                          No matching examinations
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          Try changing your search or status filter.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Legacy assignment */}
              <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-bold tracking-wider text-teal-700">
                      LEGACY MANAGEMENT
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-[#172B49]">
                      Legacy Exam Assignment
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Assign older examinations to the appropriate teacher.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLegacyExams((value) => !value)}
                    aria-expanded={showLegacyExams}
                    className={secondaryButton}
                  >
                    {showLegacyExams ? 'Hide Assignment' : 'Manage Assignment'}
                  </button>
                </div>

                {showLegacyExams && (
                  <div className="mt-6 border-t border-slate-100 pt-6">
                    <AdminLegacyExamPanel />
                  </div>
                )}
              </section>
            </>
          )}

          {/* Profile */}
          {activeSection === 'profile' && (
            <section className="max-w-3xl rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
              <button
              type="button"
              onClick={() => changeSection('overview')}
              className={`${secondaryButton} mb-6`}
              >
              ← Back to Overview
              </button>
              <p className="text-xs font-bold tracking-wider text-teal-700">
                ACCOUNT INFORMATION
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#172B49]">
                Administrator Profile
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Your Exora administrator account information.
              </p>

              <div className="mt-8 flex items-center gap-5 rounded-2xl bg-[#F3F7FA] p-6">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#152642] text-2xl font-bold text-white">
                  {admin.fullName.trim().charAt(0).toUpperCase() || 'A'}
                </span>
                <div>
                  <h3 className="text-lg font-bold text-[#172B49]">
                    {admin.fullName}
                  </h3>
                  <p className="text-sm text-slate-500">Administrator</p>
                </div>
              </div>

              <div className="mt-7 space-y-5">
                <div className="border-b border-slate-100 pb-4">
                  <p className="text-xs text-slate-400">Full name</p>
                  <p className="mt-1 font-semibold text-slate-700">{admin.fullName}</p>
                </div>
                <div className="border-b border-slate-100 pb-4">
                  <p className="text-xs text-slate-400">Email address</p>
                  <p className="mt-1 break-all font-semibold text-slate-700">{admin.email}</p>
                </div>
                <div className="border-b border-slate-100 pb-4">
                  <p className="text-xs text-slate-400">Account role</p>
                  <p className="mt-1 font-semibold text-slate-700">{admin.role}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void onLogout()}
                disabled={isLoggingOut}
                className="mt-7 inline-flex items-center justify-center rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {isLoggingOut ? 'Signing out…' : 'Log Out'}
              </button>
            </section>
          )}

          <footer className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-5 text-xs text-slate-400 sm:flex-row">
            <span className="font-bold tracking-wide text-[#172B49]">
              EXORA
            </span>
            <span>Smarter evaluation.</span>
          </footer>
        </div>
      </div>
    </main>
  )
}

export default AdminDashboardPage
