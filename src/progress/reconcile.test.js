import { describe, it, expect } from 'vitest'
import { reconcile } from './reconcile.js'
import { defaultState, merge, parseSaved } from './state.js'
import { fund } from './selectors.js'

const charge = (day, amount = -200, seq = 5) => ({ id: `run:${day}`, kind: 'run', amount, seq })
const freeze = (day, seq = 1) => ({ id: `use:freeze:${day}`, kind: 'use', amount: 0, seq })
const playedOn = (...days) => Object.fromEntries(days.map((d) => [d, { lessons: [] }]))

function stateWith({ ledger = [], ...days } = {}) {
  const base = defaultState()
  return { ...base, ledger, days: { ...base.days, ...days } }
}

// What a device that played only this one day holds.
const copyOf = (day) => stateWith({ firstDay: day, lastPlayed: day, coveredThrough: day, streak: 1, playStreak: 1, played: playedOn(day) })

describe('reconcile: running costs', () => {
  const start = () => stateWith({ ledger: [charge('2026-12-10')], played: playedOn('2026-12-10'), lastPlayed: '2026-12-10' })

  it('cancels a running-cost charge for a day that was played', () => {
    const next = reconcile(start(), '2026-12-11')
    expect(next.ledger).toEqual([charge('2026-12-10'), { id: 'refund:run:2026-12-10', kind: 'refund', amount: 200, seq: 5.5 }])
    expect(fund(next)).toBe(10000)
    expect(reconcile(next, '2026-12-11')).toBe(next)
  })

  it('keeps the half-step refund through a save and reload', () => {
    const next = reconcile(start(), '2026-12-11')
    expect(parseSaved(JSON.stringify(next)).ledger).toEqual(next.ledger)
  })

  it('leaves charges for days not played', () => {
    const s = stateWith({ ledger: [charge('2026-12-10')], settledThrough: '2026-12-10' })
    expect(reconcile(s, '2026-12-11')).toBe(s)
  })
})

describe('reconcile: streak', () => {
  it("recomputes the streak across both devices' play days", () => {
    const merged = ['2026-12-08', '2026-12-09', '2026-12-10'].map(copyOf).reduce(merge)
    expect(merged.days.streak).toBe(1)
    const { days } = reconcile(merged, '2026-12-10')
    expect(days).toMatchObject({ streak: 3, playStreak: 3, lastPlayed: '2026-12-10', coveredThrough: '2026-12-10' })
  })

  it('counts frozen days as bridges but not as streak days', () => {
    const s = stateWith({ ledger: [freeze('2026-12-09')], played: playedOn('2026-12-08', '2026-12-10') })
    expect(reconcile(s, '2026-12-10').days).toMatchObject({ streak: 2, playStreak: 2, lastPlayed: '2026-12-10', coveredThrough: '2026-12-10' })
  })

  it('covers the frozen days after the last play, up to yesterday', () => {
    const s = stateWith({ ledger: [freeze('2026-12-11'), freeze('2026-12-12')], played: playedOn('2026-12-10'), settledThrough: '2026-12-12' })
    expect(reconcile(s, '2026-12-13').days).toMatchObject({ streak: 1, lastPlayed: '2026-12-10', coveredThrough: '2026-12-12' })
    expect(reconcile(s, '2026-12-12').days.coveredThrough).toBe('2026-12-11')
  })

  it('does not bring back a streak that a settled missed day ended', () => {
    const s = stateWith({ played: playedOn('2026-12-08', '2026-12-09'), lastPlayed: '2026-12-09', coveredThrough: '2026-12-09', settledThrough: '2026-12-11', streak: 0, playStreak: 2 })
    expect(reconcile(s, '2026-12-12')).toBe(s)
  })

  it('ignores played days after today', () => {
    const s = stateWith({ played: playedOn('2026-12-09', '2026-12-10', '2026-12-11'), lastPlayed: '2026-12-11', coveredThrough: '2026-12-11', streak: 1, playStreak: 1 })
    expect(reconcile(s, '2026-12-10').days).toMatchObject({ streak: 2, playStreak: 2 })
  })

  it('never moves lastPlayed or coveredThrough earlier', () => {
    const s = stateWith({ played: playedOn('2026-12-08'), lastPlayed: '2026-12-15', coveredThrough: '2026-12-15', streak: 4, playStreak: 4 })
    expect(reconcile(s, '2026-12-10').days).toMatchObject({ lastPlayed: '2026-12-15', coveredThrough: '2026-12-15' })
  })

  it('leaves a state with nothing played alone', () => {
    const s = defaultState()
    expect(reconcile(s, '2026-12-10')).toBe(s)
  })
})
