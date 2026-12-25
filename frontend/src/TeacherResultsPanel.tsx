import { useEffect, useState } from 'react'
import {
  extractErrorMessage,
  getApiBaseUrl,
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

function TeacherResultsPanel({ exams }: Props) {
  const apiBaseUrl = getApiBaseUrl()
  const [examId, setExamId] = useState('')
  const [attempts, setAttempts] = useState<AttemptSummary[]>([])
  const [selectedAttemptId, setSelectedAttemptId] = useState('')
  const [attemptAnswers, setAttemptAnswers] =
    useState<AttemptAnswers | null>(null)
  const [isLoadingAttempts, setIsLoadingAttempts] = useState(false)
  const [isLoadingAnswers, setIsLoadingAnswers] = useState(false)
  const [attemptsError, setAttemptsError] = useState<string | null>(null)
  const [answersError, setAnswersError] = useState<string | null>(null)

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
      setAnswersError(null)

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
    setAnswersError(null)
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

      setAttemptAnswers((await response.json()) as AttemptAnswers)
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
            </li>
          ))}
        </ul>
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
                  </div>
                )}

                <p>
                  Points: {answer.awardedPoints ?? '—'} / {answer.points}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </section>
  )
}

export default TeacherResultsPanel