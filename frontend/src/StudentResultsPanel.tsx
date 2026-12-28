import { useCallback, useEffect, useState } from 'react'
import { extractErrorMessage, getApiBaseUrl } from './lib/authApi'

interface StudentResult {
  attemptId: string
  examTitle: string
  status: string
  submittedAt: string | null
  marksObtained: number | null
  totalMarks: number | null
  gradingPending: boolean
  resultsFinalized: boolean
  resultsFinalizedAt: string | null
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : '—'
}

function StudentResultsPanel() {
  const apiBaseUrl = getApiBaseUrl()
  const [results, setResults] = useState<StudentResult[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
    void loadResults()
  }, [loadResults])

  return (
    <section className="panel" aria-labelledby="student-results-heading">
      <div className="panel-header">
        <h2 id="student-results-heading">My Exam Results</h2>
        <button
          className="secondary-button"
          type="button"
          onClick={() => void loadResults()}
          disabled={isLoading}
        >
          {isLoading ? 'Refreshing...' : 'Refresh Results'}
        </button>
      </div>

      <p className="panel-subtitle">
        Your score appears only after your teacher officially declares the result.
      </p>

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

      {isLoading && <p role="status">Loading your results...</p>}

      {!isLoading && !error && results.length === 0 && (
        <p className="empty-state">
          You don’t have any submitted exam results yet.
        </p>
      )}

      {!isLoading && !error && results.length > 0 && (
        <ul className="exam-list">
          {results.map((result) => (
            <li className="exam-card" key={result.attemptId}>
              <h3>{result.examTitle}</h3>
              <p>Status: {result.status}</p>

              {!result.resultsFinalized ? (
  <p role="status">
    {result.gradingPending
      ? 'Awaiting teacher grading'
      : 'Awaiting result declaration'}
  </p>
) : (
  <>
    <p>
      Score: {result.marksObtained ?? 0} /{' '}
      {result.totalMarks ?? 0}
    </p>
    <p>
      Results declared: {formatDate(result.resultsFinalizedAt)}
    </p>
  </>
)}

              <p>Submitted: {formatDate(result.submittedAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default StudentResultsPanel