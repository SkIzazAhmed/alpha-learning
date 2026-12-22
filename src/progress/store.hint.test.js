import { describe, it, expect, vi } from 'vitest'
import { createStore, STORAGE_KEY, inventory } from './store.js'

// Ruling R12: the shop hint always leaves the right option and at least one wrong one.
// Chapter 1's bank is rewritten here so questions alternate 2, 3 and 4 options.
vi.mock('@/content/worlds/index.js', async (importOriginal) => {
  const real = await importOriginal()
  const sizes = [2, 3, 4]
  const ch1 = {
    ...real.LEVELS[0],
    bank: real.LEVELS[0].bank.map((q, i) => {
      const size = sizes[i % 3]
      const wrong = q.options.filter((_, k) => k !== q.answer).slice(0, size - 1)
      return { ...q, options: [q.options[q.answer], ...wrong], answer: 0 }
    }),
  }
  const LEVELS = [ch1, ...real.LEVELS.slice(1)]
  return { ...real, LEVELS, levelById: (id) => LEVELS.find((l) => l.id === id) }
})

const { levelById } = await import('@/content/worlds/index.js')

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

const L1 = 'w1-ch1'

function richStore(seed = 0) {
  const now = () => new Date(2026, 11, 1, 10).getTime() + seed * 1000
  const storage = memoryStorage()
  const state = { ...createStore(storage).get(), ledger: [{ id: 'seed', kind: 'seed', amount: 100000, seq: 0 }] }
  storage.setItem(STORAGE_KEY, JSON.stringify(state))
  const s = createStore(storage, { now })
  for (const lesson of levelById(L1).lessons) s.completeLesson(lesson.id)
  s.buy('hint')
  return s
}

describe('useHint leaves at least two options (R12)', () => {
  it('crosses out min(2, wrong - 1): none on 2 options (and keeps the hint), 1 on 3, 2 on 4', () => {
    const bank = levelById(L1).bank
    const sizeOf = (id) => bank.find((q) => q.id === id).options.length
    // Try attempts until one draw holds a 2-option and a 3-option question.
    let s
    let a
    for (let tries = 0; tries < 20; tries++) {
      s = richStore(tries)
      a = s.startTest('level', L1)
      const sizes = a.draw.map((d) => sizeOf(d.id))
      if (sizes.includes(2) && sizes.includes(3)) break
    }
    const two = a.draw.find((d) => sizeOf(d.id) === 2).id
    const three = a.draw.find((d) => sizeOf(d.id) === 3).id

    expect(s.useHint('level', L1, two)).toBe(null)
    expect(inventory(s.get()).hints).toBe(1) // not spent

    const crossed = s.useHint('level', L1, three)
    expect(crossed).toHaveLength(1)
    expect(crossed).not.toContain(0)
    expect(inventory(s.get()).hints).toBe(0)
  })

  it('still crosses out two on a 4-option question', () => {
    const bank = levelById(L1).bank
    let s
    let four
    for (let tries = 0; tries < 20 && !four; tries++) {
      s = richStore(tries)
      four = s.startTest('level', L1).draw.find((d) => bank.find((q) => q.id === d.id).options.length === 4)?.id
    }
    const crossed = s.useHint('level', L1, four)
    expect(crossed).toHaveLength(2)
    expect(crossed).not.toContain(0)
  })
})
