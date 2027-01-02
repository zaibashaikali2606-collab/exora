import { useEffect, useState, type FormEvent } from 'react'
import {
  ensureCsrfToken,
  extractErrorMessage,
  fetchTeacherAccounts,
  getApiBaseUrl,
  getCsrfHeaders,
  type TeacherAccount,
} from './lib/authApi'

interface LegacyExam {
  id: string
  title: string
  description: string | null
  status: string
  createdAt: string
  teacherId: number | null
  teacherName: string | null
}

function AdminLegacyExamPanel() {
  const apiBaseUrl = getApiBaseUrl()

  const [exams, setExams] = useState<LegacyExam[]>([])
  const [teachers, setTeachers] = useState<TeacherAccount[]>([])
  const [teacherByExam, setTeacherByExam] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [assigningExamId, setAssigningExamId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      setError(null)

      try {
        const [examResponse, loadedTeachers] = await Promise.all([
          fetch(`${apiBaseUrl}/api/admin/exams/unassigned`, {
            credentials: 'include',
          }),
          fetchTeacherAccounts(apiBaseUrl),
        ])

        if (!examResponse.ok) {
          throw new Error(
            await extractErrorMessage(
              examResponse,
              'Failed to load older unassigned exams',
            ),
          )
        }

        const loadedExams = (await examResponse.json()) as LegacyExam[]

        if (active) {
          setExams(loadedExams)
          setTeachers(loadedTeachers)
        }
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Failed to load older exams.',
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

   void Promise.resolve().then(() => {
  if (!active) return

  if (!apiBaseUrl) {
    setError('API base URL is not configured.')
    setLoading(false)
  } else {
    void load()
  }
})

    return () => {
      active = false
    }
  }, [apiBaseUrl])

  async function handleAssign(
    event: FormEvent<HTMLFormElement>,
    exam: LegacyExam,
  ) {
    event.preventDefault()

    const teacherId = teacherByExam[exam.id]
    if (!teacherId || !apiBaseUrl) {
      setError('Select a teacher first.')
      return
    }

    setAssigningExamId(exam.id)
    setError(null)
    setMessage(null)

    try {
      await ensureCsrfToken(apiBaseUrl)

      const response = await fetch(
        `${apiBaseUrl}/api/admin/exams/${exam.id}/owner`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...getCsrfHeaders(),
          },
          body: JSON.stringify({ teacherId: Number(teacherId) }),
        },
      )

      if (!response.ok) {
        throw new Error(
          await extractErrorMessage(response, 'Failed to assign exam owner'),
        )
      }

      const updatedExam = (await response.json()) as LegacyExam
      setExams((current) =>
        current.filter((item) => item.id !== updatedExam.id),
      )
      setMessage(`Assigned "${updatedExam.title}" to ${updatedExam.teacherName}.`)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Failed to assign exam owner.',
      )
    } finally {
      setAssigningExamId(null)
    }
  }

  return (
    <section className="panel" aria-labelledby="legacy-exams-heading">
      <h2 id="legacy-exams-heading">Older Exams Without a Teacher</h2>
      <p className="panel-subtitle">
        Choose the teacher who owns each exam created before teacher ownership
        was added.
      </p>

      {loading && <p role="status">Loading older exams...</p>}

      {!loading && exams.length === 0 && (
        <p className="empty-state">
          There are no older unassigned exams.
        </p>
      )}

      {!loading && exams.length > 0 && teachers.length === 0 && (
        <p className="alert alert--error" role="alert">
          Create a teacher account before assigning these exams.
        </p>
      )}

      {!loading && exams.length > 0 && teachers.length > 0 && (
        <ul className="exam-list">
          {exams.map((exam) => (
            <li className="exam-card" key={exam.id}>
              <h3>{exam.title}</h3>
              <p>Status: {exam.status}</p>

              <form
                className="exam-form"
                onSubmit={(event) => void handleAssign(event, exam)}
              >
                <div className="field">
                  <label htmlFor={`legacy-teacher-${exam.id}`}>
                    Assign to teacher
                  </label>
                  <select
                    id={`legacy-teacher-${exam.id}`}
                    value={teacherByExam[exam.id] ?? ''}
                    onChange={(event) => {
                      setTeacherByExam((current) => ({
                        ...current,
                        [exam.id]: event.target.value,
                      }))
                    }}
                    required
                    disabled={assigningExamId === exam.id}
                  >
                    <option value="">Select a teacher</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.fullName} ({teacher.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-actions">
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={
                      assigningExamId === exam.id ||
                      !teacherByExam[exam.id]
                    }
                  >
                    {assigningExamId === exam.id
                      ? 'Assigning...'
                      : 'Assign Exam'}
                  </button>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="alert alert--success" role="status">
          {message}
        </p>
      )}
    </section>
  )
}

export default AdminLegacyExamPanel