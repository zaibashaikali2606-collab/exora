import { useEffect, useState, type FormEvent } from 'react'
import {
  assignExamToClassroom,
  createTeacherClassroom,
  fetchClassroomAssignments,
  fetchTeacherClassrooms,
  getApiBaseUrl,
  type ExamAssignment,
  type TeacherClassroom,
} from './lib/authApi'

interface TeacherExamOption {
  id: string
  title: string
  status: string
}

interface Props {
  exams: TeacherExamOption[]
}

function TeacherClassroomsPanel({ exams }: Props) {
  const apiBaseUrl = getApiBaseUrl()
  const [classrooms, setClassrooms] = useState<TeacherClassroom[]>([])
  const [classroomId, setClassroomId] = useState('')
  const [classroomName, setClassroomName] = useState('')
  const [examId, setExamId] = useState('')
  const [assignments, setAssignments] = useState<ExamAssignment[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const result = await fetchTeacherClassrooms(apiBaseUrl)
        if (!active) return
        setClassrooms(result)
        setClassroomId((current) =>
          result.some((item) => item.id === current)
            ? current
            : (result[0]?.id ?? ''),
        )
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not load classrooms.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [apiBaseUrl])

  useEffect(() => {
    if (!classroomId) {
      setAssignments([])
      return
    }

    let active = true

    fetchClassroomAssignments(apiBaseUrl, classroomId)
      .then((result) => {
        if (active) setAssignments(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not load assignments.')
        }
      })

    return () => {
      active = false
    }
  }, [apiBaseUrl, classroomId])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)

    try {
      const created = await createTeacherClassroom(apiBaseUrl, classroomName.trim())
      setClassrooms((current) => [created, ...current])
      setClassroomId(created.id)
      setClassroomName('')
      setMessage(`Class created. Join code: ${created.joinCode}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create classroom.')
    } finally {
      setBusy(false)
    }
  }

  async function handleAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!classroomId || !examId) return

    setBusy(true)
    setError(null)
    setMessage(null)

    try {
      const assigned = await assignExamToClassroom(apiBaseUrl, classroomId, examId)
      setAssignments((current) => [assigned, ...current])
      setExamId('')
      setMessage(`Assigned "${assigned.examTitle}" to the classroom.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not assign exam.')
    } finally {
      setBusy(false)
    }
  }

  const assignedIds = new Set(assignments.map((item) => item.examId))
  const availableExams = exams.filter(
    (exam) => exam.status === 'PUBLISHED' && !assignedIds.has(exam.id),
  )
  const selected = classrooms.find((item) => item.id === classroomId)

  return (
    <section className="panel" aria-labelledby="teacher-classrooms-heading">
      <h2 id="teacher-classrooms-heading">Classrooms and Exam Assignments</h2>

      <form className="exam-form" onSubmit={handleCreate}>
        <div className="field">
          <label htmlFor="classroom-name">Classroom name</label>
          <input
            id="classroom-name"
            value={classroomName}
            maxLength={120}
            required
            disabled={busy}
            placeholder="e.g., Biology 10A"
            onChange={(event) => setClassroomName(event.target.value)}
          />
        </div>
        <div className="form-actions">
          <button className="primary-button" type="submit" disabled={busy}>
            Create Classroom
          </button>
        </div>
      </form>

      {loading && <p role="status">Loading classrooms...</p>}

      {!loading && classrooms.length > 0 && (
        <>
          <div className="field">
            <label htmlFor="classroom-select">Select classroom</label>
            <select
              id="classroom-select"
              value={classroomId}
              onChange={(event) => setClassroomId(event.target.value)}
            >
              {classrooms.map((classroom) => (
                <option key={classroom.id} value={classroom.id}>
                  {classroom.name}
                </option>
              ))}
            </select>
          </div>

          {selected && (
            <p className="alert alert--info">
              Student join code: <strong>{selected.joinCode}</strong>
            </p>
          )}

          <form className="exam-form" onSubmit={handleAssign}>
            <div className="field">
              <label htmlFor="classroom-exam">Published exam</label>
              <select
                id="classroom-exam"
                value={examId}
                required
                disabled={busy || availableExams.length === 0}
                onChange={(event) => setExamId(event.target.value)}
              >
                <option value="">Select an exam</option>
                {availableExams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-actions">
              <button
                className="primary-button"
                type="submit"
                disabled={busy || !examId}
              >
                Assign Exam
              </button>
            </div>
          </form>

          <h3 className="subsection-heading">Assigned Exams</h3>
          {assignments.length === 0 ? (
            <p className="empty-state">No exams assigned to this classroom yet.</p>
          ) : (
            <ul className="exam-list">
              {assignments.map((assignment) => (
                <li className="exam-card" key={assignment.id}>
                  {assignment.examTitle}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {!loading && classrooms.length === 0 && (
        <p className="empty-state">You haven’t created a classroom yet.</p>
      )}

      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {message && <p className="alert alert--success" role="status">{message}</p>}
    </section>
  )
}

export default TeacherClassroomsPanel