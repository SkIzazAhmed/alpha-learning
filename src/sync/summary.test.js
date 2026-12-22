import { describe, it, expect } from 'vitest'
import { LEVELS } from '@/content/worlds/index.js'
import { createStore } from '@/progress/store.js'
import { summaryOf } from './summary.js'

const TODAY = '2026-12-22'
const [L1, L2, L3] = LEVELS

const fresh = () => {
  const m = new Map()
  return createStore({
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }).get()
}
const lessonsDone = (...levels) => Object.fromEntries(levels.map((l) => [l.lessons[0].id, true]))
const passed = (...ids) => Object.fromEntries(ids.map((id) => [id, { attempts: {}, passed: true, best: 5 }]))
const withDays = (days) => ({ ...fresh(), days: { ...fresh().days, ...days } })

describe('summaryOf', () => {
  it('summarises a fresh state', () => {
    expect(summaryOf(fresh(), TODAY)).toEqual({
      fund: 10000,
      streak: 0,
      levelsPassed: [],
      furthest: null,
      lastPlayed: null,
      playedDays: [],
    })
  })

  it('takes the fund from the ledger', () => {
    const state = fresh()
    const ledger = [...state.ledger, { id: 'x', kind: 'lesson', amount: 250, seq: 99 }]
    expect(summaryOf({ ...state, ledger }, TODAY).fund).toBe(10250)
  })

  it('names a later level with a lesson done over an earlier passed one', () => {
    const state = { ...fresh(), tests: passed(L1.id), lessons: lessonsDone(L2) }
    const summary = summaryOf(state, TODAY)
    expect(summary.levelsPassed).toEqual([L1.id])
    expect(summary.furthest).toBe(L2.id)
  })

  it('names a later passed level over an earlier one with a lesson done', () => {
    const state = { ...fresh(), tests: passed(L3.id), lessons: lessonsDone(L1) }
    expect(summaryOf(state, TODAY).furthest).toBe(L3.id)
  })

  it('names the level with a lesson done when nothing is passed', () => {
    const state = { ...fresh(), lessons: lessonsDone(L1) }
    expect(summaryOf(state, TODAY).furthest).toBe(L1.id)
  })

  it('names the latest level in content order with a lesson done', () => {
    const state = { ...fresh(), lessons: lessonsDone(L3, L2) }
    expect(summaryOf(state, TODAY).furthest).toBe(L3.id)
  })

  it('does not count a failed test as progress', () => {
    const state = { ...fresh(), lessons: lessonsDone(L1), tests: { [L2.id]: { attempts: {}, passed: false, best: 1 } } }
    expect(summaryOf(state, TODAY).furthest).toBe(L1.id)
  })

  it('lists passed levels in content order, skipping failed tests', () => {
    const tests = { ...passed(L3.id, L1.id), [L2.id]: { attempts: {}, passed: false, best: 1 } }
    const summary = summaryOf({ ...fresh(), tests }, TODAY)
    expect(summary.levelsPassed).toEqual([L1.id, L3.id])
    expect(summary.furthest).toBe(L3.id)
  })

  it("adds a cleared boss after its world's levels", () => {
    const state = { ...fresh(), tests: passed(L1.id, L2.id, L3.id), bosses: passed('1') }
    const summary = summaryOf(state, TODAY)
    expect(summary.levelsPassed).toEqual([L1.id, L2.id, L3.id, 'boss:1'])
    expect(summary.furthest).toBe(L3.id)
  })

  it('sorts played days and leaves out days after today', () => {
    const played = { '2026-12-23': { lessons: [] }, [TODAY]: { lessons: [] }, '2026-12-20': { lessons: [] } }
    const state = withDays({ played, lastPlayed: TODAY, coveredThrough: TODAY, streak: 1 })
    const summary = summaryOf(state, TODAY)
    expect(summary.playedDays).toEqual(['2026-12-20', TODAY])
    expect(summary.lastPlayed).toBe(TODAY)
  })

  it('keeps the streak while it is covered through yesterday or later', () => {
    expect(summaryOf(withDays({ streak: 4, coveredThrough: '2026-12-21' }), TODAY).streak).toBe(4)
    expect(summaryOf(withDays({ streak: 4, coveredThrough: TODAY }), TODAY).streak).toBe(4)
  })

  it('reports no streak once it has lapsed, before it is settled', () => {
    expect(summaryOf(withDays({ streak: 4, coveredThrough: '2026-12-20' }), TODAY).streak).toBe(0)
  })
})
