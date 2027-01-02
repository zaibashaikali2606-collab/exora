
import type { ReactNode } from 'react'
import type { AuthenticatedUser } from './lib/authApi'

export type TeacherSection =
  | 'dashboard'
  | 'classrooms'
  | 'exams'
  | 'results'
  | 'profile'

interface TeacherDashboardPageProps {
  teacher: AuthenticatedUser
  children: ReactNode
  isLoggingOut: boolean
  onLogout: () => void
  activeSection: TeacherSection
  onSectionChange: (section: TeacherSection) => void
}

export default function TeacherDashboardPage({
  teacher,
  children,
  isLoggingOut,
  onLogout,
  activeSection,
  onSectionChange,
}: TeacherDashboardPageProps) {
  const initials = teacher.fullName
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <main className="min-h-screen bg-[#F4F7FB] text-slate-800">
      <div className="mx-auto w-full max-w-[1600px] space-y-7 p-4 sm:p-7 lg:p-9">

        {activeSection !== 'dashboard' && (
          <button
            type="button"
            onClick={() => onSectionChange('dashboard')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            ← Back to Overview
          </button>
        )}

        {children}

        {/* Teacher Profile */}
        {activeSection === 'profile' && (
          <section
            id="teacher-profile"
            className="scroll-mt-24 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg shadow-slate-200/60"
          >
            {/* Profile header */}
            <div className="relative overflow-hidden bg-gradient-to-r from-[#102B46] via-[#123D55] to-[#087F82] px-6 py-9 text-white sm:px-10 sm:py-11">
              <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
              <div className="pointer-events-none absolute -bottom-24 right-1/3 h-48 w-48 rounded-full bg-teal-300/10 blur-2xl" />

              <div className="relative">
                <p className="text-xs font-bold tracking-[0.22em] text-teal-200">
                  EXORA ACCOUNT
                </p>
                <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
                  Teacher Profile
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200">
                  Your personal account details and teaching identity.
                </p>
              </div>
            </div>

            {/* Identity card */}
            <div className="px-6 pb-8 sm:px-10">
              <div className="-mt-9 flex flex-col gap-5 sm:-mt-11 sm:flex-row sm:items-end">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border-4 border-white bg-gradient-to-br from-teal-100 to-cyan-100 text-3xl font-extrabold text-[#116B70] shadow-lg sm:h-28 sm:w-28 sm:text-4xl">
                  {initials}
                </div>

                <div className="min-w-0 pb-1">
                  <h3 className="break-words text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {teacher.fullName}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Exora Teaching Account
                  </p>
                </div>

                <div className="sm:ml-auto sm:pb-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-bold tracking-wide text-teal-800">
                    <span className="h-2 w-2 rounded-full bg-teal-500" />
                    {teacher.role}
                  </span>
                </div>
              </div>

              {/* Account information */}
              <div className="mt-9">
                <div className="mb-4">
                  <h4 className="text-sm font-bold text-slate-900">
                    Account Information
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    Details associated with your Exora account.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 transition hover:border-teal-200 hover:bg-teal-50/40">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-lg text-teal-800">
                        👤
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Full Name
                        </p>
                        <p className="mt-1 break-words text-sm font-bold text-slate-800">
                          {teacher.fullName}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 transition hover:border-teal-200 hover:bg-teal-50/40">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-lg text-cyan-800">
                        ✉
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Email Address
                        </p>
                        <p className="mt-1 break-all text-sm font-bold text-slate-800">
                          {teacher.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 transition hover:border-teal-200 hover:bg-teal-50/40 sm:col-span-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-lg text-indigo-800">
                        ✓
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Account Role
                        </p>
                        <p className="mt-1 text-sm font-bold text-slate-800">
                          {teacher.role}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Logout - Overview only */}
        {activeSection === 'dashboard' && (
          <div className="flex justify-end border-t border-slate-200 pt-6">
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>↪</span>
              {isLoggingOut ? 'Signing out...' : 'Log out'}
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
