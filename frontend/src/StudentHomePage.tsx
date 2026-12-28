import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  fetchPublishedExams,
  fetchStudentClassrooms,
  fetchStudentExamQuestions,
  fetchActiveExamAttempt,
  getApiBaseUrl,
  joinStudentClassroom,
  logoutAccount,
  recordMonitoringEvent,
  startExamAttempt,
  saveExamAnswer,
  submitExamAttempt,
  type AuthenticatedUser,
  type PublishedExam,
  type StudentClassroom,
  type StudentQuestion,
  type ExamAttemptResponse,
} from './lib/authApi'
import StudentResultsPanel from './StudentResultsPanel'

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

  const [classrooms, setClassrooms] = useState<StudentClassroom[]>([])
  const [isLoadingClassrooms, setIsLoadingClassrooms] = useState(true)
  const [joinCode, setJoinCode] = useState('')
  const [isJoiningClassroom, setIsJoiningClassroom] = useState(false)
  const [classroomError, setClassroomError] = useState<string | null>(null)
  const [classroomSuccess, setClassroomSuccess] = useState<string | null>(null)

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
    const [monitoringEventCount, setMonitoringEventCount] = useState(0)
  const [monitoringError, setMonitoringError] = useState<string | null>(null)
  const lastMonitoringEventAt = useRef(0)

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
        if (isActive) setExams(publishedExams)
      } catch (error) {
        if (isActive) {
          setExamError(
            error instanceof Error ? error.message : 'Failed to load assigned exams.',
          )
        }
      } finally {
        if (isActive) setIsLoadingExams(false)
      }
    }

    void loadExams()
    return () => {
      isActive = false
    }
  }, [apiBaseUrl])

  useEffect(() => {
    let isActive = true

    async function loadClassrooms() {
      if (!apiBaseUrl) {
        setClassroomError('API base URL is not configured.')
        setIsLoadingClassrooms(false)
        return
      }

      try {
        const joinedClassrooms = await fetchStudentClassrooms(apiBaseUrl)
        if (isActive) {
          setClassrooms(joinedClassrooms)
          setClassroomError(null)
        }
      } catch (error) {
        if (isActive) {
          setClassroomError(
            error instanceof Error ? error.message : 'Failed to load your classrooms.',
          )
        }
      } finally {
        if (isActive) setIsLoadingClassrooms(false)
      }
    }

    void loadClassrooms()
    return () => {
      isActive = false
    }
  }, [apiBaseUrl])

  async function handleJoinClassroom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isJoiningClassroom) return

    if (!apiBaseUrl) {
      setClassroomError('API base URL is not configured.')
      return
    }

    const normalizedCode = joinCode.trim().toUpperCase()
    if (normalizedCode.length !== 8) {
      setClassroomError('Enter the 8-character join code from your teacher.')
      setClassroomSuccess(null)
      return
    }

    setIsJoiningClassroom(true)
    setClassroomError(null)
    setClassroomSuccess(null)

    try {
      const joinedClassroom = await joinStudentClassroom(apiBaseUrl, normalizedCode)

      setClassrooms((current) =>
        current.some((classroom) => classroom.id === joinedClassroom.id)
          ? current
          : [joinedClassroom, ...current],
      )
      setJoinCode('')
      setClassroomSuccess(`You joined ${joinedClassroom.name}.`)

      try {
        setExams(await fetchPublishedExams(apiBaseUrl))
        setExamError(null)
      } catch (error) {
        setExamError(
          error instanceof Error
            ? error.message
            : 'Joined the classroom, but could not refresh exams.',
        )
      }
    } catch (error) {
      setClassroomError(
        error instanceof Error ? error.message : 'Failed to join classroom.',
      )
    } finally {
      setIsJoiningClassroom(false)
    }
  }

  async function handleStartExam(exam: PublishedExam) {
    if (!apiBaseUrl) {
      setQuestionError('API base URL is not configured.')
      setMonitoringEventCount(0)
      setMonitoringError(null)
lastMonitoringEventAt.current = 0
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
      const activeAttempt = await fetchActiveExamAttempt(apiBaseUrl, exam.id)
      const currentAttempt =
        activeAttempt ?? (await startExamAttempt(apiBaseUrl, exam.id))

      setAttempt(currentAttempt)
      const examQuestions = await fetchStudentExamQuestions(apiBaseUrl, exam.id)
      setQuestions(examQuestions)

      if (currentAttempt.status !== 'IN_PROGRESS') {
        setResult(currentAttempt)
        setRemainingSeconds(0)
      } else {
        const expiryTime = Date.parse(currentAttempt.expiresAt)
        if (!Number.isFinite(expiryTime)) {
          throw new Error('The exam expiry time returned by the server is invalid.')
        }

        setRemainingSeconds(Math.max(0, Math.ceil((expiryTime - Date.now()) / 1000)))
      }
    } catch (error) {
      setQuestionError(
        error instanceof Error ? error.message : 'Failed to start or resume the exam.',
      )
    } finally {
      setIsLoadingQuestions(false)
    }
  }

  function handleAnswerChange(question: StudentQuestion, answer: string) {
    setAnswers((previous) => ({ ...previous, [question.id]: answer }))

    if (!apiBaseUrl || !attempt || attempt.status !== 'IN_PROGRESS') return
    if (!answer.trim()) return

    setSaveError(null)
    const isMcq = question.questionType === 'MCQ'
    const previousSave = pendingSaves.current.get(question.id) ?? Promise.resolve()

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
      // The save issue is shown through saveError.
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
      await Promise.all([...pendingSaves.current.values()])
      const submittedAttempt = await submitExamAttempt(apiBaseUrl, attempt.attemptId)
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

    if (automatic) setRemainingSeconds(0)
  }

  useEffect(() => {
    if (!attempt || attempt.status !== 'IN_PROGRESS') return

    const expiresAt = attempt.expiresAt
    function updateTimer() {
      setRemainingSeconds(
        Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000)),
      )
    }

    updateTimer()
    const interval = window.setInterval(updateTimer, 1000)
    return () => window.clearInterval(interval)
  }, [attempt])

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
    if (!Number.isFinite(expiryTime)) return

    if (Date.now() >= expiryTime) {
      void handleSubmitExam(true)
    }
  }, [remainingSeconds, attempt, isSubmitting, result])
    useEffect(() => {
    if (
      !apiBaseUrl ||
      !attempt ||
      attempt.status !== 'IN_PROGRESS' ||
      result
    ) {
      return
    }

    const attemptId = attempt.attemptId

    function recordEvent(eventType: 'TAB_HIDDEN' | 'WINDOW_BLUR') {
      const now = Date.now()

      // Prevent duplicate events from one tab switch.
      if (now - lastMonitoringEventAt.current < 1500) {
        return
      }

      lastMonitoringEventAt.current = now
      setMonitoringEventCount((count) => count + 1)
      setMonitoringError(null)

      void recordMonitoringEvent(apiBaseUrl, attemptId, eventType).catch(
        (error: unknown) => {
          setMonitoringError(
            error instanceof Error
              ? error.message
              : 'Could not save the monitoring event.',
          )
        },
      )
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        recordEvent('TAB_HIDDEN')
      }
    }

    function handleWindowBlur() {
      if (document.visibilityState === 'visible') {
        recordEvent('WINDOW_BLUR')
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('blur', handleWindowBlur)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('blur', handleWindowBlur)
    }
  }, [apiBaseUrl, attempt, result])

  function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60)
    const remainder = seconds % 60
    return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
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
    setMonitoringEventCount(0)
setMonitoringError(null)
lastMonitoringEventAt.current = 0

    pendingSaves.current.clear()
    submissionStarted.current = false
  }

  async function handleLogout() {
    if (isLoggingOut) return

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

  const firstName = student.fullName.trim().split(/\s+/)[0] || 'student'
  const answeredCount = Object.values(answers).filter((answer) => answer.trim()).length

  return (
    <main className="student-dashboard">
      <div className="student-dashboard__content">
        <header className="student-dashboard__welcome">
          <div className="student-dashboard__identity">
            <span className="student-dashboard__avatar" aria-hidden="true">
              {student.fullName.trim().charAt(0).toUpperCase() || 'S'}
            </span>
            <div>
              <p className="student-dashboard__eyebrow">STUDENT SPACE</p>
              <h1>Welcome back, {firstName}.</h1>
              <p>Your classrooms, exams, and results—all in one place.</p>
            </div>
          </div>

          <button
            type="button"
            className="student-dashboard__logout"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing out…' : 'Log out'}
          </button>
        </header>

        {logoutError && (
          <p className="alert alert--error" role="alert">{logoutError}</p>
        )}

        {!selectedExam ? (
          <>
            <section className="student-dashboard__summary" aria-label="Your activity">
              <article className="student-dashboard__stat">
                <span className="student-dashboard__stat-icon" aria-hidden="true">C</span>
                <div>
                  <p>Joined classrooms</p>
                  <strong>{isLoadingClassrooms ? '…' : classrooms.length}</strong>
                </div>
              </article>

              <article className="student-dashboard__stat">
                <span
                  className="student-dashboard__stat-icon student-dashboard__stat-icon--blue"
                  aria-hidden="true"
                >
                  E
                </span>
                <div>
                  <p>Assigned exams</p>
                  <strong>{isLoadingExams ? '…' : exams.length}</strong>
                </div>
              </article>

              <article className="student-dashboard__stat student-dashboard__stat--profile">
                <div>
                  <p>Signed in as</p>
                  <strong>{student.fullName}</strong>
                  <small>{student.email}</small>
                </div>
              </article>
            </section>

            <div className="student-dashboard__grid">
              <section
                className="student-dashboard__card"
                aria-labelledby="student-classrooms-heading"
              >
                <div className="student-dashboard__section-heading">
                  <div>
                    <p className="student-dashboard__eyebrow">YOUR LEARNING GROUPS</p>
                    <h2 id="student-classrooms-heading">Your classrooms</h2>
                  </div>
                  <span className="student-dashboard__section-icon" aria-hidden="true">C</span>
                </div>

                <p className="student-dashboard__description">
                  Enter the 8-character code shared by your teacher to join a classroom.
                </p>

                <form className="student-dashboard__join-form" onSubmit={handleJoinClassroom}>
                  <label htmlFor="classroom-join-code">Classroom join code</label>
                  <div className="student-dashboard__join-controls">
                    <input
                      id="classroom-join-code"
                      name="joinCode"
                      type="text"
                      value={joinCode}
                      onChange={(event) => {
                        setJoinCode(event.target.value.toUpperCase())
                        setClassroomError(null)
                        setClassroomSuccess(null)
                      }}
                      maxLength={8}
                      minLength={8}
                      autoComplete="off"
                      placeholder="Enter code"
                      disabled={isJoiningClassroom}
                      required
                    />
                    <button
                      type="submit"
                      className="student-dashboard__primary-button"
                      disabled={isJoiningClassroom || joinCode.trim().length !== 8}
                    >
                      {isJoiningClassroom ? 'Joining…' : 'Join classroom'}
                    </button>
                  </div>
                </form>

                {classroomError && (
                  <p className="alert alert--error" role="alert">{classroomError}</p>
                )}
                {classroomSuccess && (
                  <p className="alert alert--success" role="status">{classroomSuccess}</p>
                )}
                {isLoadingClassrooms && (
                  <p className="student-dashboard__loading" role="status">
                    Loading your classrooms…
                  </p>
                )}

                {!isLoadingClassrooms && classrooms.length === 0 && !classroomError && (
                  <div className="student-dashboard__empty">
                    <strong>No classrooms yet</strong>
                    <p>Join one with the code provided by your teacher.</p>
                  </div>
                )}

                {!isLoadingClassrooms && classrooms.length > 0 && (
                  <ul className="student-dashboard__classroom-list">
                    {classrooms.map((classroom) => (
                      <li key={classroom.id}>
                        <span className="student-dashboard__classroom-mark" aria-hidden="true">
                          {classroom.name.trim().charAt(0).toUpperCase() || 'C'}
                        </span>
                        <span>{classroom.name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                className="student-dashboard__card"
                aria-labelledby="assigned-exams-heading"
              >
                <div className="student-dashboard__section-heading">
                  <div>
                    <p className="student-dashboard__eyebrow">READY WHEN YOU ARE</p>
                    <h2 id="assigned-exams-heading">Assigned exams</h2>
                  </div>
                  <span
                    className="student-dashboard__section-icon student-dashboard__section-icon--blue"
                    aria-hidden="true"
                  >
                    E
                  </span>
                </div>

                <p className="student-dashboard__description">
                  Exams assigned to your classrooms appear here.
                </p>

                {isLoadingExams && (
                  <p className="student-dashboard__loading" role="status">
                    Loading assigned exams…
                  </p>
                )}
                {examError && (
                  <p className="alert alert--error" role="alert">{examError}</p>
                )}

                {!isLoadingExams && !examError && exams.length === 0 && (
                  <div className="student-dashboard__empty">
                    <strong>No assigned exams right now</strong>
                    <p>Join a classroom or check again later.</p>
                  </div>
                )}

                {!isLoadingExams && !examError && exams.length > 0 && (
                  <div className="student-dashboard__exam-list">
                    {exams.map((exam) => (
                      <article className="student-dashboard__exam" key={exam.id}>
                        <div className="student-dashboard__exam-heading">
                          <div>
                            <h3>{exam.title}</h3>
                            {exam.description && <p>{exam.description}</p>}
                          </div>
                          <span className="student-dashboard__exam-status">{exam.status}</span>
                        </div>

                        <div className="student-dashboard__exam-footer">
                          <span>
                            Duration: {exam.durationMinutes ?? 'Not specified'} minutes
                          </span>
                          <button
                            type="button"
                            className="student-dashboard__primary-button"
                            onClick={() => void handleStartExam(exam)}
                            disabled={isLoadingQuestions}
                          >
                            {isLoadingQuestions ? 'Loading…' : 'Attempt exam'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="student-dashboard__results" aria-label="Exam results">
              <StudentResultsPanel />
            </section>
          </>
        ) : (
          <section className="student-dashboard__attempt" aria-labelledby="active-exam-heading">
            <div className="student-dashboard__attempt-header">
              <div>
                <p className="student-dashboard__eyebrow">EXAM IN PROGRESS</p>
                <h2 id="active-exam-heading">{selectedExam.title}</h2>
                <p className="student-dashboard__description">
                  Duration: {selectedExam.durationMinutes ?? 'Not specified'} minutes
                </p>
              </div>

              {attempt?.status === 'IN_PROGRESS' && !result && (
                <div className="student-dashboard__timer" role="timer" aria-live="off">
                  <span>Time remaining</span>
                  <strong>{formatTime(remainingSeconds)}</strong>
                </div>
              )}
            </div>
                          {attempt?.status === 'IN_PROGRESS' && !result && (
                <div
                  className="alert alert--warning"
                  role="status"
                  aria-live="polite"
                  style={{
                    marginTop: '16px',
                    marginBottom: '16px',
                  }}
                >
                  <strong>Exam monitoring active</strong>
                  <p>
                    Keep this exam tab open. Switching tabs or leaving the exam
                    window may be recorded.
                  </p>
                  {monitoringEventCount > 0 && (
                    <p>
                      Tab or window switches detected: {monitoringEventCount}
                    </p>
                  )}
                  {monitoringError && (
                    <p role="alert">
                      Monitoring save issue: {monitoringError}
                    </p>
                  )}
                </div>
              )}
            {!result && (
              <button
                type="button"
                className="student-dashboard__secondary-button"
                onClick={handleBackToExams}
                disabled={isLoadingQuestions || isSubmitting || !!attempt}
              >
                Back to assigned exams
              </button>
            )}

            {isLoadingQuestions && (
              <p className="student-dashboard__loading" role="status">
                Checking your attempt and loading questions…
              </p>
            )}
            {questionError && (
              <p className="alert alert--error" role="alert">{questionError}</p>
            )}
            {saveError && (
              <p className="alert alert--error" role="alert">
                Answer saving issue: {saveError}
              </p>
            )}
            {submitError && (
              <p className="alert alert--error" role="alert">{submitError}</p>
            )}

            {!isLoadingQuestions && !questionError && questions.length === 0 && !result && (
              <p className="student-dashboard__empty">
                No questions are available for this exam yet.
              </p>
            )}

            {!result && !isLoadingQuestions && questions.length > 0 && (
              <>
                <div className="student-dashboard__question-list">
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
                      <article className="student-dashboard__question" key={question.id}>
                        <div className="student-dashboard__question-heading">
                          <span>Question {index + 1}</span>
                          <span>{question.points} points</span>
                        </div>
                        <h3>{question.questionText}</h3>

                        {question.questionType === 'MCQ' ? (
                          <div className="student-dashboard__choices">
                            {choices.map((choice) => (
                              <label key={choice.label}>
                                <input
                                  type="radio"
                                  name={`question-${question.id}`}
                                  value={choice.label}
                                  checked={answers[question.id] === choice.label}
                                  disabled={
                                    isSubmitting ||
                                    !attempt ||
                                    attempt.status !== 'IN_PROGRESS'
                                  }
                                  onChange={() =>
                                    handleAnswerChange(question, choice.label)
                                  }
                                />
                                <span><strong>{choice.label}.</strong> {choice.value}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <textarea
                            rows={5}
                            aria-label={`Answer to question ${index + 1}`}
                            placeholder="Type your answer here…"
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

                <div className="student-dashboard__submit-row">
                  <p>
                    Answers entered: <strong>{answeredCount} / {questions.length}</strong>
                  </p>
                  <button
                    type="button"
                    className="student-dashboard__primary-button"
                    onClick={() => void handleSubmitExam()}
                    disabled={
                      !attempt ||
                      attempt.status !== 'IN_PROGRESS' ||
                      isSubmitting ||
                      !!saveError
                    }
                  >
                    {isSubmitting ? 'Submitting…' : 'Submit exam'}
                  </button>
                </div>
              </>
            )}

            {result && (
              <section className="student-dashboard__result" aria-live="polite">
                <span className="student-dashboard__result-check" aria-hidden="true">✓</span>
                <h3>Exam attempt has ended</h3>
                <p>Status: {result.status}</p>
                <p>
                Your exam has been submitted successfully. Your score will become
                available in My Exam Results after your teacher declares the results.
                </p>
                <button
                  type="button"
                  className="student-dashboard__primary-button"
                  onClick={handleBackToExams}
                >
                  Back to assigned exams
                </button>
              </section>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

export default StudentHomePage