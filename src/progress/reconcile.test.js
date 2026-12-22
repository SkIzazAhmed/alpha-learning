import { describe, it, expect } from 'vitest'
import { reconcile } from './reconcile.js'
import { defaultState, merge, parseSaved } from './state.js'
import { fund, inventory } from './selectors.js'
import { createStore } from './store.js'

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

describe('reconcile: a streak carried over a clock correction', () => {
  it('keeps the streak R1 carried back after days played with the clock ahead', () => {
    const m = new Map()
    const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
    let date = 16
    const store = createStore(storage, { now: () => new Date(2026, 11, date, 10).getTime() })
    for (; date <= 20; date++) store.completeLesson('w1-ch1-l1')
    date = 12
    store.completeLesson('w1-ch1-l1')
    expect(store.get().days).toMatchObject({ lastPlayed: '2026-12-12', streak: 5, playStreak: 5 })
    expect(reconcile(store.get(), '2026-12-12').days).toMatchObject({ lastPlayed: '2026-12-12', streak: 5, playStreak: 5 })
  })
})

describe('reconcile: the floor at $0', () => {
  const spend = (amount) => ({ id: 'buy:look:scope:0:aaaaaa', kind: 'buy', amount, seq: 0 })
  const start = (spent) => stateWith({ ledger: [spend(spent), charge('2026-12-10', -500, 1)], played: playedOn('2026-12-10') })

  it('refunds only what the charge actually removed', () => {
    const next = reconcile(start(-9900), '2026-12-11')
    expect(next.ledger.at(-1)).toEqual({ id: 'refund:run:2026-12-10', kind: 'refund', amount: 100, seq: 1.5 })
    expect(fund(next)).toBe(100)
  })

  it('adds no refund for a charge that removed nothing', () => {
    const s = start(-10000)
    expect(reconcile(s, '2026-12-11').ledger).toBe(s.ledger)
  })
})

describe('reconcile: freezes across devices', () => {
  const buy = (n) => ({ id: `buy:freeze:${n}:aaaaaa`, kind: 'buy', amount: -100, seq: n })

  it('refunds a charge for a day a freeze covered on the other copy', () => {
    const s = stateWith({ ledger: [buy(0), freeze('2026-12-10', 1), charge('2026-12-10', -500, 1)] })
    const next = reconcile(s, '2026-12-11')
    expect(next.ledger).toContainEqual({ id: 'refund:run:2026-12-10', kind: 'refund', amount: 500, seq: 1.5 })
    expect(fund(next)).toBe(9900)
    expect(inventory(next).freezes).toBe(0) // the day was not played, so the freeze stays used
    expect(reconcile(next, '2026-12-11')).toBe(next)
  })

  it('gives back a freeze used on a day that was played', () => {
    const s = stateWith({ ledger: [buy(0), freeze('2026-12-10', 1)], played: playedOn('2026-12-10') })
    expect(inventory(s).freezes).toBe(0)
    const next = reconcile(s, '2026-12-11')
    expect(next.ledger.at(-1)).toEqual({ id: 'refund:freeze:2026-12-10', kind: 'refund', amount: 0, seq: 1.5 })
    expect(inventory(next).freezes).toBe(1)
    expect(reconcile(next, '2026-12-11')).toBe(next)
  })

  it('never shows more freezes than can be held', () => {
    const s = stateWith({ ledger: [buy(0), buy(1), freeze('2026-12-10', 2), buy(3)], played: playedOn('2026-12-10') })
    expect(inventory(reconcile(s, '2026-12-11')).freezes).toBe(2)
  })
})

describe('reconcile: two merged copies', () => {
  it('settles the fund once, and merging again changes nothing', () => {
    const a = stateWith({
      ledger: [charge('2026-12-09', -500, 0), charge('2026-12-10', -475, 1), charge('2026-12-11', -451, 2)],
      played: playedOn('2026-12-08'), firstDay: '2026-12-08', lastPlayed: '2026-12-08', coveredThrough: '2026-12-08', settledThrough: '2026-12-11', playStreak: 1,
    })
    const b = stateWith({
      ledger: [charge('2026-12-08', -500, 0), charge('2026-12-10', -475, 1)],
      played: playedOn('2026-12-09', '2026-12-11'), firstDay: '2026-12-07', lastPlayed: '2026-12-11', coveredThrough: '2026-12-11', settledThrough: '2026-12-10', streak: 1, playStreak: 1,
    })
    const once = reconcile(merge(a, b), '2026-12-12')
    expect(fund(once)).toBe(10000 - 475) // only the 10th was missed on both
    for (const copy of [a, b]) {
      expect(reconcile(merge(once, copy), '2026-12-12')).toEqual(once)
      expect(reconcile(merge(copy, once), '2026-12-12')).toEqual(once)
    }
  })
})

describe('reconcile: purchases made on two offline devices', () => {
  const GIFT = { id: 'gift:test', kind: 'gift', amount: 500000, seq: 0 }
  // Two devices that start from the same copy, each with its own storage and random tags.
  function devices() {
    const make = (tag) => {
      const m = new Map([['alphaLearn.v1', JSON.stringify({ ...defaultState(), ledger: [GIFT] })]])
      const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
      let i = 0
      return createStore(storage, { now: () => new Date(2026, 11, 10, 10).getTime(), random: () => ((tag * 7 + i++) % 36) / 36 })
    }
    return [make(1), make(2)]
  }
  const both = (a, b) => {
    a.absorb(b.get())
    b.absorb(a.get())
  }

  it('charges a look bought on both devices once, and gives the second payment back', () => {
    const [a, b] = devices()
    expect(a.buy('look:scope')).toBe(true)
    expect(b.buy('look:scope')).toBe(true)
    both(a, b)
    const buys = a.get().ledger.filter((e) => e.id.startsWith('buy:look:scope:'))
    expect(buys).toHaveLength(2)
    const [kept, dup] = buys
    expect(a.get().ledger).toContainEqual({ id: `refund:${dup.id}`, kind: 'refund', amount: 100000, seq: dup.seq + 0.5 })
    expect(a.get().ledger.some((e) => e.id === `refund:${kept.id}`)).toBe(false)
    expect(fund(a.get())).toBe(10000 + 500000 - 100000)
    expect(fund(b.get())).toBe(fund(a.get()))
    expect(a.get().looks.scope).toBe(true)
    const again = reconcile(a.get(), '2026-12-10')
    expect(again).toBe(a.get())
  })

  it('pays only for freezes that can be held: buys beyond the cap are given back', () => {
    const [a, b] = devices()
    expect(a.buy('freeze')).toBe(true)
    expect(a.buy('freeze')).toBe(true)
    expect(b.buy('freeze')).toBe(true)
    expect(b.buy('freeze')).toBe(true)
    both(a, b)
    const s = a.get()
    const buys = s.ledger.filter((e) => e.id.startsWith('buy:freeze:'))
    expect(buys).toHaveLength(4)
    const refunded = s.ledger.filter((e) => e.id.startsWith('refund:buy:freeze:'))
    expect(refunded).toHaveLength(2)
    expect(refunded.every((e) => e.amount === 20000)).toBe(true)
    expect(fund(s)).toBe(10000 + 500000 - 2 * 20000)
    expect(inventory(s).freezes).toBe(2)
    expect(fund(b.get())).toBe(fund(s))
    expect(reconcile(s, '2026-12-10')).toBe(s)
  })

  it('a freeze bought after one was used is not over the cap', () => {
    const buy = (n) => ({ id: `buy:freeze:${n}:aaaaaa`, kind: 'buy', amount: -20000, seq: n })
    const s = stateWith({ ledger: [{ ...GIFT, seq: -1 }, buy(0), buy(1), freeze('2026-12-09', 2), buy(3)] })
    const next = reconcile(s, '2026-12-11')
    expect(next.ledger.some((e) => e.id.startsWith('refund:buy:'))).toBe(false)
    expect(inventory(next).freezes).toBe(2)
  })

  it('keeps a refunded freeze buy apart from a freeze given back for a played day', () => {
    const buy = (n) => ({ id: `buy:freeze:${n}:aaaaaa`, kind: 'buy', amount: -20000, seq: n })
    const s = stateWith({
      ledger: [{ ...GIFT, seq: -1 }, buy(0), buy(1), buy(2), freeze('2026-12-10', 3)],
      played: playedOn('2026-12-10'),
    })
    const next = reconcile(s, '2026-12-11')
    const ids = next.ledger.map((e) => e.id)
    expect(ids).toContain('refund:buy:freeze:2:aaaaaa')
    expect(ids).toContain('refund:freeze:2026-12-10')
    // 3 bought, 1 given back, 1 used, 1 used on a played day given back: 2 held.
    expect(inventory(next).freezes).toBe(2)
    // The refunded buy is not read as a freeze given back: without it the count would be 1 more
    // given back and 1 fewer refunded, and a third use would still find a freeze.
    const used = reconcile({ ...next, ledger: [...next.ledger, freeze('2026-12-11', 9), freeze('2026-12-12', 10)] }, '2026-12-13')
    expect(inventory(used).freezes).toBe(0)
  })
})
