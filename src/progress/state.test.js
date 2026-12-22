import { describe, it, expect } from 'vitest'
import { defaultState, merge, parseSaved } from './state.js'

const entry = (id, amount, seq) => ({ id, kind: id.split(':')[0], amount, seq })

describe('merge', () => {
  it('takes the side reset more recently whole, and unions sides reset at the same time', () => {
    const old = { ...defaultState(), lessons: { x: true }, ledger: [entry('lesson:x', 1000, 0)], resetAt: 0 }
    const fresh = { ...defaultState(), lessons: { y: true }, resetAt: 50 }
    expect(merge(fresh, old).lessons).toEqual({ y: true })
    expect(merge(old, fresh).lessons).toEqual({ y: true })
    expect(merge(old, fresh).ledger).toEqual([])
    expect(merge(fresh, { ...fresh, lessons: { z: true } }).lessons).toEqual({ y: true, z: true })
    expect(merge(fresh, old).resetAt).toBe(50)
  })

  it('unions ledgers by id so a run, retake or call is never counted twice', () => {
    const a = { ...defaultState(), ledger: [entry('run:2026-12-02', -200, 3), entry('retake:w1-ch1:2', -1000, 4)] }
    const b = { ...defaultState(), ledger: [entry('run:2026-12-02', -200, 5), entry('call:w1-ch1:1', -2500, 6), entry('retake:w1-ch1:2', -1000, 7)] }
    expect(merge(a, b).ledger.map((e) => e.id).sort()).toEqual(['call:w1-ch1:1', 'retake:w1-ch1:2', 'run:2026-12-02'])
  })

  it('unions lessons, activities, looks and daily lessons', () => {
    const a = { ...defaultState(), lessons: { x: true }, activities: { x: { 0: true } }, looks: { notebook: true, scope: true } }
    a.days = { ...a.days, played: { '2026-12-01': { lessons: ['x'] } } }
    const b = { ...defaultState(), lessons: { y: true }, activities: { x: { 1: true } } }
    b.days = { ...b.days, played: { '2026-12-01': { lessons: ['y', 'x'] } } }
    const m = merge(a, b)
    expect(m.lessons).toEqual({ x: true, y: true })
    expect(m.activities).toEqual({ x: { 0: true, 1: true } })
    expect(m.looks).toEqual({ notebook: true, scope: true })
    expect(m.days.played['2026-12-01'].lessons.sort()).toEqual(['x', 'y'])
  })

  it('keeps the earliest call record, and an answered one over an unanswered twin', () => {
    const a = { ...defaultState(), calls: { 'w1-ch1:1': { seed: 's1', startedAt: 100 }, 'w1-ch1:2': { seed: 't', startedAt: 5 } } }
    const b = {
      ...defaultState(),
      calls: { 'w1-ch1:1': { seed: 's2', startedAt: 200 }, 'w1-ch1:2': { seed: 't', startedAt: 5, answer: { guess: true, right: false } } },
    }
    expect(merge(b, a).calls['w1-ch1:1'].seed).toBe('s1')
    expect(merge(a, b).calls['w1-ch1:2'].answer).toEqual({ guess: true, right: false })
    expect(merge(b, a).calls['w1-ch1:2'].answer).toEqual({ guess: true, right: false })
  })

  it('keeps the earliest attempt per number; the same attempt merges answers and keeps it finished', () => {
    const att = (createdAt, extra = {}) => ({ n: 1, createdAt, seed: 'x', draw: [], answers: {}, startedAt: {}, ...extra })
    const a = { ...defaultState(), tests: { L: { attempts: { 1: att(10, { answers: { q1: 0 }, startedAt: { q1: 12 } }) }, passed: false, best: 0 } } }
    const b = {
      ...defaultState(),
      tests: { L: { attempts: { 1: att(10, { answers: { q2: 1 }, startedAt: { q1: 11 }, finished: { score: 4, passed: true } }), 2: att(50) }, passed: true, best: 4 } },
    }
    const m = merge(a, b).tests.L
    expect(m.attempts[1]).toMatchObject({ answers: { q1: 0, q2: 1 }, startedAt: { q1: 11 }, finished: { passed: true } })
    expect(m.attempts[2].createdAt).toBe(50)
    expect(m).toMatchObject({ passed: true, best: 4 })
    const c = { ...defaultState(), tests: { L: { attempts: { 1: att(5) }, passed: false, best: 0 } } }
    expect(merge(b, c).tests.L.attempts[1].createdAt).toBe(5)
  })

  it('days: later play and settlement win; a dismissed notice stays dismissed', () => {
    const a = { ...defaultState(), notices: [{ id: 'n1', text: 'x', dismissed: true }] }
    a.days = { ...a.days, firstDay: '2026-12-01', lastPlayed: '2026-12-01', coveredThrough: '2026-12-01', settledThrough: '2026-11-30', streak: 1 }
    const b = { ...defaultState(), notices: [{ id: 'n1', text: 'x' }, { id: 'n2', text: 'y' }] }
    b.days = { ...b.days, firstDay: '2026-12-01', lastPlayed: '2026-12-03', coveredThrough: '2026-12-03', settledThrough: '2026-12-02', streak: 1 }
    const m = merge(a, b)
    expect(m.days).toMatchObject({ firstDay: '2026-12-01', lastPlayed: '2026-12-03', settledThrough: '2026-12-02', streak: 1 })
    expect(m.notices).toEqual([{ id: 'n1', text: 'x', dismissed: true }, { id: 'n2', text: 'y' }])
  })
})

describe('parseSaved', () => {
  it('returns null for junk, other versions and non-objects', () => {
    expect(parseSaved('nope')).toBe(null)
    expect(parseSaved(JSON.stringify({ version: 2 }))).toBe(null)
    expect(parseSaved(JSON.stringify([1]))).toBe(null)
  })

  it('drops malformed ledger entries and fills missing parts', () => {
    const raw = JSON.stringify({ version: 1, ledger: [entry('a', 5, 0), { id: 3 }, null, { id: 'b', amount: 'x', seq: 1 }], lessons: [] })
    const s = parseSaved(raw)
    expect(s.ledger).toEqual([entry('a', 5, 0)])
    expect(s.lessons).toEqual({})
    expect(s.days).toEqual(defaultState().days)
    expect(s.looks.notebook).toBe(true)
  })
})
