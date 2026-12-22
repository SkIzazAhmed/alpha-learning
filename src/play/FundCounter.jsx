import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/progress/StoreProvider.jsx'
import { fund } from '@/progress/store.js'
import { formatMoney } from './format.js'
import { playBlip } from './sound.js'

const ANIMATION_MS = 900
const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

// The player's fund, linking to the shop. An increase while it is on screen drops bills
// into it and, with sound on, plays a blip.
export default function FundCounter() {
  const { state } = useStore()
  const amount = fund(state)
  const previous = useRef(amount)
  const [burst, setBurst] = useState(0)

  useEffect(() => {
    const rose = amount > previous.current
    previous.current = amount
    if (!rose) return
    if (!reducedMotion()) setBurst((n) => n + 1)
    if (state.sound) playBlip()
  }, [amount, state.sound])

  useEffect(() => {
    if (!burst) return undefined
    const timer = setTimeout(() => setBurst(0), ANIMATION_MS)
    return () => clearTimeout(timer)
  }, [burst])

  return (
    <Link
      to="/shop"
      className="fund-counter relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border-2 border-border bg-background px-3 text-base font-bold"
    >
      <span aria-live="polite" aria-atomic="true">
        <span className="sr-only">Fund </span>
        {formatMoney(amount)}
      </span>
      <span className="sr-only">, open the shop</span>
      {burst > 0 && (
        <span key={burst} className="fund-bills" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      )}
    </Link>
  )
}
