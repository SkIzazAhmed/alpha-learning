import { useEffect, useRef, useState } from 'react'
import { buildCurves } from '@/sim/turnover'
import { casinoAverages } from '@/sim/overfit'

let worker = null
let workerClass = null
let nextRequestId = 0

// Returns the shared worker, or null when workers are unavailable or cannot start.
function getWorker() {
  if (typeof Worker === 'undefined') return null
  if (!worker || workerClass !== Worker) {
    try {
      worker = new Worker(new URL('./turnover.worker.js', import.meta.url), { type: 'module' })
      workerClass = Worker
    } catch {
      worker = null
      return null
    }
  }
  return worker
}

// Runs `request` (a message without requestId) whenever `key` changes and
// keeps only the latest request's result. `fallback` computes it on the main
// thread when there is no worker, it cannot start, or it fails.
// The result is stored with the key it answers, so a render after a key change
// never sees the previous key's value: it gets {value: null, pending: true}.
function useLatestWorkerResult(key, request, fallback, pick) {
  const [state, setState] = useState({ key: undefined, value: null })
  const latest = useRef(0)

  useEffect(() => {
    if (key === null) {
      latest.current = ++nextRequestId
      return undefined
    }
    const requestId = ++nextRequestId
    latest.current = requestId
    let live = true
    const done = (value) => setState({ key, value })
    const runFallback = () => {
      Promise.resolve().then(() => {
        if (live && latest.current === requestId) done(fallback())
      })
    }
    const w = getWorker()
    if (!w) {
      runFallback()
      return () => { live = false }
    }
    const onMessage = (event) => {
      const data = event.data
      if (data.requestId !== latest.current || data.kind !== request.kind) return
      done(pick(data))
    }
    const onFailure = () => {
      if (worker === w) worker = null
      if (latest.current === requestId) runFallback()
    }
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onFailure)
    w.addEventListener('messageerror', onFailure)
    w.postMessage({ requestId, ...request })
    return () => {
      live = false
      w.removeEventListener('message', onMessage)
      w.removeEventListener('error', onFailure)
      w.removeEventListener('messageerror', onFailure)
    }
  }, [key])

  if (key === null) return { value: null, pending: false }
  if (state.key !== key) return { value: null, pending: true }
  return { value: state.value, pending: false }
}

export function useTurnoverCurves(speedId) {
  const { value, pending } = useLatestWorkerResult(
    `curves:${speedId}`,
    { kind: 'curves', speedId },
    () => buildCurves(speedId),
    (data) => data.curves,
  )
  return { curves: value, pending }
}

export function useCasinoAverages(n) {
  // n === null: no request (nothing has been run yet).
  const { value, pending } = useLatestWorkerResult(
    n === null ? null : `casino:${n}`,
    { kind: 'casino', n },
    () => casinoAverages(n),
    (data) => data.averages,
  )
  return { averages: value, pending }
}
