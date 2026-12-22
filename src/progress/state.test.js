import { describe, it, expect } from 'vitest'
import { defaultState, merge, parseSaved, STORAGE_KEY } from './state.js'
import { createStore, levelStatus, view, todayGoal } from './store.js'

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
  // Hand-edited or corrupted nested fields, as a player could leave them in storage.
  const corrupt = () => ({
    ...defaultState(),
    looks: { notebook: true, scope: 'yes', market: true },
    lessons: { 'w1-ch1-l1': true, 'w1-ch1-l2': 'true', 'w1-ch1-l3': null },
    activities: { 'w1-ch1-l1': { 0: true, 1: 7 }, 'w1-ch1-l2': 'all', 'w1-ch1-l3': null },
    calls: {
      'w1-ch1:1': { seed: 's', startedAt: 5, answer: { guess: true, right: true, hints: 0, amount: 4000, at: 9 } },
      'w1-ch1:2': { seed: 's', startedAt: 5, answer: 'right' },
      'w1-ch1:3': { startedAt: 'soon' },
      'w1-ch1:4': null,
    },
    tests: {
      'w1-ch1': {
        attempts: {
          1: { n: 1, seed: 'a', createdAt: 1, draw: [{ id: 'w1-ch1-q01', order: [0, 1, 2] }], answers: { 'w1-ch1-q01': 0 }, startedAt: { 'w1-ch1-q01': 3 }, finished: { score: 0, passed: false, at: 4 } },
          2: { n: 2, seed: 'b', createdAt: 2, draw: 'none', answers: {}, startedAt: {} },
          3: null,
          4: { n: 4, seed: 'c', createdAt: 3, draw: [{ id: 5, order: 'x' }], answers: [], startedAt: null },
        },
        passed: 'no',
        best: -3,
      },
      'w1-ch2': 'passed',
      'w1-ch3': { attempts: 'many', passed: true, best: 5 },
    },
    bosses: { 1: { attempts: { 1: { n: 1, seed: 'z', createdAt: 1, draw: [], answers: { q: 'one' }, startedAt: { q: 'now' }, hint: { questionId: 7 } } } } },
    days: { ...defaultState().days, firstDay: '2026-12-01', played: { '2026-12-01': { lessons: ['w1-ch1-l1', 3] }, '2026-12-02': null, '2026-12-03': { lessons: 'w1-ch1-l1' }, junk: { lessons: [] } } },
    notices: [{ id: 'n', text: 5 }, { id: 'm', text: 'ok', dismissed: 'yes' }],
  })

  it('cleans corrupted nested fields instead of keeping them', () => {
    const p = parseSaved(JSON.stringify(corrupt()))
    expect(p.looks).toEqual({ notebook: true, market: true })
    expect(p.lessons).toEqual({ 'w1-ch1-l1': true })
    expect(p.activities).toEqual({ 'w1-ch1-l1': { 0: true } })
    expect(Object.keys(p.calls)).toEqual(['w1-ch1:1', 'w1-ch1:2'])
    expect(p.calls['w1-ch1:1'].answer).toMatchObject({ guess: true, right: true })
    expect(p.calls['w1-ch1:2'].answer).toBeUndefined()
    expect(Object.keys(p.tests)).toEqual(['w1-ch1', 'w1-ch3'])
    expect(Object.keys(p.tests['w1-ch1'].attempts)).toEqual(['1'])
    expect(p.tests['w1-ch1']).toMatchObject({ passed: false, best: 0 })
    expect(p.tests['w1-ch3']).toEqual({ attempts: {}, passed: true, best: 5 })
    expect(p.bosses[1].attempts).toEqual({}) // an attempt with no questions is dropped
    expect(p.days.played).toEqual({ '2026-12-01': { lessons: ['w1-ch1-l1'] }, '2026-12-03': { lessons: [] } })
    expect(p.notices).toEqual([{ id: 'm', text: 'ok', dismissed: true }])
  })

  it('a store over corrupted storage loads, reads and acts without throwing', () => {
    const m = new Map([[STORAGE_KEY, JSON.stringify(corrupt())]])
    const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) }
    const s = createStore(storage, { now: () => new Date(2026, 11, 5, 10).getTime() })
    expect(() => {
      s.settle()
      levelStatus(s.get(), 'w1-ch1')
      view(s.get())
      todayGoal(s.get(), '2026-12-01')
      s.completeLesson('w1-ch1-l2')
      s.startTest('level', 'w1-ch1')
      s.startTest('boss', 1)
      s.viewCall('w1-ch1', 1)
      merge(parseSaved(JSON.stringify(corrupt())), s.get())
    }).not.toThrow()
  })

  it('drops attempts with no questions or a question drawn twice', () => {
    const draw = [{ id: 'a', order: [0, 1] }, { id: 'b', order: [1, 0] }]
    const a = (n, over) => ({ n, seed: 's', createdAt: n, draw, answers: {}, startedAt: {}, ...over })
    const p = parseSaved(JSON.stringify({
      ...defaultState(),
      tests: { L: { attempts: { 1: a(1, { draw: [] }), 2: a(2, { draw: [draw[0], draw[0]] }), 3: a(3, { draw: [], finished: { score: 0, passed: false, at: 1 } }), 4: a(4) }, passed: false, best: 0 } },
    }))
    expect(Object.keys(p.tests.L.attempts)).toEqual(['4'])
  })

  it('keeps only answers, start times and a hint for questions in the draw', () => {
    const draw = [{ id: 'a', order: [0, 1, 2] }, { id: 'b', order: [2, 1, 0] }]
    const p = parseSaved(JSON.stringify({
      ...defaultState(),
      tests: { L: { attempts: { 1: { n: 1, seed: 's', createdAt: 1, draw, answers: { a: 1, z: 0 }, startedAt: { b: 5, z: 6 }, hint: { questionId: 'z', crossed: [0] } }, 2: { n: 2, seed: 's', createdAt: 2, draw, answers: {}, startedAt: {}, hint: { questionId: 'a', crossed: [2, 2, 0] } } }, passed: false, best: 0 } },
    }))
    expect(p.tests.L.attempts[1]).toMatchObject({ answers: { a: 1 }, startedAt: { b: 5 } })
    expect(p.tests.L.attempts[1].hint).toBeUndefined()
    expect(p.tests.L.attempts[2].hint).toEqual({ questionId: 'a', crossed: [0, 2] })
  })

  it('keeps one ledger entry per id', () => {
    const p = parseSaved(JSON.stringify({ ...defaultState(), ledger: [entry('buy:hint:1', -15000, 1), entry('buy:hint:1', -15000, 1), entry('lesson:x', 1000, 0), entry('lesson:x', 9000, 5)] }))
    expect(p.ledger).toEqual([entry('lesson:x', 1000, 0), entry('buy:hint:1', -15000, 1)])
  })

  it('keeps only real calendar days as day keys', () => {
    const bad = ['0000-00-00', '2026-13-45', '2026-02-31', '9999-99-99', '2026-12-1', 20261201, '2026-12-01T00:00']
    const p = parseSaved(JSON.stringify({
      ...defaultState(),
      days: { firstDay: bad[0], lastPlayed: bad[1], settledThrough: bad[2], coveredThrough: bad[3], streak: 2, played: Object.fromEntries([...bad.map((d) => [d, { lessons: ['x'] }]), ['2028-02-29', { lessons: ['y', 'y'] }]]) },
    }))
    expect(p.days).toEqual({ firstDay: null, lastPlayed: null, settledThrough: null, coveredThrough: null, streak: 2, played: { '2028-02-29': { lessons: ['y'] } } })
    expect(parseSaved(JSON.stringify({ ...defaultState(), days: { ...defaultState().days, firstDay: '2026-12-01' } })).days.firstDay).toBe('2026-12-01')
  })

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
