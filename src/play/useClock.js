import { useEffect, useRef, useState } from 'react'

const systemNow = () => Date.now()

// Whole seconds since startedAt (ms), by the wall clock, so time in the background or
// before a reload counts. While mounted it re-renders on each whole-second boundary after
// startedAt (so the 30 s and 60 s hint steps show the moment they apply) and when the page
// is shown again; 0 with no start time.
export function useClock(startedAt, now = systemNow) {
  const nowRef = useRef(now)
  nowRef.current = now
  const [, setTick] = useState(0)

  useEffect(() => {
    if (startedAt == null) return undefined
    let timer
    const schedule = () => {
      const elapsed = Math.max(0, nowRef.current() - startedAt)
      timer = setTimeout(() => {
        setTick((n) => n + 1)
        schedule()
      }, 1000 - (elapsed % 1000))
    }
    const onVisible = () => {
      if (document.visibilityState === 'hidden') return
      clearTimeout(timer)
      setTick((n) => n + 1)
      schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [startedAt])

  if (startedAt == null) return 0
  return Math.max(0, Math.floor((nowRef.current() - startedAt) / 1000))
}

// 75 → "1:15"
export const formatClock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
