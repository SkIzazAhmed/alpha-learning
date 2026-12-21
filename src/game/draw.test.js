import { describe, it, expect } from 'vitest'
import { drawQuestions } from './draw.js'

const bankOf = (n) => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, options: ['a', 'b', 'c', 'd'], answer: i % 4 }))
const ids = (draw) => draw.map((d) => d.id)

describe('drawQuestions', () => {
  it('is deterministic for a seed, with numeric or string seeds', () => {
    const bank = bankOf(15)
    expect(drawQuestions(bank, 5, 7)).toEqual(drawQuestions(bank, 5, 7))
    expect(drawQuestions(bank, 5, 'l1-a1')).toEqual(drawQuestions(bank, 5, 'l1-a1'))
  })

  it('differs across seeds', () => {
    const bank = bankOf(15)
    const seen = new Set()
    for (let s = 0; s < 20; s++) seen.add(ids(drawQuestions(bank, 5, s)).join())
    expect(seen.size).toBeGreaterThan(1)
  })

  it('returns n distinct ids', () => {
    for (let s = 0; s < 50; s++) {
      const got = ids(drawQuestions(bankOf(15), 5, s))
      expect(got).toHaveLength(5)
      expect(new Set(got).size).toBe(5)
    }
  })

  it('avoids earlier ids when the bank allows', () => {
    const bank = bankOf(15)
    const avoid = ['q0', 'q1', 'q2', 'q3', 'q4']
    for (let s = 0; s < 50; s++) {
      const got = ids(drawQuestions(bank, 5, s, avoid))
      expect(got.some((id) => avoid.includes(id))).toBe(false)
    }
  })

  it('reuses exactly the shortfall from avoid when the bank is too small', () => {
    const bank = bankOf(6)
    const avoid = ['q0', 'q1', 'q2', 'q3', 'q4']
    for (let s = 0; s < 50; s++) {
      const got = ids(drawQuestions(bank, 5, s, avoid))
      expect(new Set(got).size).toBe(5)
      expect(got).toContain('q5')
      expect(got.filter((id) => avoid.includes(id))).toHaveLength(4)
    }
  })

  it('gives every order as a permutation of the option indexes', () => {
    const bank = bankOf(15)
    for (let s = 0; s < 20; s++) {
      for (const d of drawQuestions(bank, 5, s)) {
        expect([...d.order].sort()).toEqual([0, 1, 2, 3])
      }
    }
  })

  it('shuffles options for some draws', () => {
    const orders = new Set()
    for (let s = 0; s < 20; s++) for (const d of drawQuestions(bankOf(15), 5, s)) orders.add(d.order.join())
    expect(orders.size).toBeGreaterThan(1)
  })

  it('throws when the bank has fewer than n questions', () => {
    expect(() => drawQuestions(bankOf(3), 5, 1)).toThrow()
  })
})
