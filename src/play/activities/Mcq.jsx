import { useState } from 'react'
import { CHOICE, IDLE, RIGHT, WRONG, shuffledIndexes } from './shared.js'

// Options shown shuffled by seed. A wrong pick explains and can be retried.
export default function Mcq({ activity, seed, onSolved }) {
  const [picked, setPicked] = useState(null)
  const solved = picked === activity.answer

  function pick(i) {
    if (solved) return
    setPicked(i)
    if (i === activity.answer) onSolved()
  }

  return (
    <div className="flex flex-col gap-2">
      {shuffledIndexes(activity.options.length, seed).map((i) => (
        <button
          key={i}
          type="button"
          aria-pressed={picked === i}
          aria-disabled={solved}
          onClick={() => pick(i)}
          className={`${CHOICE} ${picked !== i ? IDLE : solved ? RIGHT : WRONG}`}
        >
          {picked === i && <span aria-hidden="true">{solved ? '✓' : '✕'}</span>}
          {activity.options[i]}
        </button>
      ))}
      <p role="status" className="text-base">
        {picked !== null && (
          <>
            <strong>{solved ? 'Right.' : 'Not quite.'}</strong> {activity.explain}
            {!solved && ' Try again.'}
          </>
        )}
      </p>
    </div>
  )
}
