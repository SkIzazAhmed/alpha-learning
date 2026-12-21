import { describe, it, expect } from 'vitest'
import { casino, casinoAverages } from '@/sim/overfit'
import { sharpe } from '@/sim/random'

describe('casino', () => {
  it('returns 756 days and the Sharpe of each period', () => {
    const c = casino(5, 42)
    expect(c.pnl).toHaveLength(756)
    expect(c.inSample).toBeCloseTo(sharpe(c.pnl.slice(0, 504)), 10)
    expect(c.outSample).toBeCloseTo(sharpe(c.pnl.slice(504)), 10)
  })
  it('is deterministic for a seed and picks the best in-sample of n', () => {
    expect(casino(10, 7)).toEqual(casino(10, 7))
    expect(casino(20, 7).inSample).toBeGreaterThanOrEqual(casino(1, 7).inSample)
  })
})

describe('casinoAverages', () => {
  it('shows a good in-sample winner that fades out of sample', () => {
    const a = casinoAverages(100)
    expect(a.inSample).toBeGreaterThan(1.5)
    expect(Math.abs(a.outSample)).toBeLessThan(0.5)
  })
  it('uses seeds k * 7919 + n over the repeats', () => {
    const a = casinoAverages(3, 2)
    const x = casino(3, 0 * 7919 + 3), y = casino(3, 1 * 7919 + 3)
    expect(a.inSample).toBeCloseTo((x.inSample + y.inSample) / 2, 10)
    expect(a.outSample).toBeCloseTo((x.outSample + y.outSample) / 2, 10)
  })
})
