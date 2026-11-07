import { useState } from 'react'

function App() {
  const [answer, setAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const choices = ['Paris', 'Rome', 'Berlin', 'Madrid']

  return (
    <main style={{ maxWidth: 680, margin: '40px auto', fontFamily: 'Arial, sans-serif' }}>
      <h1>Secure Online Examination</h1>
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