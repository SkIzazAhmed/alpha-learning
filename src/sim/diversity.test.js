import { describe, it, expect } from 'vitest'
import { combinedSharpe, POOL, correlation, portfolioSharpe, BEST_FOUR, BEST_FOUR_INDICES } from '@/sim/diversity'

describe('combinedSharpe', () => {
  it('follows s * sqrt(n / (1 + (n - 1) * rho))', () => {
    expect(combinedSharpe(10, 0.7, 1.5)).toBeCloseTo(1.755, 2)
    expect(combinedSharpe(10, 0, 1.5)).toBeCloseTo(4.743, 2)
  })
})

describe('POOL and correlation', () => {
  it('has eight alphas (lab-v1, with IV skew 90-day and Put-call volume trimmed)', () => {
    expect(POOL).toHaveLength(8)
    expect(POOL[0]).toMatchObject({ name: 'IV skew 180-day', sharpe: 2.4 })
    expect(POOL.map((p) => p.sharpe)).toEqual([2.4, 2.0, 1.8, 1.4, 1.3, 1.6, 1.2, 1.5])
  })
  it('uses the lab-v1 table, symmetric, 1 on the diagonal', () => {
    expect(correlation(0, 1)).toBe(0.85)
    expect(correlation(2, 0)).toBe(0.75)
    expect(correlation(1, 2)).toBe(0.75)
    expect(correlation(3, 4)).toBe(0.25)
    expect(correlation(7, 5)).toBe(0.35)
    expect(correlation(3, 6)).toBe(0.2)
    expect(correlation(0, 5)).toBe(0.15)
    expect(correlation(5, 1)).toBe(0.15)
    expect(correlation(4, 6)).toBe(0.1)
    expect(correlation(2, 2)).toBe(1)
  })
})

describe('portfolioSharpe', () => {
  it('adds Sharpes and divides by the root of the correlation sum', () => {
    expect(portfolioSharpe([4, 6])).toBeCloseTo((1.3 + 1.2) / Math.sqrt(2 + 0.2), 10)
  })
  it('the top four by Sharpe is not the best four', () => {
    expect(portfolioSharpe([0, 1, 2, 5]) / BEST_FOUR).toBeLessThan(0.97)
    expect(BEST_FOUR).toBeGreaterThan(portfolioSharpe([0, 1, 2, 5]))
  })
  it('the best four is truly diverse: no pair at or above 0.7', () => {
    expect([...BEST_FOUR_INDICES]).toEqual([0, 3, 5, 7])
    let max = 0
    BEST_FOUR_INDICES.forEach((i) => BEST_FOUR_INDICES.forEach((j) => { if (i !== j) max = Math.max(max, correlation(i, j)) }))
    expect(max).toBeLessThan(0.7)
    expect(BEST_FOUR).toBeCloseTo(2.865, 2)
  })
})
