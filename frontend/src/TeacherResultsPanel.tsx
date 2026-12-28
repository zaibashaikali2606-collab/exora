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
  monitoringEventCount: number
}
interface MonitoringEvent {
  eventId: string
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
  const [savingGradeQuestionId, setSavingGradeQuestionId] =
    useState<string | null>(null)
  const [attemptsError, setAttemptsError] = useState<string | null>(null)
  const [answersError, setAnswersError] = useState<string | null>(null)
  const [gradingError, setGradingError] = useState<string | null>(null)
  const [gradingMessage, setGradingMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!exams.some((exam) => exam.id === examId)) {
      setExamId(exams[0]?.id ?? '')
    }
  }, [exams, examId])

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

      if (!apiBaseUrl || !examId) {
        setIsLoadingAttempts(false)
        setAttemptsError(null)
        return
      }

      setIsLoadingAttempts(true)
      setAttemptsError(null)

      try {
        const response = await fetch(
          `${apiBaseUrl}/api/teacher/exams/${examId}/attempts`,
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
        if (active) setAttempts(data)
      } catch (error) {
        if (active) {
          setAttemptsError(
            error instanceof Error
              ? error.message
              : 'Failed to load exam results.',
          )
        }
      } finally {
        if (active) setIsLoadingAttempts(false)
      }
    }

    void loadAttempts()

    return () => {
      active = false
    }
  }, [apiBaseUrl, examId])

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

  const hasDescriptiveAnswers =
    attemptAnswers?.answers.some(
      (answer) => answer.questionType === 'DESCRIPTIVE',
    ) ?? false

  const attemptCanBeGraded =
    attemptAnswers?.attempt.status !== 'IN_PROGRESS'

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
            value={examId}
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

      {isLoadingAttempts && <p role="status">Loading student attempts...</p>}

      {attemptsError && (
        <p className="alert alert--error" role="alert">
          {attemptsError}
        </p>
      )}

      {!isLoadingAttempts &&
        !attemptsError &&
        examId &&
        attempts.length === 0 && (
          <p className="empty-state">No student attempts for this exam yet.</p>
        )}

      {attempts.length > 0 && (
        <ul className="exam-list">
          {attempts.map((attempt) => (
            <li className="exam-card" key={attempt.attemptId}>
              <h3>{attempt.studentName}</h3>
              <p>{attempt.studentEmail}</p>
              <p>Status: {attempt.status}</p>
              <p>
                Score: {attempt.marksObtained ?? '—'} /{' '}
                {attempt.totalMarks ?? '—'}
              </p>
              <p>Submitted: {formatDate(attempt.submittedAt)}</p>
              <button
                className="primary-button"
                type="button"
                disabled={
                  isLoadingAnswers &&
                  selectedAttemptId === attempt.attemptId
                }
                onClick={() => void handleViewAnswers(attempt.attemptId)}
              >
                {isLoadingAnswers &&
                selectedAttemptId === attempt.attemptId
                  ? 'Loading answers...'
                  : 'View Answers'}
              </button>
              <p>
  Monitoring events: {attempt.monitoringEventCount ?? 0}
</p>

<button
  className="secondary-button"
  type="button"
  disabled={
    isLoadingMonitoring &&
    monitoringAttemptId === attempt.attemptId
  }
  onClick={() => void handleViewMonitoring(attempt.attemptId)}
>
  {isLoadingMonitoring &&
  monitoringAttemptId === attempt.attemptId
    ? 'Loading monitoring...'
    : 'View Monitoring'}
</button>
            </li>
          ))}
        </ul>
      )}
      {monitoringAttemptId && (
  <section aria-labelledby="monitoring-events-heading">
    <h3 id="monitoring-events-heading">
  Monitoring history
</h3>

{attempts
  .filter((attempt) => attempt.attemptId === monitoringAttemptId)
  .map((attempt) => (
    <div key={attempt.attemptId} className="exam-card">
      <p><strong>Student:</strong> {attempt.studentName}</p>
      <p><strong>Email:</strong> {attempt.studentEmail}</p>
      <p><strong>Student ID:</strong> {attempt.studentId}</p>
      <p><strong>Exam:</strong> {attempt.examTitle}</p>
      <p><strong>Attempt status:</strong> {attempt.status}</p>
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
              Event: {event.eventType === 'TAB_HIDDEN'
                ? 'Student switched tabs or hid the exam'
                : event.eventType === 'WINDOW_BLUR'
                  ? 'Exam window lost focus'
                  : event.eventType}
            </p>
            <p>Time: {formatDate(event.occurredAt)}</p>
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

      {attemptAnswers && (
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
                  savingGradeQuestionId !== null ||
                  !attemptCanBeGraded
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
                          savingGradeQuestionId !== null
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
                        savingGradeQuestionId !== null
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
        </section>
      )}
    </section>
  )
}

export default TeacherResultsPanel