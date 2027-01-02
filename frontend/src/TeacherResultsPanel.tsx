
import { useEffect, useState } from 'react'
import {
  ensureCsrfToken,
  extractErrorMessage,
  getApiBaseUrl,
  getCsrfHeaders,
} from './lib/authApi'

interface TeacherExamOption {
  id: string
  title: string
  status: string
}

interface AttemptSummary {
  attemptId: string
  examId: string
  examTitle: string
  studentId: number
  studentName: string
  studentEmail: string
  status: string
  startedAt: string
  expiresAt: string
  submittedAt: string | null
  marksObtained: number | null
  totalMarks: number | null
  resultsFinalized: boolean
  resultsFinalizedAt: string | null
  monitoringEventCount: number
  anomalyLevel: string
  anomalyReason: string
}

interface MonitoringEvent {
  eventId: string
  attemptId: string
  eventType: string
  occurredAt: string
}

interface QuestionAnswer {
  questionId: string
  questionOrder: number
  questionType: string
  questionText: string
  choiceA: string | null
  choiceB: string | null
  choiceC: string | null
  choiceD: string | null
  correctChoice: string | null
  modelAnswer: string | null
  points: number
  selectedChoice: string | null
  answerText: string | null
  awardedPoints: number | null
  aiSuggestedPoints: number | null
  aiFeedback: string | null
  aiGradedAt: string | null
}

interface AttemptAnswers {
  attempt: AttemptSummary
  answers: QuestionAnswer[]
}

interface Props {
  exams: TeacherExamOption[]
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : '—'
}

function getInitialGradeValues(answers: QuestionAnswer[]) {
  return Object.fromEntries(
    answers
      .filter((answer) => answer.questionType === 'DESCRIPTIVE')
      .map((answer) => [
        answer.questionId,
        String(
          answer.aiSuggestedPoints ??
            answer.awardedPoints ??
            0,
        ),
      ]),
  )
}

function TeacherResultsPanel({ exams }: Props) {
  const apiBaseUrl = getApiBaseUrl()

  const [examId, setExamId] = useState('')
  const [attempts, setAttempts] = useState<AttemptSummary[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const [monitoringAttemptId, setMonitoringAttemptId] = useState('')
  const [monitoringEvents, setMonitoringEvents] = useState<MonitoringEvent[]>([])
  const [isLoadingMonitoring, setIsLoadingMonitoring] = useState(false)
  const [monitoringError, setMonitoringError] = useState<string | null>(null)

  const [selectedAttemptId, setSelectedAttemptId] = useState('')
  const [attemptAnswers, setAttemptAnswers] =
    useState<AttemptAnswers | null>(null)

  const [gradeValues, setGradeValues] =
    useState<Record<string, string>>({})

  const [isLoadingAttempts, setIsLoadingAttempts] = useState(false)
  const [isLoadingAnswers, setIsLoadingAnswers] = useState(false)
  const [isGrading, setIsGrading] = useState(false)
  const [isFinalizing, setIsFinalizing] = useState(false)

  const [savingGradeQuestionId, setSavingGradeQuestionId] =
    useState<string | null>(null)

  const [attemptsError, setAttemptsError] = useState<string | null>(null)
  const [answersError, setAnswersError] = useState<string | null>(null)
  const [gradingError, setGradingError] = useState<string | null>(null)
  const [gradingMessage, setGradingMessage] = useState<string | null>(null)

  const selectedExamId = exams.some((exam) => exam.id === examId)
  ? examId
  : (exams[0]?.id ?? '')

  const monitoringExamId =
    attempts.find((attempt) => attempt.attemptId === monitoringAttemptId)
      ?.examId ?? ''

  useEffect(() => {
    let active = true

    async function loadAttempts() {
      setAttempts([])
      setSelectedAttemptId('')
      setAttemptAnswers(null)
      setGradeValues({})
      setAnswersError(null)
      setGradingError(null)
      setGradingMessage(null)

      if (!apiBaseUrl || !selectedExamId) {
        setIsLoadingAttempts(false)
        setAttemptsError(null)
        return
      }

      setIsLoadingAttempts(true)
      setAttemptsError(null)

      try {
        const response = await fetch(
          `${apiBaseUrl}/api/teacher/exams/${selectedExamId}/attempts`,
          { credentials: 'include' },
        )

        if (!response.ok) {
          throw new Error(
            await extractErrorMessage(
              response,
              'Failed to load exam results.',
            ),
          )
        }

        const data = (await response.json()) as AttemptSummary[]

        if (active) {
          setAttempts(data)
        }
      } catch (error) {
        if (active) {
          setAttemptsError(
            error instanceof Error
              ? error.message
              : 'Failed to load exam results.',
          )
        }
      } finally {
        if (active) {
          setIsLoadingAttempts(false)
        }
      }
    }

    void loadAttempts()

    return () => {
      active = false
    }
  }, [apiBaseUrl, selectedExamId])

  useEffect(() => {
    if (!apiBaseUrl || !monitoringAttemptId || !monitoringExamId) {
      return
    }

    const socketUrl = apiBaseUrl
      .replace(/^https:/i, 'wss:')
      .replace(/^http:/i, 'ws:') + '/ws/monitoring'

    const socket = new WebSocket(socketUrl)

    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          action: 'SUBSCRIBE',
          examId: monitoringExamId,
        }),
      )
    }

    socket.onmessage = (messageEvent: MessageEvent<string>) => {
      try {
        const incoming = JSON.parse(messageEvent.data) as Partial<MonitoringEvent>

        // Ignore subscription acknowledgements and unrelated attempts.
        if (
          !incoming.eventId ||
          !incoming.attemptId ||
          !incoming.eventType ||
          !incoming.occurredAt ||
          incoming.attemptId !== monitoringAttemptId
        ) {
          return
        }

        const newEvent: MonitoringEvent = {
          eventId: incoming.eventId,
          attemptId: incoming.attemptId,
          eventType: incoming.eventType,
          occurredAt: incoming.occurredAt,
        }

        setMonitoringEvents((previous) => {
          if (previous.some((event) => event.eventId === newEvent.eventId)) {
            return previous
          }

          return [...previous, newEvent]
        })
      } catch {
        console.error('Could not read live monitoring message.')
      }
    }

    socket.onerror = () => {
      setMonitoringError(
        'Live monitoring connection failed. Existing monitoring history is still available.',
      )
    }

    return () => {
      if (
        socket.readyState === WebSocket.OPEN ||
        socket.readyState === WebSocket.CONNECTING
      ) {
        socket.close(1000, 'Monitoring panel closed')
      }
    }
  }, [apiBaseUrl, monitoringAttemptId, monitoringExamId])

  async function handleViewAnswers(attemptId: string) {
    if (!apiBaseUrl) {
      setAnswersError('API base URL is not configured.')
      return
    }

    setSelectedAttemptId(attemptId)
    setAttemptAnswers(null)
    setGradeValues({})
    setAnswersError(null)
    setGradingError(null)
    setGradingMessage(null)
    setIsLoadingAnswers(true)

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/teacher/attempts/${attemptId}/answers`,
        { credentials: 'include' },
      )

      if (!response.ok) {
        throw new Error(
          await extractErrorMessage(
            response,
            'Failed to load student answers.',
          ),
        )
      }

      const data = (await response.json()) as AttemptAnswers

      setAttemptAnswers(data)
      setGradeValues(getInitialGradeValues(data.answers))
    } catch (error) {
      setAnswersError(
        error instanceof Error
          ? error.message
          : 'Failed to load student answers.',
      )
    } finally {
      setIsLoadingAnswers(false)
    }
  }

  async function handleGradeDescriptiveAnswers() {
    if (!apiBaseUrl || !selectedAttemptId) {
      setGradingError('Select a submitted attempt first.')
      return
    }

    setIsGrading(true)
    setGradingError(null)
    setGradingMessage(null)

    try {
      await ensureCsrfToken(apiBaseUrl)

      const response = await fetch(
        `${apiBaseUrl}/api/teacher/attempts/${selectedAttemptId}/grade-descriptive`,
        {
          method: 'POST',
          credentials: 'include',
          headers: getCsrfHeaders(),
        },
      )

      if (!response.ok) {
        throw new Error(
          await extractErrorMessage(
            response,
            'Failed to generate AI grading suggestions.',
          ),
        )
      }

      const updatedAnswers = (await response.json()) as AttemptAnswers

      setAttemptAnswers(updatedAnswers)
      setGradeValues(getInitialGradeValues(updatedAnswers.answers))

      setGradingMessage(
        'AI suggestions are ready. Review or change each score, then save the final grade.',
      )
    } catch (error) {
      setGradingError(
        error instanceof Error
          ? error.message
          : 'Failed to generate AI grading suggestions.',
      )
    } finally {
      setIsGrading(false)
    }
  }

  async function handleViewMonitoring(attemptId: string) {
    if (!apiBaseUrl) {
      setMonitoringError('API base URL is not configured.')
      return
    }

    setMonitoringAttemptId(attemptId)
    setMonitoringEvents([])
    setMonitoringError(null)
    setIsLoadingMonitoring(true)

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/teacher/attempts/${attemptId}/monitoring-events`,
        { credentials: 'include' },
      )

      if (!response.ok) {
        throw new Error(
          await extractErrorMessage(
            response,
            'Failed to load monitoring events.',
          ),
        )
      }

      const data = (await response.json()) as MonitoringEvent[]
      setMonitoringEvents(data)
    } catch (error) {
      setMonitoringError(
        error instanceof Error
          ? error.message
          : 'Failed to load monitoring events.',
      )
    } finally {
      setIsLoadingMonitoring(false)
    }
  }

  async function handleSaveFinalGrade(answer: QuestionAnswer) {
    if (!apiBaseUrl || !selectedAttemptId) {
      setGradingError('Select a submitted attempt first.')
      return
    }

    if (attemptAnswers?.attempt.resultsFinalized) {
      setGradingError('Results are finalized. Grades can no longer be changed.')
      return
    }

    const rawScore = gradeValues[answer.questionId]

    if (rawScore === undefined || rawScore.trim() === '') {
      setGradingError('Enter a score before saving.')
      return
    }

    const awardedPoints = Number(rawScore)

    if (
      !Number.isInteger(awardedPoints) ||
      awardedPoints < 0 ||
      awardedPoints > answer.points
    ) {
      setGradingError(
        `Enter a whole number from 0 to ${answer.points}.`,
      )
      return
    }

    setSavingGradeQuestionId(answer.questionId)
    setGradingError(null)
    setGradingMessage(null)

    try {
      await ensureCsrfToken(apiBaseUrl)

      const response = await fetch(
        `${apiBaseUrl}/api/teacher/attempts/${selectedAttemptId}/answers/${answer.questionId}/grade`,
        {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...getCsrfHeaders(),
          },
          body: JSON.stringify({ awardedPoints }),
        },
      )

      if (!response.ok) {
        throw new Error(
          await extractErrorMessage(
            response,
            'Failed to save the final grade.',
          ),
        )
      }

      const updatedAnswers = (await response.json()) as AttemptAnswers

      setAttemptAnswers(updatedAnswers)

      setAttempts((currentAttempts) =>
        currentAttempts.map((attempt) =>
          attempt.attemptId === updatedAnswers.attempt.attemptId
            ? updatedAnswers.attempt
            : attempt,
        ),
      )

      setGradingMessage('Final grade saved.')
    } catch (error) {
      setGradingError(
        error instanceof Error
          ? error.message
          : 'Failed to save the final grade.',
      )
    } finally {
      setSavingGradeQuestionId(null)
    }
  }

  async function handleFinalizeResults() {
    if (!apiBaseUrl || !selectedAttemptId || !attemptAnswers) {
      setGradingError('Select a submitted attempt first.')
      return
    }

    if (attemptAnswers.attempt.resultsFinalized) {
      setGradingMessage('Results have already been finalized.')
      return
    }

    if (attemptAnswers.attempt.status === 'IN_PROGRESS') {
      setGradingError('The student must submit the attempt first.')
      return
    }

    const confirmed = window.confirm(
      'Finalize results for this student? The grades will become read-only and the student will be able to see the declared result.',
    )

    if (!confirmed) {
      return
    }

    setIsFinalizing(true)
    setGradingError(null)
    setGradingMessage(null)

    try {
      await ensureCsrfToken(apiBaseUrl)

      const response = await fetch(
        `${apiBaseUrl}/api/teacher/attempts/${selectedAttemptId}/finalize-results`,
        {
          method: 'POST',
          credentials: 'include',
          headers: getCsrfHeaders(),
        },
      )

      if (!response.ok) {
        throw new Error(
          await extractErrorMessage(
            response,
            'Failed to finalize results.',
          ),
        )
      }

      const updatedAnswers = (await response.json()) as AttemptAnswers

      setAttemptAnswers(updatedAnswers)

      setAttempts((currentAttempts) =>
        currentAttempts.map((attempt) =>
          attempt.attemptId === updatedAnswers.attempt.attemptId
            ? updatedAnswers.attempt
            : attempt,
        ),
      )

      setGradingMessage(
        'Results finalized successfully. The student can now view the result.',
      )
    } catch (error) {
      setGradingError(
        error instanceof Error
          ? error.message
          : 'Failed to finalize results.',
      )
    } finally {
      setIsFinalizing(false)
    }
  }

  const hasDescriptiveAnswers =
    attemptAnswers?.answers.some(
      (answer) => answer.questionType === 'DESCRIPTIVE',
    ) ?? false

  const attemptCanBeGraded =
    attemptAnswers?.attempt.status !== 'IN_PROGRESS'

  const submittedAttempts = attempts.filter(
    (attempt) => attempt.status !== 'IN_PROGRESS',
  )

  const finalizedAttempts = submittedAttempts.filter(
    (attempt) => attempt.resultsFinalized,
  )

  const pendingEvaluations = submittedAttempts.filter(
    (attempt) => !attempt.resultsFinalized,
  )

  const scoredAttempts = attempts.filter(
    (attempt) =>
      attempt.marksObtained !== null &&
      attempt.totalMarks !== null &&
      attempt.totalMarks > 0,
  )

  const averageScore = scoredAttempts.length
    ? Math.round(
        scoredAttempts.reduce(
          (total, attempt) =>
            total +
            ((attempt.marksObtained ?? 0) /
              (attempt.totalMarks ?? 1)) *
              100,
          0,
        ) / scoredAttempts.length,
      )
    : null

  const filteredAttempts = attempts.filter((attempt) => {
    const query = searchTerm.trim().toLowerCase()

    const matchesSearch =
      !query ||
      attempt.studentName.toLowerCase().includes(query) ||
      attempt.studentEmail.toLowerCase().includes(query)

    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'IN_PROGRESS' &&
        attempt.status === 'IN_PROGRESS') ||
      (statusFilter === 'FINALIZED' &&
        attempt.resultsFinalized) ||
      (statusFilter === 'PENDING' &&
        attempt.status !== 'IN_PROGRESS' &&
        !attempt.resultsFinalized)

    return matchesSearch && matchesStatus
  })

  const scoreBands = [
    { label: '0–49%', count: 0 },
    { label: '50–69%', count: 0 },
    { label: '70–89%', count: 0 },
    { label: '90–100%', count: 0 },
  ]

  scoredAttempts.forEach((attempt) => {
    const percentage =
      ((attempt.marksObtained ?? 0) /
        (attempt.totalMarks ?? 1)) *
      100

    if (percentage < 50) scoreBands[0].count++
    else if (percentage < 70) scoreBands[1].count++
    else if (percentage < 90) scoreBands[2].count++
    else scoreBands[3].count++
  })


  return (
    <section className="panel" aria-labelledby="teacher-results-heading">
      <h2 id="teacher-results-heading">Exam Results and Gradebook</h2>

      <p className="panel-subtitle">
        View student attempts, scores, and answers for your exams.
      </p>

      {exams.length === 0 ? (
        <p className="empty-state">Create an exam to view its results.</p>
      ) : (
        <div className="field">
          <label htmlFor="results-exam-select">Select exam</label>

          <select
            id="results-exam-select"
            value={selectedExamId}
            onChange={(event) => setExamId(event.target.value)}
          >
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.title} ({exam.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Results Analytics */}
      <section className="mt-7 space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-teal-600">
            PERFORMANCE INSIGHTS
          </p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Examination Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Track student participation, grades and evaluation progress.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50 p-5 shadow-sm">
            <span className="text-2xl text-blue-600">👥</span>
            <p className="mt-4 text-sm font-medium text-slate-500">
              Total Attempts
            </p>
            <p className="mt-1 text-3xl font-bold text-slate-900">
              {attempts.length}
            </p>
          </article>

          <article className="rounded-2xl border border-teal-100 bg-gradient-to-br from-white to-teal-50 p-5 shadow-sm">
            <span className="text-2xl text-teal-600">✓</span>
            <p className="mt-4 text-sm font-medium text-slate-500">
              Finalized Results
            </p>
            <p className="mt-1 text-3xl font-bold text-teal-700">
              {finalizedAttempts.length}
            </p>
          </article>

          <article className="rounded-2xl border border-amber-100 bg-gradient-to-br from-white to-amber-50 p-5 shadow-sm">
            <span className="text-2xl text-amber-600">◷</span>
            <p className="mt-4 text-sm font-medium text-slate-500">
              Pending Evaluation
            </p>
            <p className="mt-1 text-3xl font-bold text-amber-700">
              {pendingEvaluations.length}
            </p>
          </article>

          <article className="rounded-2xl border border-violet-100 bg-gradient-to-br from-white to-violet-50 p-5 shadow-sm">
            <span className="text-2xl text-violet-600">↗</span>
            <p className="mt-4 text-sm font-medium text-slate-500">
              Average Score
            </p>
            <p className="mt-1 text-3xl font-bold text-violet-700">
              {averageScore === null ? '—' : `${averageScore}%`}
            </p>
          </article>
        </div>

        {/* Score Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Score Distribution
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Distribution of attempts with recorded marks
              </p>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
              {scoredAttempts.length} scored attempts
            </span>
          </div>

          {scoredAttempts.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              Score analytics will appear when student marks are available.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              {scoreBands.map((band) => {
                const percentage = Math.round(
                  (band.count / scoredAttempts.length) * 100,
                )

                return (
                  <div key={band.label} className="space-y-3">
                    <div className="flex items-end justify-between">
                      <span className="text-sm font-semibold text-slate-700">
                        {band.label}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {band.count}
                      </span>
                    </div>
                    <div className="h-28 overflow-hidden rounded-xl bg-slate-100 flex items-end">
                      <div
                        className="w-full rounded-t-xl bg-gradient-to-t from-teal-700 to-teal-400 transition-all duration-500"
                        style={{ height: `${percentage}%` }}
                        title={`${percentage}% of scored attempts`}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      {percentage}% of attempts
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {isLoadingAttempts && (
        <p role="status">Loading student attempts...</p>
      )}

      {attemptsError && (
        <p className="alert alert--error" role="alert">
          {attemptsError}
        </p>
      )}

      {!isLoadingAttempts &&
        !attemptsError &&
        examId &&
        attempts.length === 0 && (
          <p className="empty-state">
            No student attempts for this exam yet.
          </p>
        )}


      {attempts.length > 0 && (
        <section className="mt-7 space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                Student Results
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {filteredAttempts.length} of {attempts.length} attempts
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search student..."
                aria-label="Search students"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter results by status"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-500"
              >
                <option value="ALL">All statuses</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="PENDING">Pending evaluation</option>
                <option value="FINALIZED">Finalized</option>
              </select>
            </div>
          </div>

          {filteredAttempts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No student attempts match your search or filter.
            </p>
          ) : (
            <ul className="exam-list">
              {filteredAttempts.map((attempt) => (
            <li
  key={attempt.attemptId}
  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-teal-200 hover:shadow-md"
>
  <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-slate-50/80 p-5 sm:flex-row sm:items-center">
    <div className="flex items-center gap-3">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-lg font-bold text-teal-800">
        {attempt.studentName
          .trim()
          .split(/\s+/)
          .map((part) => part[0])
          .slice(0, 2)
          .join('')
          .toUpperCase()}
      </div>
      <div>
        <h3 className="font-bold text-slate-900">{attempt.studentName}</h3>
        <p className="mt-1 text-sm text-slate-500">{attempt.studentEmail}</p>
      </div>
    </div>

    <span
      className={`inline-flex w-fit items-center rounded-full px-3 py-1.5 text-xs font-bold ${
        attempt.status === 'IN_PROGRESS'
          ? 'bg-amber-100 text-amber-700'
          : attempt.resultsFinalized
            ? 'bg-emerald-100 text-emerald-700'
            : 'bg-blue-100 text-blue-700'
      }`}
    >
      {attempt.resultsFinalized
        ? 'RESULTS FINALIZED'
        : attempt.status.replaceAll('_', ' ')}
    </span>
  </div>

  <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
    <div className="rounded-xl bg-teal-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Score</p>
      <p className="mt-2 text-2xl font-bold text-teal-900">
        {attempt.marksObtained ?? '—'}
        <span className="text-sm font-medium text-teal-700">
          {' '}/ {attempt.totalMarks ?? '—'}
        </span>
      </p>
    </div>

    <div className="rounded-xl bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Monitoring events</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">
        {attempt.monitoringEventCount ?? 0}
      </p>
    </div>

    <div className="col-span-2 rounded-xl bg-slate-50 p-4 sm:col-span-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted</p>
      <p className="mt-2 text-sm font-semibold text-slate-800">
        {formatDate(attempt.submittedAt)}
      </p>
    </div>
  </div>

  <div className="flex flex-col gap-2 px-5 pb-4 text-xs text-slate-500 sm:flex-row sm:gap-6">
    <p>
      <span className="font-semibold text-slate-700">Started:</span>{' '}
      {formatDate(attempt.startedAt)}
    </p>
    <p>
      <span className="font-semibold text-slate-700">Exam:</span>{' '}
      {attempt.examTitle}
    </p>
  </div>

  <div className="flex flex-wrap gap-3 border-t border-slate-100 p-5">
    <button
      className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
      type="button"
      disabled={isLoadingAnswers && selectedAttemptId === attempt.attemptId}
      onClick={() => {
        if (attemptAnswers?.attempt.attemptId === attempt.attemptId) {
          setAttemptAnswers(null)
          return
        }
        void handleViewAnswers(attempt.attemptId)
      }}
    >
      {isLoadingAnswers && selectedAttemptId === attempt.attemptId
        ? 'Loading answers...'
        : 'View Answers →'}
    </button>

    <button
      className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-500 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
      type="button"
      disabled={isLoadingMonitoring && monitoringAttemptId === attempt.attemptId}
      onClick={() => {
        if (monitoringAttemptId === attempt.attemptId) {
          setMonitoringAttemptId('')
          setMonitoringEvents([])
          return
        }
        void handleViewMonitoring(attempt.attemptId)
      }}
    >
      {isLoadingMonitoring && monitoringAttemptId === attempt.attemptId
        ? 'Loading monitoring...'
        : 'View Monitoring'}
    </button>
  </div>


{monitoringAttemptId === attempt.attemptId && (
        <section aria-labelledby="monitoring-events-heading">
          <h3 id="monitoring-events-heading">Monitoring history</h3>

          {attempts
            .filter((attempt) => attempt.attemptId === monitoringAttemptId)
            .map((attempt) => (
              <div key={attempt.attemptId} className="exam-card">
                <p>
                  <strong>Student:</strong> {attempt.studentName}
                </p>
                <p>
                  <strong>Email:</strong> {attempt.studentEmail}
                </p>
                <p>
                  <strong>Student ID:</strong> {attempt.studentId}
                </p>
                <p>
                  <strong>Exam:</strong> {attempt.examTitle}
                </p>
                <p>
                  <strong>Attempt status:</strong> {attempt.status}
                </p>
              </div>
            ))}

          {monitoringError && (
            <p className="alert alert--error" role="alert">
              {monitoringError}
            </p>
          )}

          {isLoadingMonitoring && (
            <p role="status">Loading monitoring events...</p>
          )}

          {!isLoadingMonitoring &&
            !monitoringError &&
            monitoringEvents.length === 0 && (
              <p className="empty-state">
                No monitoring events recorded for this attempt.
              </p>
            )}

          {!isLoadingMonitoring && monitoringEvents.length > 0 && (
            <ul className="exam-list">
              {monitoringEvents.map((event) => (
                <li className="exam-card" key={event.eventId}>
                  <p>
                    Event:{' '}
                    {event.eventType === 'TAB_HIDDEN'
                      ? 'Student switched tabs or hid the exam'
                      : event.eventType === 'WINDOW_BLUR'
                        ? 'Exam window lost focus'
                        : event.eventType === 'FULLSCREEN_EXIT'
                          ? 'Student exited fullscreen mode'
                          : event.eventType}
                  </p>

                  <p>Time: {formatDate(event.occurredAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

{attemptAnswers?.attempt.attemptId === attempt.attemptId && (
        <section aria-labelledby="attempt-answers-heading">
          <h3 id="attempt-answers-heading">
            Answers from {attemptAnswers.attempt.studentName}
          </h3>

          {hasDescriptiveAnswers && (
            <div className="field">
              <button
                className="primary-button"
                type="button"
                disabled={
                  isGrading ||
                  isFinalizing ||
                  savingGradeQuestionId !== null ||
                  !attemptCanBeGraded ||
                  attemptAnswers.attempt.resultsFinalized
                }
                onClick={() => void handleGradeDescriptiveAnswers()}
              >
                {isGrading
                  ? 'Generating suggestions...'
                  : 'Generate AI grading suggestions'}
              </button>

              {!attemptCanBeGraded && (
                <p className="field-hint">
                  AI grading is available after the student submits the
                  attempt.
                </p>
              )}
            </div>
          )}

          {gradingError && (
            <p className="alert alert--error" role="alert">
              {gradingError}
            </p>
          )}

          {gradingMessage && (
            <p className="alert alert--success" role="status">
              {gradingMessage}
            </p>
          )}

          <ol className="question-list">
            {attemptAnswers.answers.map((answer) => (
              <li className="question-card" key={answer.questionId}>
                <h4>
                  Question {answer.questionOrder}: {answer.questionText}
                </h4>

                {answer.questionType === 'MCQ' ? (
                  <div>
                    <p>
                      Student selected:{' '}
                      {answer.selectedChoice ?? 'No answer'}
                    </p>

                    <p>
                      Correct choice: {answer.correctChoice ?? 'Not set'}
                    </p>

                    <p>
                      A. {answer.choiceA ?? '—'} <br />
                      B. {answer.choiceB ?? '—'} <br />
                      C. {answer.choiceC ?? '—'} <br />
                      D. {answer.choiceD ?? '—'}
                    </p>

                    <p>
                      Points: {answer.awardedPoints ?? '—'} / {answer.points}
                    </p>
                  </div>
                ) : (
                  <div>
                    <p>
                      Student answer:{' '}
                      {answer.answerText ?? 'No answer recorded.'}
                    </p>

                    <p>
                      Model answer: {answer.modelAnswer ?? 'Not provided.'}
                    </p>

                    <p>
                      AI suggested score:{' '}
                      {answer.aiSuggestedPoints === null
                        ? 'Not graded yet'
                        : `${answer.aiSuggestedPoints} / ${answer.points}`}
                    </p>

                    {answer.aiFeedback && (
                      <p>AI feedback: {answer.aiFeedback}</p>
                    )}

                    {answer.aiGradedAt && (
                      <p>
                        AI suggestion generated:{' '}
                        {formatDate(answer.aiGradedAt)}
                      </p>
                    )}

                    <p>
                      Saved teacher score:{' '}
                      {answer.awardedPoints === null
                        ? 'Not graded yet'
                        : `${answer.awardedPoints} / ${answer.points}`}
                    </p>

                    <div className="field">
                      <label htmlFor={`final-grade-${answer.questionId}`}>
                        Teacher’s final score (0 to {answer.points})
                      </label>

                      <input
                        id={`final-grade-${answer.questionId}`}
                        type="number"
                        min={0}
                        max={answer.points}
                        step={1}
                        value={gradeValues[answer.questionId] ?? ''}
                        disabled={
                          !attemptCanBeGraded ||
                          savingGradeQuestionId !== null ||
                          isFinalizing ||
                          attemptAnswers.attempt.resultsFinalized
                        }
                        onChange={(event) =>
                          setGradeValues((current) => ({
                            ...current,
                            [answer.questionId]: event.target.value,
                          }))
                        }
                      />
                    </div>

                    <button
                      className="primary-button"
                      type="button"
                      disabled={
                        !attemptCanBeGraded ||
                        savingGradeQuestionId !== null ||
                        isFinalizing ||
                        attemptAnswers.attempt.resultsFinalized
                      }
                      onClick={() => void handleSaveFinalGrade(answer)}
                    >
                      {savingGradeQuestionId === answer.questionId
                        ? 'Saving grade...'
                        : 'Save final grade'}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ol>

          {attemptAnswers.attempt.resultsFinalized ? (
            <p className="alert alert--success" role="status">
              Results declared on{' '}
              {formatDate(attemptAnswers.attempt.resultsFinalizedAt)}.
              Grades are now locked.
            </p>
          ) : (
            <div className="field">
              <button
                className="primary-button"
                type="button"
                disabled={
                  !attemptCanBeGraded ||
                  isFinalizing ||
                  isGrading ||
                  savingGradeQuestionId !== null
                }
                onClick={() => void handleFinalizeResults()}
              >
                {isFinalizing
                  ? 'Finalizing results...'
                  : 'Finalize Results'}
              </button>

              {!attemptCanBeGraded && (
                <p className="field-hint">
                  Results can only be finalized after the student submits.
                </p>
              )}
            </div>
          )}
        </section>
      )}
</li>
          ))}
        </ul>
          )}
          </section>
      )}



      {answersError && (
        <p className="alert alert--error" role="alert">
          {answersError}
        </p>
      )}


    </section>
  )
}

export default TeacherResultsPanel
