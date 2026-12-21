import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useTurnoverCurves, useCasinoAverages } from '@/sim/useTurnoverCurves'
import { buildCurves } from '@/sim/turnover'
import { casinoAverages } from '@/sim/overfit'

const realWorker = globalThis.Worker
afterEach(() => {
  globalThis.Worker = realWorker
  vi.restoreAllMocks()
})

describe('useTurnoverCurves', () => {
  it('ignores a stale reply that arrives after a newer one', () => {
    const workers = []
    globalThis.Worker = class {
      constructor() {
        this.posted = []
        this.onmessage = null
        workers.push(this)
      }
      postMessage(m) { this.posted.push(m) }
      addEventListener(type, fn) { if (type === 'message') this.onmessage = fn }
      removeEventListener() {}
      terminate() {}
    }
    const { result, rerender } = renderHook(({ id }) => useTurnoverCurves(id), {
      initialProps: { id: 'fast' },
    })
    rerender({ id: 'slow' })
    const w = workers[0]
    expect(w.posted.map((m) => m.speedId)).toEqual(['fast', 'slow'])
    expect(w.posted[0].kind).toBe('curves')
    const [first, second] = w.posted
    expect(result.current.pending).toBe(true)
    act(() => w.onmessage({ data: { requestId: second.requestId, kind: 'curves', curves: 'SECOND' } }))
    act(() => w.onmessage({ data: { requestId: first.requestId, kind: 'curves', curves: 'FIRST' } }))
    expect(result.current.curves).toBe('SECOND')
    expect(result.current.pending).toBe(false)
  })

  it('never returns the previous key\'s value once the key changes', () => {
    const workers = []
    globalThis.Worker = class {
      constructor() { this.posted = []; workers.push(this) }
      postMessage(m) { this.posted.push(m) }
      addEventListener(type, fn) { if (type === 'message') this.onmessage = fn }
      removeEventListener() {}
      terminate() {}
    }
    const seen = []
    const { result, rerender } = renderHook(({ id }) => {
      const r = useTurnoverCurves(id)
      seen.push({ id, ...r })
      return r
    }, { initialProps: { id: 'slow' } })
    const w = workers[0]
    act(() => w.onmessage({ data: { requestId: w.posted[0].requestId, kind: 'curves', curves: 'SLOW' } }))
    expect(result.current).toEqual({ curves: 'SLOW', pending: false })
    seen.length = 0
    rerender({ id: 'medium' })
    expect(seen.length).toBeGreaterThan(0)
    for (const r of seen) expect(r).toEqual({ id: 'medium', curves: null, pending: true })
    act(() => w.onmessage({ data: { requestId: w.posted[1].requestId, kind: 'curves', curves: 'MEDIUM' } }))
    expect(result.current).toEqual({ curves: 'MEDIUM', pending: false })
  })

  it('computes directly when Worker is unavailable', async () => {
    globalThis.Worker = undefined
    const { result } = renderHook(() => useTurnoverCurves('medium'))
    expect(result.current.curves).toBeNull()
    await waitFor(() => expect(result.current.curves).not.toBeNull(), { timeout: 15000 })
    expect(result.current.curves).toHaveLength(20)
    expect(result.current.curves[3].pnl[10]).toBe(buildCurves('medium')[3].pnl[10])
    expect(result.current.pending).toBe(false)
  }, 20000)

  it('falls back to direct computation when the Worker constructor throws', async () => {
    globalThis.Worker = class { constructor() { throw new Error('blocked') } }
    const { result } = renderHook(() => useCasinoAverages(3))
    await waitFor(() => expect(result.current.averages).not.toBeNull())
    expect(result.current.averages).toEqual(casinoAverages(3))
    expect(result.current.pending).toBe(false)
  })

  it.each(['error', 'messageerror'])('falls back to direct computation on a worker %s event', async (type) => {
    const listeners = {}
    globalThis.Worker = class {
      postMessage() {}
      addEventListener(t, fn) { listeners[t] = fn }
      removeEventListener(t) { delete listeners[t] }
      terminate() {}
    }
    const { result } = renderHook(() => useCasinoAverages(4))
    expect(result.current.averages).toBeNull()
    act(() => listeners[type]({}))
    await waitFor(() => expect(result.current.averages).not.toBeNull())
    expect(result.current.averages).toEqual(casinoAverages(4))
    expect(result.current.pending).toBe(false)
  })
})

describe('useCasinoAverages with null', () => {
  it('makes no request and reports nothing pending', () => {
    const { result } = renderHook(() => useCasinoAverages(null))
    expect(result.current).toEqual({ averages: null, pending: false })
  })
})

describe('useCasinoAverages', () => {
  it('asks the worker for casino averages and keeps only the latest reply', () => {
    const workers = []
    globalThis.Worker = class {
      constructor() { this.posted = []; workers.push(this) }
      postMessage(m) { this.posted.push(m) }
      addEventListener(type, fn) { if (type === 'message') this.onmessage = fn }
      removeEventListener() {}
      terminate() {}
    }
    const { result, rerender } = renderHook(({ n }) => useCasinoAverages(n), { initialProps: { n: 10 } })
    rerender({ n: 50 })
    const w = workers[0]
    expect(w.posted.map((m) => [m.kind, m.n])).toEqual([['casino', 10], ['casino', 50]])
    const [first, second] = w.posted
    act(() => w.onmessage({ data: { requestId: second.requestId, kind: 'casino', averages: 'SECOND' } }))
    act(() => w.onmessage({ data: { requestId: first.requestId, kind: 'casino', averages: 'FIRST' } }))
    expect(result.current.averages).toBe('SECOND')
    expect(result.current.pending).toBe(false)
  })

  it('computes directly when Worker is unavailable', async () => {
    globalThis.Worker = undefined
    const { result } = renderHook(() => useCasinoAverages(5))
    expect(result.current.averages).toBeNull()
    await waitFor(() => expect(result.current.averages).not.toBeNull())
    expect(result.current.averages).toEqual(casinoAverages(5))
  })
})
