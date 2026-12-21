import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { stationProgress } from '@/progress/progress.js'

function Question({ station, index }) {
  const { state, answer } = useProgress()
  const item = station.quiz[index]
  const progress = stationProgress(state, station)
  const saved = progress.firstPick[index] ?? undefined
  const solved = progress.solved[index]
  const [retry, setRetry] = useState(null)
  // A question solved on a retry shows the right option once reloaded.
  const shown = retry ?? (solved ? item.answer : saved)
  const statusRef = useRef(null)
  const picked = useRef(false)

  useEffect(() => {
    if (solved && picked.current) statusRef.current?.focus()
  }, [solved])

  function pick(i) {
    if (solved) return
    picked.current = true
    if (saved !== undefined) setRetry(i)
    answer(station.id, index, i)
  }

  return (
    <fieldset className="station-question" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend>{item.q}</legend>
      <div>
        {item.options.map((opt, i) => (
          <button
            key={i}
            type="button"
            disabled={solved}
            aria-pressed={shown === i}
            onClick={() => pick(i)}
            style={{ display: 'block', width: '100%', minHeight: 44, textAlign: 'left', fontSize: 16 }}
          >
            {opt}
          </button>
        ))}
      </div>
      <p ref={statusRef} role="status" aria-live="polite" tabIndex={-1}>
        {shown !== undefined && (
          <>
            <strong>{solved ? 'Right.' : 'Not quite.'}</strong> {item.why}
          </>
        )}
      </p>
    </fieldset>
  )
}

export default function Quiz({ station }) {
  return (
    <section aria-labelledby="quiz-heading" className="station-quiz">
      <h2 id="quiz-heading">Check yourself</h2>
      {station.quiz.map((_, i) => (
        <Question key={station.id + i} station={station} index={i} />
      ))}
    </section>
  )
}
