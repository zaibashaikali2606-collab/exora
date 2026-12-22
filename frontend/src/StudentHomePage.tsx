
import { useEffect, useRef, useState } from 'react'
import {
  fetchPublishedExams,
  fetchStudentExamQuestions,
  fetchActiveExamAttempt,
  getApiBaseUrl,
  logoutAccount,
  startExamAttempt,
  saveExamAnswer,
  submitExamAttempt,
  type AuthenticatedUser,
  type PublishedExam,
  type StudentQuestion,
  type ExamAttemptResponse,
} from './lib/authApi'

interface StudentHomePageProps {
  student: AuthenticatedUser
  onSignedOut: () => void
}

function StudentHomePage({ student, onSignedOut }: StudentHomePageProps) {
  const apiBaseUrl = getApiBaseUrl()

  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  const [exams, setExams] = useState<PublishedExam[]>([])
  const [isLoadingExams, setIsLoadingExams] = useState(true)
  const [examError, setExamError] = useState<string | null>(null)

  const [selectedExam, setSelectedExam] = useState<PublishedExam | null>(null)
  const [questions, setQuestions] = useState<StudentQuestion[]>([])
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false)
  const [questionError, setQuestionError] = useState<string | null>(null)

  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [attempt, setAttempt] = useState<ExamAttemptResponse | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [result, setResult] = useState<ExamAttemptResponse | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const pendingSaves = useRef<Map<string, Promise<void>>>(new Map())
  const submissionStarted = useRef(false)

  useEffect(() => {
    let isActive = true

    async function loadExams() {
      if (!apiBaseUrl) {
        setExamError('API base URL is not configured.')
        setIsLoadingExams(false)
        return
      }

      try {
        const publishedExams = await fetchPublishedExams(apiBaseUrl)

        if (isActive) {
          setExams(publishedExams)
        }
      } catch (error) {
        if (isActive) {
          setExamError(
            error instanceof Error
              ? error.message
              : 'Failed to load published exams.',
          )
        }
      } finally {
        if (isActive) {
          setIsLoadingExams(false)
        }
      }
    }

    loadExams()

    return () => {
      isActive = false
    }
  }, [apiBaseUrl])

  async function handleStartExam(exam: PublishedExam) {
    if (!apiBaseUrl) {
      setQuestionError('API base URL is not configured.')
      return
    }

    setSelectedExam(exam)
    setQuestions([])
    setAnswers({})
    setAttempt(null)
    setRemainingSeconds(0)
    setResult(null)
    setQuestionError(null)
    setSaveError(null)
    setSubmitError(null)
    setIsLoadingQuestions(true)

    pendingSaves.current.clear()
    submissionStarted.current = false

    try {
      // Check for an existing attempt before creating a new one.
      const activeAttempt = await fetchActiveExamAttempt(
        apiBaseUrl,
        exam.id,
      )

      let currentAttempt: ExamAttemptResponse

      if (activeAttempt) {
        currentAttempt = activeAttempt
        console.log('EXORA: Resuming existing attempt:', currentAttempt)
      } else {
        currentAttempt = await startExamAttempt(apiBaseUrl, exam.id)
        console.log('EXORA: New attempt started:', currentAttempt)
      }

      setAttempt(currentAttempt)

      const examQuestions = await fetchStudentExamQuestions(
        apiBaseUrl,
        exam.id,
      )

      setQuestions(examQuestions)

      if (currentAttempt.status !== 'IN_PROGRESS') {
        setResult(currentAttempt)
        setRemainingSeconds(0)
      } else {
        const expiryTime = Date.parse(currentAttempt.expiresAt)

        if (!Number.isFinite(expiryTime)) {
          throw new Error(
            'The exam expiry time returned by the server is invalid.',
          )
        }

        const secondsRemaining = Math.max(
          0,
          Math.ceil((expiryTime - Date.now()) / 1000),
        )

        setRemainingSeconds(secondsRemaining)

        console.log('EXORA TIMER CHECK:', {
          status: currentAttempt.status,
          startedAt: currentAttempt.startedAt,
          expiresAt: currentAttempt.expiresAt,
          currentTime: new Date().toISOString(),
          secondsRemaining,
        })
      }
    } catch (error) {
      setQuestionError(
        error instanceof Error
          ? error.message
          : 'Failed to start or resume the exam.',
      )
    } finally {
      setIsLoadingQuestions(false)
    }
  }

  function handleAnswerChange(question: StudentQuestion, answer: string) {
    setAnswers((previous) => ({
      ...previous,
      [question.id]: answer,
    }))

    if (!apiBaseUrl || !attempt || attempt.status !== 'IN_PROGRESS') {
      return
    }

    const isMcq = question.questionType === 'MCQ'

    if (!answer.trim()) {
      return
    }

    setSaveError(null)

    const previousSave =
      pendingSaves.current.get(question.id) ?? Promise.resolve()

    const nextSave = previousSave
      .catch(() => undefined)
      .then(async () => {
        await saveExamAnswer(
          apiBaseUrl,
          attempt.attemptId,
          question.id,
          answer,
          isMcq,
        )
      })
      .catch((error: unknown) => {
        setSaveError(
          error instanceof Error ? error.message : 'Failed to save an answer.',
        )
        throw error
      })

    pendingSaves.current.set(question.id, nextSave)

    void nextSave.finally(() => {
      if (pendingSaves.current.get(question.id) === nextSave) {
        pendingSaves.current.delete(question.id)
      }
    }).catch(() => {
      // The error is displayed through saveError.
    })
  }

  async function handleSubmitExam(automatic = false) {
    if (
      !apiBaseUrl ||
      !attempt ||
      attempt.status !== 'IN_PROGRESS' ||
      submissionStarted.current
    ) {
      return
    }

    submissionStarted.current = true
    setIsSubmitting(true)
    setSubmitError(null)

    try {
      // Wait for all pending answer saves before submitting.
      await Promise.all([...pendingSaves.current.values()])

      const submittedAttempt = await submitExamAttempt(
        apiBaseUrl,
        attempt.attemptId,
      )

      setAttempt(submittedAttempt)
      setResult(submittedAttempt)
    } catch (error) {
      submissionStarted.current = false

      setSubmitError(
        error instanceof Error ? error.message : 'Failed to submit exam.',
      )
    } finally {
      setIsSubmitting(false)
    }

    if (automatic) {
      setRemainingSeconds(0)
    }
  }

  // Countdown is calculated from the backend expiry timestamp.
  // Refreshing the page does not restart the timer.
  useEffect(() => {
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return
    }

    const expiresAt = attempt.expiresAt

    function updateTimer() {
      const seconds = Math.max(
        0,
        Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000),
      )

      setRemainingSeconds(seconds)
    }

    updateTimer()

    const interval = window.setInterval(updateTimer, 1000)

    return () => window.clearInterval(interval)
  }, [attempt])

  // Automatically submit when the actual backend deadline has passed.
  useEffect(() => {
    if (
      !attempt ||
      attempt.status !== 'IN_PROGRESS' ||
      isSubmitting ||
      result
    ) {
      return
    }

    const expiryTime = Date.parse(attempt.expiresAt)

    if (!Number.isFinite(expiryTime)) {
      return
    }

    if (Date.now() >= expiryTime) {
      void handleSubmitExam(true)
    }
  }, [remainingSeconds, attempt, isSubmitting, result])

  function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60)
    const remaining = seconds % 60

    return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
  }

  function handleBackToExams() {
    setSelectedExam(null)
    setQuestions([])
    setAnswers({})
    setAttempt(null)
    setRemainingSeconds(0)
    setResult(null)
    setQuestionError(null)
    setSaveError(null)
    setSubmitError(null)

    pendingSaves.current.clear()
    submissionStarted.current = false
  }

  async function handleLogout() {
    if (isLoggingOut) {
      return
    }

    setLogoutError(null)

    if (!apiBaseUrl) {
      setLogoutError(
        'Cannot sign out because the API base URL is not configured.',
      )
      return
    }

    setIsLoggingOut(true)

    try {
      await logoutAccount(apiBaseUrl)
      onSignedOut()
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : 'Failed to sign out.',
      )
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div className="exam-layout">
      <section
        className="panel auth-panel"
        aria-labelledby="student-dashboard-heading"
      >
        <div className="panel-header">
          <h2 id="student-dashboard-heading">Student Dashboard</h2>

          <span className="status-badge status-badge--published">
            {student.role}
          </span>
        </div>

        <p className="panel-subtitle">
          Welcome back to your Exora student portal.
        </p>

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

        {logoutError && (
          <p className="alert alert--error" role="alert">
            {logoutError}
          </p>
        )}
      </section>

      <section
        className="panel auth-panel"
        aria-labelledby="published-exams-heading"
      >
        <div className="panel-header">
          <h2 id="published-exams-heading">
            {selectedExam ? selectedExam.title : 'Published Exams'}
          </h2>
        </div>

        {!selectedExam && (
          <>
            <p className="panel-subtitle">
              Exams made available by your teachers will appear here.
            </p>

            {isLoadingExams && (
              <p role="status">Loading published exams...</p>
            )}

            {examError && (
              <p className="alert alert--error" role="alert">
                {examError}
              </p>
            )}

            {!isLoadingExams && !examError && exams.length === 0 && (
              <p className="panel-subtitle">
                No published exams are available right now. Please check again
                later.
              </p>
            )}

            {!isLoadingExams && !examError && exams.length > 0 && (
              <div className="published-exam-list">
                {exams.map((exam) => (
                  <article className="published-exam-item" key={exam.id}>
                    <h3>{exam.title}</h3>

                    {exam.description && <p>{exam.description}</p>}

                    <p>
                      Duration: {exam.durationMinutes ?? 'Not specified'}{' '}
                      minutes
                    </p>

                    <span className="status-badge status-badge--published">
                      {exam.status}
                    </span>

                    <div className="form-actions">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => handleStartExam(exam)}
                        disabled={isLoadingQuestions}
                      >
                        Attempt Exam
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {selectedExam && (
          <div className="exam-attempt">
            <p className="panel-subtitle">
              Duration: {selectedExam.durationMinutes ?? 'Not specified'}{' '}
              minutes
            </p>

            {attempt?.status === 'IN_PROGRESS' && !result && (
              <p role="timer" aria-live="off">
                Time remaining:{' '}
                <strong>{formatTime(remainingSeconds)}</strong>
              </p>
            )}

            {!result && (
              <button
                type="button"
                className="secondary-button"
                onClick={handleBackToExams}
                disabled={isLoadingQuestions || isSubmitting || !!attempt}
              >
                Back to Published Exams
              </button>
            )}

            {isLoadingQuestions && (
              <p role="status">
                Checking existing attempt and loading questions...
              </p>
            )}

            {questionError && (
              <p className="alert alert--error" role="alert">
                {questionError}
              </p>
            )}

            {saveError && (
              <p className="alert alert--error" role="alert">
                Answer saving issue: {saveError}
              </p>
            )}

            {submitError && (
              <p className="alert alert--error" role="alert">
                {submitError}
              </p>
            )}

            {!isLoadingQuestions &&
              !questionError &&
              questions.length === 0 &&
              !result && (
                <p className="panel-subtitle">
                  No questions are available for this exam yet.
                </p>
              )}

            {!result && !isLoadingQuestions && questions.length > 0 && (
              <>
                <div className="question-list">
                  {questions.map((question, index) => {
                    const choices = [
                      { label: 'A', value: question.choiceA },
                      { label: 'B', value: question.choiceB },
                      { label: 'C', value: question.choiceC },
                      { label: 'D', value: question.choiceD },
                    ].filter(
                      (choice): choice is { label: string; value: string } =>
                        choice.value !== null && choice.value.trim() !== '',
                    )

                    return (
                      <article
                        className="published-exam-item"
                        key={question.id}
                      >
                        <h3>Question {index + 1}</h3>
                        <p>{question.questionText}</p>
                        <p>Points: {question.points}</p>

                        {question.questionType === 'MCQ' ? (
                          <div className="question-options">
                            {choices.map((choice) => (
                              <label key={choice.label}>
                                <input
                                  type="radio"
                                  name={`question-${question.id}`}
                                  value={choice.label}
                                  checked={
                                    answers[question.id] === choice.label
                                  }
                                  disabled={
                                    isSubmitting ||
                                    !attempt ||
                                    attempt.status !== 'IN_PROGRESS'
                                  }
                                  onChange={() =>
                                    handleAnswerChange(question, choice.label)
                                  }
                                />
                                {' '}
                                {choice.label}. {choice.value}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <textarea
                            rows={4}
                            placeholder="Type your answer here..."
                            value={answers[question.id] ?? ''}
                            disabled={
                              isSubmitting ||
                              !attempt ||
                              attempt.status !== 'IN_PROGRESS'
                            }
                            onChange={(event) =>
                              handleAnswerChange(question, event.target.value)
                            }
                          />
                        )}
                      </article>
                    )
                  })}
                </div>

                <p className="panel-subtitle">
                  Answers entered:{' '}
                  {
                    Object.values(answers).filter((answer) => answer.trim())
                      .length
                  }{' '}
                  / {questions.length}
                </p>

                <div className="form-actions">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => void handleSubmitExam()}
                    disabled={
                      !attempt ||
                      attempt.status !== 'IN_PROGRESS' ||
                      isSubmitting ||
                      !!saveError
                    }
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Exam'}
                  </button>
                </div>
              </>
            )}

            {result && (
              <section className="published-exam-item" aria-live="polite">
                <h3>Exam attempt has ended</h3>
                <p>Status: {result.status}</p>
                <p>
                  Marks obtained: {result.marksObtained ?? 0} /{' '}
                  {result.totalMarks ?? 0}
                </p>
                <p className="panel-subtitle">
                  Descriptive answers are awaiting AI evaluation. The displayed
                  marks are provisional.
                </p>

                <button
                  type="button"
                  className="primary-button"
                  onClick={handleBackToExams}
                >
                  Back to Published Exams
                </button>
              </section>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

export default StudentHomePage
