import { describe, it, expect } from 'vitest'
import { dayKey, addDays, daysBetween, settleDays, recordPlay, rewindDays, MAX_SETTLE_DAYS } from './days.js'
import { MAX_FREEZES } from './money.js'

const base = { settledThrough: '2026-03-01', firstDay: '2026-01-01', lastPlayed: '2026-03-01', coveredThrough: '2026-03-01', streak: 5, freezes: 0 }

describe('dayKey / addDays / daysBetween', () => {
  it('formats the local date', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(dayKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
  })
  it('crosses a month end and a year end', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('counts days between keys', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(daysBetween('2026-03-05', '2026-03-05')).toBe(0)
    expect(daysBetween('2026-03-05', '2026-03-01')).toBe(-4)
  })
})

describe('settleDays', () => {
  it('settles at most MAX_SETTLE_DAYS days per call, so a clock years ahead cannot freeze the page', () => {
    expect(MAX_SETTLE_DAYS).toBe(400)
    const today = '2036-03-01'
    const r = settleDays(base, today, 100000, 0)
    expect(r.entries).toHaveLength(400)
    expect(r.entries[0].id).toBe('run:2026-03-02')
    expect(r.settledThrough).toBe(addDays('2026-03-01', 400))
    // Later calls pick up where it stopped, never charging a day twice, until yesterday.
    const seen = new Set(r.entries.map((e) => e.id))
    let days = { ...base, settledThrough: r.settledThrough, streak: r.streak, coveredThrough: r.coveredThrough }
    for (let i = 0; i < 20 && days.settledThrough !== addDays(today, -1); i++) {
      const next = settleDays(days, today, 0, 0)
      expect(next.entries.length).toBeLessThanOrEqual(400)
      for (const e of next.entries) {
        expect(seen.has(e.id)).toBe(false)
        seen.add(e.id)
      }
      days = { ...days, settledThrough: next.settledThrough, streak: next.streak, coveredThrough: next.coveredThrough }
    }
    expect(days.settledThrough).toBe(addDays(today, -1))
    expect(seen.size).toBe(daysBetween('2026-03-01', today) - 1)
  })

  it('charges 2% a day, day by day, and resets the streak', () => {
    const r = settleDays(base, '2026-03-05', 100000, 10)
    expect(r.entries).toEqual([
      { id: 'run:2026-03-02', kind: 'run', amount: -2000, seq: 10 },
      { id: 'run:2026-03-03', kind: 'run', amount: -1960, seq: 11 },
      { id: 'run:2026-03-04', kind: 'run', amount: -1921, seq: 12 },
    ])
    expect(r.streak).toBe(0)
    expect(r.settledThrough).toBe('2026-03-04')
    expect(r.frozen).toEqual([])
  })

  it('uses a freeze on the first missed day and charges the next', () => {
    const r = settleDays({ ...base, freezes: 1 }, '2026-03-04', 100000, 1)
    expect(r.frozen).toEqual(['2026-03-02'])
    expect(r.entries).toHaveLength(1)
    expect(r.entries[0].id).toBe('run:2026-03-03')
    expect(r.streak).toBe(0)
  })

  it('uses at most MAX_FREEZES freezes, even when more are held', () => {
    expect(MAX_FREEZES).toBe(2)
    const r = settleDays({ ...base, freezes: 5 }, '2026-03-06', 100000, 0)
    expect(r.frozen).toEqual(['2026-03-02', '2026-03-03'])
    expect(r.entries.map((e) => e.id)).toEqual(['run:2026-03-04', 'run:2026-03-05'])
  })

  it('keeps the streak when a freeze covers the only missed day', () => {
    const r = settleDays({ ...base, freezes: 1 }, '2026-03-03', 100000, 1)
    expect(r.entries).toEqual([])
    expect(r.frozen).toEqual(['2026-03-02'])
    expect(r.coveredThrough).toBe('2026-03-02')
    expect(r.streak).toBe(5)
  })

  it('a frozen day lets the next day of play make streak + 1', () => {
    const r = settleDays({ ...base, freezes: 1 }, '2026-03-03', 100000, 1)
    const p = recordPlay({ lastPlayed: base.lastPlayed, coveredThrough: r.coveredThrough, streak: r.streak }, '2026-03-03')
    expect(p.streak).toBe(6)
  })

  it('needs no settling for a played day followed by today', () => {
    const r = settleDays(base, '2026-03-02', 100000, 1)
    expect(r.entries).toEqual([])
    expect(r.frozen).toEqual([])
    expect(r.streak).toBe(5)
    const played = settleDays({ ...base, settledThrough: '2026-02-28' }, '2026-03-02', 100000, 1)
    expect(played.entries).toEqual([])
    expect(played.streak).toBe(5)
  })

  it('never charges a day that was played, and counts it as covered', () => {
    const played = { '2026-03-03': { lessons: [] } }
    const r = settleDays({ ...base, played }, '2026-03-05', 100000, 0)
    expect(r.entries.map((e) => e.id)).toEqual(['run:2026-03-02', 'run:2026-03-04'])
    expect(settleDays({ ...base, played }, '2026-03-04', 100000, 0).coveredThrough).toBe('2026-03-03')
  })

  it('does nothing when today is before or on settledThrough (clock went back)', () => {
    for (const today of ['2026-03-01', '2026-02-20']) {
      const r = settleDays(base, today, 100000, 1)
      expect(r).toEqual({ settledThrough: '2026-03-01', streak: 5, coveredThrough: '2026-03-01', frozen: [], entries: [] })
    }
  })

  it('does nothing before the first day was played', () => {
    const r = settleDays({ ...base, firstDay: null, settledThrough: null, lastPlayed: null, coveredThrough: null, streak: 0 }, '2026-03-09', 10000, 1)
    expect(r.entries).toEqual([])
    expect(r.settledThrough).toBe(null)
  })

  it('never charges days before firstDay', () => {
    const r = settleDays({ ...base, settledThrough: '2026-02-20', firstDay: '2026-03-01', lastPlayed: '2026-03-01' }, '2026-03-03', 50000, 1)
    expect(r.entries.map((e) => e.id)).toEqual(['run:2026-03-02'])
  })

  it('starts from firstDay when nothing has been settled', () => {
    const r = settleDays({ ...base, settledThrough: null, firstDay: '2026-03-01', lastPlayed: '2026-03-01' }, '2026-03-03', 50000, 1)
    expect(r.entries.map((e) => e.id)).toEqual(['run:2026-03-02'])
  })

  it('charges across a month and year end, and never twice', () => {
    const d = { ...base, settledThrough: '2026-12-30', lastPlayed: '2026-12-30', coveredThrough: '2026-12-30' }
    const r = settleDays(d, '2027-01-02', 1000, 1)
    expect(r.entries.map((e) => e.id)).toEqual(['run:2026-12-31', 'run:2027-01-01'])
    const again = settleDays({ ...d, settledThrough: r.settledThrough, streak: r.streak }, '2027-01-02', 1000, 3)
    expect(again.entries).toEqual([])
  })

  it('stops charging at a fund of 0 without a negative amount', () => {
    const r = settleDays(base, '2026-03-04', 0, 1)
    expect(r.entries).toHaveLength(2)
    expect(r.entries.every((e) => e.amount === 0)).toBe(true)
  })
})

describe('recordPlay', () => {
  it('extends the streak when yesterday was covered', () => {
    expect(recordPlay({ lastPlayed: '2026-03-01', coveredThrough: '2026-03-01', streak: 3 }, '2026-03-02'))
      .toEqual({ lastPlayed: '2026-03-02', coveredThrough: '2026-03-02', streak: 4 })
  })
  it('restarts at 1 after a gap', () => {
    expect(recordPlay({ lastPlayed: '2026-03-01', coveredThrough: '2026-03-01', streak: 3 }, '2026-03-04').streak).toBe(1)
  })
  it('starts at 1 on the very first play', () => {
    expect(recordPlay({ lastPlayed: null, coveredThrough: null, streak: 0 }, '2026-03-04').streak).toBe(1)
  })
  it('changes nothing when the clock has moved back before lastPlayed', () => {
    const d = { lastPlayed: '2026-03-04', coveredThrough: '2026-03-04', streak: 4 }
    expect(recordPlay(d, '2026-03-02')).toEqual(d)
  })
  it('changes nothing on a second play the same day', () => {
    const d = { lastPlayed: '2026-03-04', coveredThrough: '2026-03-04', streak: 2 }
    expect(recordPlay(d, '2026-03-04')).toEqual(d)
  })
})

describe('days played with a clock that moves back', () => {
  // Plays on each date in turn, as the store does: rewind, settle, record.
  function playOn(dates) {
    let days = { firstDay: null, lastPlayed: null, settledThrough: null, coveredThrough: null, streak: 0, played: {} }
    const charged = []
    for (const today of dates) {
      const before = rewindDays(days, today)
      const r = settleDays({ ...before, freezes: 0 }, today, 100000, 0)
      for (const e of r.entries) {
        const day = e.id.slice('run:'.length)
        expect(before.played[day]).toBeUndefined()
        charged.push(day)
      }
      const settled = { ...before, settledThrough: r.settledThrough, streak: r.streak, coveredThrough: r.coveredThrough }
      // Never a negative span: what is settled stays settled.
      if (days.settledThrough) expect(settled.settledThrough >= days.settledThrough).toBe(true)
      const p = recordPlay(settled, today)
      days = { ...settled, ...p, playStreak: p.streak, firstDay: settled.firstDay ?? today, played: { ...settled.played, [today]: { lessons: [] } } }
    }
    expect(new Set(charged).size).toBe(charged.length)
    return { days, charged }
  }
  const dec = (...ns) => ns.map((n) => `2026-12-${String(n).padStart(2, '0')}`)

  it('charges nothing and keeps the streak after playing on a clock put back', () => {
    const { days, charged } = playOn(dec(1, 2, 3, 4, 5, 6, 1, 7))
    expect(charged).toEqual([])
    expect(days.streak).toBe(7)
  })

  it('never charges a played day after a play on an earlier day that was not played', () => {
    expect(playOn(dec(1, 3, 2, 5)).charged).toEqual(dec(2, 4))
  })

  it('charges no day twice over many clock moves', () => {
    playOn(dec(1, 2, 20, 3, 4, 9, 2, 25, 5, 28, 1, 30))
  })
})
