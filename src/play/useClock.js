import { useEffect, useRef, useState } from 'react'

const systemNow = () => Date.now()

// Whole seconds since startedAt (ms), by the wall clock, so time in the background or
// before a reload counts. Re-renders each second while mounted; 0 with no start time.
export function useClock(startedAt, now = systemNow) {
  const nowRef = useRef(now)
  nowRef.current = now
  const [, setTick] = useState(0)

  useEffect(() => {
    if (startedAt == null) return undefined
    const timer = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [startedAt])

  if (startedAt == null) return 0
  return Math.max(0, Math.floor((nowRef.current() - startedAt) / 1000))
}

// 75 → "1:15"
export const formatClock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
