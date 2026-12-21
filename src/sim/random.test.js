import { describe, it, expect } from 'vitest'
import { rng, gauss, sharpe, cumulative } from './random.js'

describe('rng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = rng(7)
    const b = rng(7)
    expect(a()).toBe(b())
    expect(a()).toBe(b())
  })

  it('returns values in [0, 1)', () => {
    const r = rng(42)
    for (let i = 0; i < 1000; i++) {
      const x = r()
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    }
  })

  it('matches the first mulberry32 values for seed 1', () => {
    const r = rng(1)
    expect(r()).toBeCloseTo(0.6270739405, 9)
    expect(r()).toBeCloseTo(0.002735721180215478, 9)
  })
})

describe('gauss', () => {
  it('is deterministic for a seeded source', () => {
    expect(gauss(rng(3))).toBe(gauss(rng(3)))
  })

  it('has mean near 0 and SD near 1 over many draws', () => {
    const r = rng(99)
    const n = 20000
    const xs = Array.from({ length: n }, () => gauss(r))
    const mean = xs.reduce((a, b) => a + b, 0) / n
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n)
    expect(Math.abs(mean)).toBeLessThan(0.03)
    expect(Math.abs(sd - 1)).toBeLessThan(0.03)
  })
})

describe('sharpe', () => {
  it('is 0 when the standard deviation is 0', () => {
    expect(sharpe([1, 1, 1])).toBe(0)
  })

  it('is mean over population SD times sqrt(252)', () => {
    // mean 2, population SD 1
    expect(sharpe([1, 2, 3])).toBeCloseTo((2 / Math.sqrt(2 / 3)) * Math.sqrt(252), 9)
  })
})

describe('cumulative', () => {
  it('running sum of values', () => {
    expect(cumulative([1, 2, 3, -1])).toEqual([1, 3, 6, 5])
  })

  it('empty input gives empty output', () => {
    expect(cumulative([])).toEqual([])
  })
})
