
import { useEffect, useState } from 'react'

function App() {
  const [answer, setAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [apiStatus, setApiStatus] = useState('Checking...')
  const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
  const apiBaseUrl = (configuredApiBaseUrl || (import.meta.env.DEV ? 'http://127.0.0.1:8080' : '')).replace(/\/+$/, '')

  const choices = ['Paris', 'Rome', 'Berlin', 'Madrid']

  useEffect(() => {
    if (!apiBaseUrl) {
      setApiStatus('Not configured')
      return
    }

    fetch(`${apiBaseUrl}/api/health`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('API unavailable')
        }
        return response.json()
      })
      .then((data) => setApiStatus(data.status))
      .catch(() => setApiStatus('Disconnected'))
  }, [apiBaseUrl])

  return (
    <main style={{ maxWidth: 680, margin: '40px auto', fontFamily: 'Arial, sans-serif' }}>
      <h1>Secure Online Examination</h1>

      <p>
        Backend connection:{' '}
        <strong style={{ color: apiStatus === 'UP' ? 'green' : 'red' }}>
          {apiStatus}
        </strong>
      </p>

      <hr />

      <p>Sample exam · Question 1 of 1</p>
      <h2>What is the capital of France?</h2>

      {choices.map((choice) => (
        <label key={choice} style={{ display: 'block', margin: '12px 0' }}>
          <input
            type="radio"
            name="answer"
            value={choice}
            checked={answer === choice}
            onChange={() => {
              setAnswer(choice)
              setSubmitted(false)
            }}
          />
          {' '}{choice}
        </label>
      ))}

      <button
        type="button"
        disabled={!answer}
        onClick={() => setSubmitted(true)}
      >
        Submit answer
      </button>

      {submitted && (
        <p role="status">
          {answer === 'Paris' ? 'Correct!' : 'Incorrect. The correct answer is Paris.'}
        </p>
      )}
    </main>
  )
}

export default App
