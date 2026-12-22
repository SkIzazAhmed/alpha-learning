import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { CHOICE, IDLE, WRONG, shuffledIndexes } from './shared.js'

// Never shows the steps already in the right order.
function startOrder(length, seed) {
  const order = shuffledIndexes(length, seed)
  return order.every((step, i) => step === i) ? [...order.slice(1), order[0]] : order
}

// Tap the steps in order; a step tapped too early is refused.
export default function OrderPuzzle({ activity, seed, onSolved }) {
  const { steps } = activity
  const [placed, setPlaced] = useState(0)
  const [miss, setMiss] = useState(null)
  const solved = placed === steps.length
  const choices = useRef(null)

  // The tapped button disappears, so move keyboard focus to the next one left.
  useEffect(() => {
    if (placed > 0 && document.activeElement === document.body) choices.current?.querySelector('button')?.focus()
  }, [placed])

  function tap(i) {
    if (i !== placed) {
      setMiss(i)
      return
    }
    setMiss(null)
    setPlaced(placed + 1)
    if (placed + 1 === steps.length) onSolved()
  }

  function startOver() {
    setPlaced(0)
    setMiss(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-md border-2 border-dashed border-border bg-background p-3">
        {placed === 0 ? (
          <p className="text-base text-muted-foreground">Your steps land here.</p>
        ) : (
          <ol aria-label="Your order" className="flex list-decimal flex-col gap-2 pl-6">
            {steps.slice(0, placed).map((step) => (
              <li key={step} className="text-base font-semibold">{step}</li>
            ))}
          </ol>
        )}
      </div>
      <div ref={choices} className="flex flex-col gap-2">
        {startOrder(steps.length, seed)
          .filter((i) => i >= placed)
          .map((i) => (
            <button key={i} type="button" onClick={() => tap(i)} className={`${CHOICE} ${miss === i ? WRONG : IDLE}`}>
              {steps[i]}
            </button>
          ))}
      </div>
      <p role="status" className="text-base">
        {miss !== null && 'Something has to happen before that one.'}
        {solved && (
          <>
            <strong>Solved.</strong> {activity.explain}
          </>
        )}
      </p>
      {!solved && (
        <Button variant="outline" onClick={startOver}>
          Start over
        </Button>
      )}
    </div>
  )
}
