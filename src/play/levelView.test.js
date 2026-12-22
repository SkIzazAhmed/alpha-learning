import { describe, it, expect } from 'vitest'
import { createStore } from '@/progress/store.js'
import { levelById, bossByWorld, worldById } from '@/content/worlds/index.js'
import { nextStep, shortSpan, hasSim, bossLine, worldDetail, dayCount } from './levelView.js'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

const now = () => new Date(2026, 11, 1, 10).getTime()
const fresh = () => createStore(memoryStorage(), { now })

function finishLessons(s, id) {
  for (const lesson of levelById(id).lessons) s.completeLesson(lesson.id)
}
function answerCalls(s, id) {
  levelById(id).calls.forEach((_, i) => {
    s.viewCall(id, i + 1)
    s.answerCall(id, i + 1, true)
  })
}
function passTest(s, id) {
  const bank = levelById(id).bank
  const a = s.startTest('level', id)
  for (const d of a.draw) s.answerTest('level', id, d.id, bank.find((q) => q.id === d.id).answer)
  s.finishTest('level', id)
}
const passLevel = (s, id) => {
  finishLessons(s, id)
  answerCalls(s, id)
  passTest(s, id)
}

describe('nextStep follows the earning path', () => {
  it('starts at the first lesson of the first level', () => {
    expect(nextStep(fresh().get())).toEqual({ to: '/lesson/w1-ch1-l1', label: 'Continue: What an alpha is' })
  })

  it('goes to the next unfinished lesson of the same level', () => {
    const s = fresh()
    s.completeLesson('w1-ch1-l1')
    expect(nextStep(s.get()).to).toBe('/lesson/w1-ch1-l2')
  })

  it('after ch1’s lessons points at ch1’s first trade call, not ch2', () => {
    const s = fresh()
    finishLessons(s, 'w1-ch1')
    expect(nextStep(s.get())).toEqual({
      to: '/level/w1-ch1/call/1',
      label: 'Continue: Introduction to alpha design, trade call 1',
    })
  })

  it('after the first call points at the second', () => {
    const s = fresh()
    finishLessons(s, 'w1-ch1')
    s.viewCall('w1-ch1', 1)
    s.answerCall('w1-ch1', 1, false)
    expect(nextStep(s.get()).to).toBe('/level/w1-ch1/call/2')
  })

  it('after ch1’s calls points at ch1’s level test', () => {
    const s = fresh()
    finishLessons(s, 'w1-ch1')
    answerCalls(s, 'w1-ch1')
    expect(nextStep(s.get())).toEqual({
      to: '/level/w1-ch1/test',
      label: 'Continue: Introduction to alpha design level test',
    })
  })

  it('ch2 lessons done before ch1 is passed still send the player back to ch1', () => {
    const s = fresh()
    finishLessons(s, 'w1-ch1')
    finishLessons(s, 'w1-ch2')
    answerCalls(s, 'w1-ch1')
    expect(nextStep(s.get()).to).toBe('/level/w1-ch1/test')
  })

  it('once ch1 is passed goes to ch2’s first lesson', () => {
    const s = fresh()
    passLevel(s, 'w1-ch1')
    expect(nextStep(s.get()).to).toBe('/lesson/w1-ch2-l1')
  })

  it('lessons read before their level could earn: Continue goes back to the first unpaid one, not its calls', () => {
    const s = fresh()
    finishLessons(s, 'w1-ch2')
    finishLessons(s, 'w1-ch1')
    passTest(s, 'w1-ch1')
    expect(s.get().ledger.some((e) => e.id.includes('w1-ch2'))).toBe(false)
    const step = nextStep(s.get())
    expect(step.to).toBe('/lesson/w1-ch2-l1')
    expect(step.label).toMatch(new RegExp(`^Continue: ${levelById('w1-ch2').lessons[0].title} · replay to earn \\$[\\d,]+$`))
    s.completeLesson('w1-ch2-l1')
    expect(nextStep(s.get()).to).toBe('/lesson/w1-ch2-l2')
    for (const lesson of levelById('w1-ch2').lessons) s.completeLesson(lesson.id)
    expect(nextStep(s.get()).to).toBe('/level/w1-ch2/call/1')
  })

  it('a passed level with lessons still unpaid sends Continue back to them before the next level', () => {
    const s = fresh()
    finishLessons(s, 'w1-ch2')
    passLevel(s, 'w1-ch1')
    passTest(s, 'w1-ch2')
    expect(nextStep(s.get()).to).toBe('/lesson/w1-ch2-l1')
  })

  it('with every World 1 test passed goes to the boss, then says World 1 is cleared', () => {
    const s = fresh()
    for (const id of ['w1-ch1', 'w1-ch2', 'w1-ch3']) passLevel(s, id)
    expect(nextStep(s.get())).toEqual({ to: '/world/1/boss', label: 'Continue: World 1 boss round' })
    const bank = bossByWorld(1).bank
    const a = s.startTest('boss', 1)
    for (const d of a.draw) s.answerTest('boss', 1, d.id, bank.find((q) => q.id === d.id).answer)
    s.finishTest('boss', 1)
    expect(nextStep(s.get())).toEqual({ to: '/world/1', label: 'World 1 cleared' })
  })
})

describe('shared map wording', () => {
  it('shortSpan names one chapter or a range', () => {
    expect(shortSpan({ chapters: [4] })).toBe('Ch 4')
    expect(shortSpan({ chapters: [1, 2, 3] })).toBe('Ch 1–3')
  })

  it('hasSim is true only for a level with a sim activity', () => {
    const level = (types) => ({ lessons: [{ activities: types.map((type) => ({ type })) }] })
    expect(hasSim(level(['mcq', 'sim']))).toBe(true)
    expect(hasSim(level(['mcq', 'order']))).toBe(false)
  })

  it('bossLine states the questions, the pass mark and the pay', () => {
    expect(bossLine(worldById(1))).toBe('10 mixed questions, 8 right to clear · pays $75,000')
  })

  it('worldDetail says coming soon, levels passed or boss beaten', () => {
    expect(worldDetail(undefined)).toBe('Coming soon')
    expect(worldDetail({ passed: 1, total: 3, cleared: false })).toBe('1 of 3 levels passed')
    expect(worldDetail({ passed: 3, total: 3, cleared: true })).toBe('boss beaten')
  })

  it('dayCount says day or days', () => {
    expect(dayCount(1)).toBe('1 day')
    expect(dayCount(0)).toBe('0 days')
    expect(dayCount(5)).toBe('5 days')
  })
})
