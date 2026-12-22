import { describe, it, expect } from 'vitest'
import { START_FUND, PAY, HINT_FACTOR, PRICES, MAX_FREEZES, RUNNING_COST, payout } from './money.js'

describe('constants', () => {
  it('holds the agreed values', () => {
    expect(START_FUND).toBe(10000)
    expect(PAY).toEqual({ lesson: 1000, puzzle: 1500, test: 6000, boss: 75000, callRight: 4000, callWrong: -2500, retake: -1000 })
    expect(HINT_FACTOR).toEqual([1, 0.75, 0.5])
    expect(PRICES).toEqual({ freeze: 20000, hint: 15000, look: 100000 })
    expect(MAX_FREEZES).toBe(2)
    expect(RUNNING_COST).toBe(0.02)
  })
})

describe('payout', () => {
  it('multiplies base pay by the world number', () => {
    expect(payout('lesson', 1)).toBe(1000)
    expect(payout('lesson', 2)).toBe(2000)
    expect(payout('boss', 2)).toBe(150000)
    expect(payout('test', 2)).toBe(12000)
    expect(payout('puzzle', 2)).toBe(3000)
  })

  it('applies the hint factor to right calls only', () => {
    expect(payout('callRight', 2)).toBe(8000)
    expect(payout('callRight', 2, { hints: 1 })).toBe(6000)
    expect(payout('callRight', 2, { hints: 2 })).toBe(4000)
    expect(payout('callWrong', 2, { hints: 2 })).toBe(-5000)
  })

  it('pays losses as negative amounts', () => {
    expect(payout('callWrong', 2)).toBe(-5000)
    expect(payout('retake', 3)).toBe(-3000)
  })

  it('rounds to whole dollars', () => {
    expect(payout('callRight', 1, { hints: 1 })).toBe(3000)
    // Today's pay table never makes a fraction, so tune one entry the way a future release might.
    const saved = PAY.callRight
    PAY.callRight = 4001
    try {
      expect(payout('callRight', 1, { hints: 1 })).toBe(3001) // 3000.75 rounds up
      expect(payout('callRight', 1, { hints: 2 })).toBe(2001) // 2000.5 rounds up
      PAY.callRight = 4003
      expect(payout('callRight', 1, { hints: 1 })).toBe(3002) // 3002.25 rounds down
    } finally {
      PAY.callRight = saved
    }
  })

  it('rejects an unknown kind', () => {
    expect(() => payout('nope', 1)).toThrow()
  })
})
