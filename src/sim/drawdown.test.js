import { describe, it, expect } from 'vitest'
import { simulatePnl, maxDrawdown, guessWins } from '@/sim/drawdown'
import { sharpe } from '@/sim/random'

describe('simulatePnl', () => {
  it('makes 756 days, deterministic per seed, with Sharpe near the target', () => {
    const p = simulatePnl({ sharpe: 2, seed: 11 })
    expect(p).toHaveLength(756)
    expect(simulatePnl({ sharpe: 2, seed: 11 })).toEqual(p)
    expect(Math.abs(sharpe(p) - 2)).toBeLessThan(1.5)
    expect(sharpe(simulatePnl({ sharpe: 3, seed: 11 }))).toBeGreaterThan(sharpe(simulatePnl({ sharpe: 0, seed: 11 })))
  })
})

describe('maxDrawdown', () => {
  it('finds peak, trough and recovery', () => {
    expect(maxDrawdown([0.1, -0.05, -0.05, 0.2])).toMatchObject({ peak: 0, trough: 2, recovery: 3, open: false })
    expect(maxDrawdown([0.1, -0.05, -0.05, 0.2]).depth).toBeCloseTo(0.1)
  })
  it('marks an unrecovered drawdown as open, recovery at the last index', () => {
    expect(maxDrawdown([0.1, -0.05, -0.05, 0.02])).toMatchObject({ peak: 0, trough: 2, recovery: 3, open: true })
  })
  it('reports zero depth for an always-rising curve', () => {
    expect(maxDrawdown([0.1, 0.1, 0.1]).depth).toBe(0)
  })
})

describe('guessWins', () => {
  it('accepts guesses within 25% of the depth, at least 1 point', () => {
    expect(guessWins(8, 8.9)).toBe(true)
    expect(guessWins(2, 8)).toBe(false)
    expect(guessWins(1.5, 2.4)).toBe(true)
  })
})
