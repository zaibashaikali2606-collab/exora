import { useCallback, useEffect, useState } from 'react'
import { extractErrorMessage, getApiBaseUrl } from './lib/authApi'

interface StudentResult {
  attemptId: string
  examTitle: string
  status: string
  submittedAt: string | null
  marksObtained: number | null
  totalMarks: number | null
  mcqMarksObtained: number
  mcqTotalMarks: number
  gradingPending: boolean
  resultsFinalized: boolean
  resultsFinalizedAt: string | null
}

function formatDate(value: string | null) {
  if (!value) return 'Not available'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Not available'

  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatStatus(value: string) {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function StudentResultsPanel() {
  const apiBaseUrl = getApiBaseUrl()
  const [results, setResults] = useState<StudentResult[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const loadResults = useCallback(async () => {
    if (!apiBaseUrl) {
      setError('API base URL is not configured.')
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/student/attempts/results`,
        { credentials: 'include' },
      )

      if (!response.ok) {
        throw new Error(
          await extractErrorMessage(response, 'Failed to load your results.'),
        )
      }

      setResults((await response.json()) as StudentResult[])
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Failed to load your results.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [apiBaseUrl])

  useEffect(() => {
    void Promise.resolve().then(() => {
      void loadResults()
    })
  }, [loadResults])

  const filteredResults = results.filter((result) => {
    const query = searchQuery.trim().toLowerCase()
    return (
      result.examTitle.toLowerCase().includes(query) ||
      result.status.toLowerCase().replace(/_/g, ' ').includes(query)
    )
  })

  return (
    <section className="exora-results" aria-labelledby="student-results-heading">
      <header className="exora-results__header">
        <div>
          <p className="exora-results__eyebrow">YOUR ACADEMIC RECORD</p>
          <h2 id="student-results-heading">My Exam Results</h2>
          <p className="exora-results__subtitle">
            Review your submitted exams, scores, and result announcements.
          </p>
        </div>

        <button
          className="exora-results__refresh"
          type="button"
          onClick={() => void loadResults()}
          disabled={isLoading}
        >
          <span aria-hidden="true">↻</span>
          {isLoading ? 'Refreshing...' : 'Refresh results'}
        </button>
      </header>

      <div className="exora-results__summary">
        <div className="exora-results__summary-item">
          <span className="exora-results__summary-icon">▤</span>
          <div>
            <strong>{isLoading ? '—' : results.length}</strong>
            <span>Submitted exams</span>
          </div>
        </div>

        <div className="exora-results__summary-item">
          <span className="exora-results__summary-icon">✓</span>
          <div>
            <strong>
              {isLoading
                ? '—'
                : results.filter((result) => result.resultsFinalized).length}
            </strong>
            <span>Results declared</span>
          </div>
        </div>

        <div className="exora-results__summary-item">
          <span className="exora-results__summary-icon">◷</span>
          <div>
            <strong>
              {isLoading
                ? '—'
                : results.filter((result) => !result.resultsFinalized).length}
            </strong>
            <span>Awaiting results</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="exora-results__message exora-results__message--error" role="alert">
          <strong>Unable to load results</strong>
          <p>{error}</p>
          <button type="button" onClick={() => void loadResults()}>
            Try again
          </button>
        </div>
      )}

      {isLoading && (
        <div className="exora-results__empty" role="status">
          <span className="exora-results__empty-icon">◷</span>
          <strong>Loading your results</strong>
          <p>Please wait while we retrieve your exam records.</p>
        </div>
      )}

      {!isLoading && !error && results.length === 0 && (
        <div className="exora-results__empty">
          <span className="exora-results__empty-icon">▤</span>
          <strong>No exam results yet</strong>
          <p>
            Once you submit an exam, its attempt and result information will
            appear here.
          </p>
        </div>
      )}

      {!isLoading && !error && results.length > 0 && (
        <>
        <div className="exora-results__search">
        <span aria-hidden="true">⌕</span>
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search by exam name or attempt status..."
          aria-label="Search exam results"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
          >
            Clear
          </button>
        )}
      </div>

      <div className="exora-results__list">
          <div className="exora-results__list-heading">
            <div>
              <h3>Your exam history</h3>
              <p>Each card contains the details of one exam attempt.</p>
            </div>
            <span>{filteredResults.length} record{filteredResults.length === 1 ? '' : 's'}</span>
          </div>

          {filteredResults.length === 0 ? (
            <div className="exora-results__no-match">
              <strong>No matching exams found</strong>
              <p>Try another exam name or attempt status.</p>
            </div>
          ) : filteredResults.map((result, index) => {
            const hasScore =
              result.marksObtained !== null &&
              result.totalMarks !== null &&
              result.totalMarks > 0

            const hasMcqScore = result.mcqTotalMarks > 0

            const percentage = hasScore
              ? Math.min(
                  100,
                  Math.max(
                    0,
                    (result.marksObtained! / result.totalMarks!) * 100,
                  ),
                )
              : null

            return (
              <article
                className="exora-result-card"
                key={result.attemptId}
              >
                <div className="exora-result-card__top">
                  <div className="exora-result-card__identity">
                    <span className="exora-result-card__number">
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <div>
                      <p className="exora-result-card__label">EXAM RECORD</p>
                      <h4>{result.examTitle}</h4>
                    </div>
                  </div>

                  <span
                    className={`exora-result-card__status ${
                      result.resultsFinalized
                        ? 'exora-result-card__status--declared'
                        : 'exora-result-card__status--pending'
                    }`}
                  >
                    <span aria-hidden="true">
                      {result.resultsFinalized ? '✓' : '◷'}
                    </span>
                    {result.resultsFinalized
                      ? 'Result declared'
                      : 'Pending'}
                  </span>
                </div>

                <div className="exora-result-card__body">
                  <div className="exora-result-card__score">
                    <span className="exora-result-card__detail-label">
                      {result.resultsFinalized ? 'YOUR SCORE' : 'YOUR RESULT'}
                    </span>

                    {result.resultsFinalized && hasScore ? (
                      <>
                        <div className="exora-result-card__marks">
                          <strong>{result.marksObtained}</strong>
                          <span>/ {result.totalMarks} marks</span>
                        </div>

                        <span className="exora-result-card__percentage">
                          {percentage!.toFixed(1)}% achieved
                        </span>
                      </>
                    ) : !result.resultsFinalized && hasMcqScore ? (
                      <>
                        <div className="exora-result-card__marks">
                          <strong>{result.mcqMarksObtained}</strong>
                          <span>/ {result.mcqTotalMarks} MCQ marks</span>
                        </div>

                        <span className="exora-result-card__percentage">
                          Provisional MCQ score
                        </span>
                      </>
                    ) : (
                      <div className="exora-result-card__awaiting">
                        {result.resultsFinalized
                          ? 'Score unavailable'
                          : result.gradingPending
                            ? 'Grading in progress'
                            : 'Awaiting declaration'}
                      </div>
                    )}
                  </div>

                  <div className="exora-result-card__information">
                    <div className="exora-result-card__info-item">
                      <span className="exora-result-card__info-icon">◷</span>
                      <div>
                        <span className="exora-result-card__detail-label">
                          SUBMITTED
                        </span>
                        <strong>{formatDate(result.submittedAt)}</strong>
                      </div>
                    </div>

                    <div className="exora-result-card__info-item">
                      <span className="exora-result-card__info-icon">✓</span>
                      <div>
                        <span className="exora-result-card__detail-label">
                          RESULT DECLARED
                        </span>
                        <strong>
                          {result.resultsFinalized
                            ? formatDate(result.resultsFinalizedAt)
                            : 'Not declared yet'}
                        </strong>
                      </div>
                    </div>

                    <div className="exora-result-card__info-item">
                      <span className="exora-result-card__info-icon">▤</span>
                      <div>
                        <span className="exora-result-card__detail-label">
                          ATTEMPT STATUS
                        </span>
                        <strong>{formatStatus(result.status)}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {result.resultsFinalized && hasScore && (
                  <div className="exora-result-card__progress">
                    <div className="exora-result-card__progress-heading">
                      <span>Score overview</span>
                      <strong>{percentage!.toFixed(1)}%</strong>
                    </div>

                    <div
                      className="exora-result-card__progress-track"
                      role="progressbar"
                      aria-label={`Score for ${result.examTitle}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Number(percentage!.toFixed(1))}
                    >
                      <span style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                )}

                {!result.resultsFinalized && (
                  <div className="exora-result-card__notice" role="status">
                    <span aria-hidden="true">ⓘ</span>
                    <p>
                      {result.gradingPending
                        ? 'Your answers are awaiting teacher grading. Your final score will appear here once evaluation is complete.'
                        : 'Your exam has been submitted. Your score will become visible after the teacher officially declares the result.'}
                    </p>
                  </div>
                )}
              </article>
            )
          })}
        </div>
        </>
      )}
    </section>
  )
}

export default StudentResultsPanel
