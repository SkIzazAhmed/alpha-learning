import { describe, it, expect } from 'vitest'
import { drawQuestions } from './draw.js'
import { PASS, scoreAttempt, passed, NUDGE_AT, CALL_HINT_AT, hintsAt } from './tests.js'

const bank = Array.from({ length: 15 }, (_, i) => ({ id: `q${i}`, options: ['a', 'b', 'c', 'd'], answer: i % 4 }))

describe('pass marks', () => {
  it('holds the agreed sizes', () => {
    expect(PASS).toEqual({ level: { n: 5, need: 4 }, boss: { n: 10, need: 8 } })
  })

  it('passed() checks the threshold per kind', () => {
    expect(passed('level', 4)).toBe(true)
    expect(passed('level', 3)).toBe(false)
    expect(passed('boss', 8)).toBe(true)
    expect(passed('boss', 7)).toBe(false)
  })

  it('passed() rejects an unknown kind', () => {
    expect(() => passed('quiz', 3)).toThrow()
  })
})

describe('scoreAttempt', () => {
  it('counts right answers keyed by original option index, whatever the shuffle', () => {
    const draw = drawQuestions(bank, 5, 3)
    const all = Object.fromEntries(draw.map((d) => [d.id, bank.find((q) => q.id === d.id).answer]))
    expect(scoreAttempt(bank, draw, all)).toBe(5)
    const wrongOne = { ...all, [draw[0].id]: (all[draw[0].id] + 1) % 4 }
    expect(scoreAttempt(bank, draw, wrongOne)).toBe(4)
    expect(scoreAttempt(bank, draw, {})).toBe(0)
  })
})

describe('timer thresholds', () => {
  it('nudges at 45 s and hints at 30 s and 60 s', () => {
    expect(NUDGE_AT).toBe(45)
    expect(CALL_HINT_AT).toEqual([30, 60])
    expect(hintsAt(0)).toBe(0)
    expect(hintsAt(29)).toBe(0)
    expect(hintsAt(30)).toBe(1)
    expect(hintsAt(59)).toBe(1)
    expect(hintsAt(60)).toBe(2)
    expect(hintsAt(500)).toBe(2)
  })
})
