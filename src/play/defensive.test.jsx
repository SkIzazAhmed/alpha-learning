import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createStore } from '@/progress/store.js'
import { levelById } from '@/content/worlds/index.js'
import TestPlayer from './TestPlayer.jsx'

// The store cleans what it reads, but the test player must not crash on an attempt that
// slipped past it: here the player is handed such a state directly, with no store between.

let current
vi.mock('@/progress/StoreProvider.jsx', () => ({ useStore: () => current }))
vi.mock('./sound.js', () => ({ playBlip: vi.fn() }))

const L1 = 'w1-ch1'
const bank = levelById(L1).bank
const now = () => new Date(2026, 11, 1, 10).getTime()

function memoryStorage() {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) }
}

// A state with chapter 1's lessons done, holding the given unfinished attempt as is.
function showWith(attempt) {
  const real = createStore(memoryStorage(), { now })
  for (const lesson of levelById(L1).lessons) real.completeLesson(lesson.id)
  const state = { ...real.get(), tests: { [L1]: { attempts: { 1: { n: 1, seed: 's', createdAt: 1, answers: {}, startedAt: {}, ...attempt } }, passed: false, best: 0 } } }
  const noop = () => null
  current = { state, store: { get: () => state, now, today: () => '2026-12-01', startTest: noop, answerTest: noop, markQuestionShown: noop, useHint: noop, finishTest: noop } }
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TestPlayer kind="level" id={L1} />
    </MemoryRouter>,
  )
}

const drawOf = (...qs) => qs.map((q) => ({ id: q.id, order: q.options.map((_, i) => i) }))

let errors
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  errors.mockRestore()
})

describe('TestPlayer with an attempt the store did not clean', () => {
  it('an empty draw offers new questions instead of crashing', () => {
    showWith({ draw: [] })
    expect(screen.getByRole('button', { name: 'Draw new questions' })).toBeInTheDocument()
    expect(errors).not.toHaveBeenCalled()
  })

  it('a question drawn twice renders without duplicate keys', () => {
    showWith({ draw: drawOf(bank[0], bank[0], bank[1]) })
    expect(screen.getByRole('heading', { level: 1, name: bank[0].q })).toBeInTheDocument()
    expect(errors).not.toHaveBeenCalled()
  })

  it('an answer that is not an option leaves the question open', () => {
    const q = bank[0]
    showWith({ draw: drawOf(q, bank[1]), answers: { [q.id]: 99 } })
    expect(screen.getByRole('heading', { level: 1, name: q.q })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: q.options[q.answer] })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Next question' })).toBeNull()
  })

  it('a hint that crossed out the right answer still lets it be picked', () => {
    const q = bank[0]
    showWith({ draw: drawOf(q, bank[1]), hint: { questionId: q.id, crossed: [q.answer] } })
    expect(screen.getByRole('button', { name: q.options[q.answer] })).toBeEnabled()
  })
})
