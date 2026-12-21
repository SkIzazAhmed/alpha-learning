import { describe, it, expect } from 'vitest'
import { addOnce, fundOf, mergeLedgers, has } from './ledger.js'

const e = (id, amount, seq, kind = 'lesson') => ({ id, amount, seq, kind })

describe('addOnce / has', () => {
  it('adds a new entry and reports it', () => {
    const l = addOnce([], e('a', 1000, 1))
    expect(l).toHaveLength(1)
    expect(has(l, 'a')).toBe(true)
    expect(has(l, 'b')).toBe(false)
  })

  it('leaves one entry when the same id is added twice', () => {
    const once = addOnce([], e('a', 1000, 1))
    const twice = addOnce(once, e('a', 5000, 2))
    expect(twice).toHaveLength(1)
    expect(twice[0].amount).toBe(1000)
  })

  it('does not mutate its input', () => {
    const l = []
    addOnce(l, e('a', 1, 1))
    expect(l).toHaveLength(0)
  })
})

describe('fundOf', () => {
  it('starts at 10000', () => {
    expect(fundOf([])).toBe(10000)
  })

  it('sums entries', () => {
    expect(fundOf([e('a', 1000, 1), e('b', -500, 2)])).toBe(10500)
  })

  it('floors at 0 after each entry', () => {
    expect(fundOf([e('a', -15000, 1), e('b', 5000, 2)])).toBe(5000)
  })

  it('applies entries in seq order, not array order', () => {
    expect(fundOf([e('b', 5000, 2), e('a', -15000, 1)])).toBe(5000)
  })

  it('breaks seq ties by id', () => {
    expect(fundOf([e('b', 5000, 1), e('a', -15000, 1)])).toBe(5000)
    expect(fundOf([e('a', 5000, 1), e('b', -15000, 1)])).toBe(0)
  })

  it('counts zero-amount entries and any kind', () => {
    expect(fundOf([e('u', 0, 1, 'use'), e('x', 100, 2, 'whatever')])).toBe(10100)
  })
})

describe('mergeLedgers', () => {
  it('keeps one entry for a shared id, preferring a', () => {
    const m = mergeLedgers([e('a', 1000, 1)], [e('a', 9, 1), e('b', 2000, 2)])
    expect(m).toHaveLength(2)
    expect(m.find((x) => x.id === 'a').amount).toBe(1000)
  })

  it('sorts by seq then id', () => {
    const m = mergeLedgers([e('c', 1, 3), e('b', 1, 1)], [e('a', 1, 1), e('d', 1, 2)])
    expect(m.map((x) => x.id)).toEqual(['a', 'b', 'd', 'c'])
  })

  it('does not mutate its inputs', () => {
    const a = [e('b', 1, 2)]
    const b = [e('a', 1, 1)]
    mergeLedgers(a, b)
    expect(a.map((x) => x.id)).toEqual(['b'])
    expect(b.map((x) => x.id)).toEqual(['a'])
  })
})
