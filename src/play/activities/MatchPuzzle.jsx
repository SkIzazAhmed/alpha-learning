import { useState } from 'react'
import { CHOICE, IDLE, PICKED, RIGHT, shuffledIndexes } from './shared.js'

// Shuffled terms and meanings, never lined up so that every row is already a pair.
function columns(length, seed) {
  const terms = shuffledIndexes(length, `${seed}:terms`)
  let meanings = shuffledIndexes(length, `${seed}:meanings`)
  if (meanings.every((pair, row) => pair === terms[row])) meanings = [...meanings.slice(1), meanings[0]]
  return { terms, meanings }
}

// Pair by tapping a term, then its meaning.
export default function MatchPuzzle({ activity, seed, onSolved }) {
  const { pairs } = activity
  const [term, setTerm] = useState(null)
  const [done, setDone] = useState([])
  const [message, setMessage] = useState('')
  const solved = done.length === pairs.length
  const { terms, meanings } = columns(pairs.length, seed)

  function tapTerm(i) {
    if (done.includes(i)) return
    setTerm(i)
    setMessage('')
  }

  function tapMeaning(i) {
    if (done.includes(i)) return
    if (term === null) {
      setMessage('Tap a term first.')
      return
    }
    setTerm(null)
    if (i !== term) {
      setMessage('Those two don’t go together.')
      return
    }
    const next = [...done, i]
    setDone(next)
    setMessage(next.length === pairs.length ? '' : 'Paired.')
    if (next.length === pairs.length) onSolved()
  }

  // A matched term and meaning carry the same number.
  const tile = (i, text, pressed, onClick) => {
    const number = done.indexOf(i) + 1
    return (
      <button
        key={i}
        type="button"
        aria-pressed={pressed}
        aria-disabled={number > 0}
        onClick={() => onClick(i)}
        className={`${CHOICE} ${number ? RIGHT : pressed ? PICKED : IDLE}`}
      >
        {number > 0 && <span aria-hidden="true">✓{number}</span>}
        <span className="min-w-0">{text}</span>
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <div role="group" aria-label="Terms" className="flex min-w-0 flex-col gap-2">
          {terms.map((i) => tile(i, pairs[i][0], term === i, tapTerm))}
        </div>
        <div role="group" aria-label="Meanings" className="flex min-w-0 flex-col gap-2">
          {meanings.map((i) => tile(i, pairs[i][1], false, tapMeaning))}
        </div>
      </div>
      <p role="status" className="text-base">
        {message}
        {solved && (
          <>
            <strong>All matched.</strong> {activity.explain}
          </>
        )}
      </p>
    </div>
  )
}
