import { describe, it, expect, vi } from 'vitest'
import { createProgress, xpOf, isStationDone, nextStation, stationProgress } from './progress.js'
import { STATIONS, TOTAL_XP } from '@/content/stations.js'

const KEY = 'alphaLearn.v1'
function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}
function throwingStorage() {
  const boom = () => { throw new Error('denied') }
  return { getItem: boom, setItem: boom, removeItem: boom }
}
function storageWith(key, value) {
  const s = memoryStorage()
  s.setItem(key, value)
  return s
}

describe('progress store', () => {
  it('awards the challenge once', () => {
    const p = createProgress(memoryStorage())
    p.award('metrics', 20); p.award('metrics', 20)
    expect(xpOf(p.get())).toBe(20)
  })
  it('ignores unknown stations', () => {
    const p = createProgress(memoryStorage())
    p.award('nope', 20); p.answer('nope', 0, 1)
    expect(p.get().awards).toEqual({})
    expect(p.get().answers).toEqual({})
  })
  it('keeps only the first answer and pays 10 only if right', () => {
    const p = createProgress(memoryStorage())
    p.award('metrics', 20)
    p.answer('metrics', 0, 1); p.answer('metrics', 0, 3)
    expect(p.get().answers.metrics[0]).toBe(1)
    expect(xpOf(p.get())).toBe(30)
    const q = createProgress(memoryStorage())
    q.answer('metrics', 0, 3); q.answer('metrics', 0, 1)
    expect(xpOf(q.get())).toBe(0)
  })
  it('a full station is worth 50 and everything is TOTAL_XP', () => {
    const p = createProgress(memoryStorage())
    for (const s of STATIONS) {
      p.award(s.id, 20)
      s.quiz.forEach((q, i) => p.answer(s.id, i, q.answer))
    }
    expect(xpOf(p.get())).toBe(TOTAL_XP)
    expect(STATIONS.every((s) => isStationDone(p.get(), s))).toBe(true)
  })
  it('station is not done with a wrong answer or no award', () => {
    const p = createProgress(memoryStorage())
    const s = STATIONS[1]
    s.quiz.forEach((q, i) => p.answer(s.id, i, q.answer))
    expect(isStationDone(p.get(), s)).toBe(false)
    p.award(s.id, 20)
    expect(isStationDone(p.get(), s)).toBe(true)
    const w = createProgress(memoryStorage())
    w.award(s.id, 20)
    s.quiz.forEach((q, i) => w.answer(s.id, i, (q.answer + 1) % q.options.length))
    expect(isStationDone(w.get(), s)).toBe(false)
  })
  it('a wrong first answer fixed by a right retry finishes the station but earns no quiz XP', () => {
    const st = createProgress(memoryStorage())
    const s = STATIONS[1]
    st.award(s.id, 20)
    s.quiz.forEach((q, i) => st.answer(s.id, i, (q.answer + 1) % q.options.length))
    s.quiz.forEach((q, i) => st.answer(s.id, i, q.answer))
    expect(st.get().answers[s.id]).toEqual(Object.fromEntries(s.quiz.map((q, i) => [i, (q.answer + 1) % q.options.length])))
    expect(st.get().solved[s.id]).toEqual({ 0: true, 1: true, 2: true })
    expect(isStationDone(st.get(), s)).toBe(true)
    expect(xpOf(st.get())).toBe(20)
    expect(nextStation(st.get()).id).toBe('start')
  })
  it('a right first answer is solved too, and bad picks are ignored', () => {
    const st = createProgress(memoryStorage())
    const q = STATIONS[0].quiz[0]
    st.answer('start', 0, q.answer)
    expect(st.get().solved.start).toEqual({ 0: true })
    st.answer('start', 9, 0); st.answer('start', 1, 99); st.answer('start', 1, 'x')
    expect(st.get().answers.start).toEqual({ 0: q.answer })
    expect(st.get().solved.start).toEqual({ 0: true })
  })
  it('drops malformed solved entries on load', () => {
    const save = { version: 2, solved: { start: { 0: true, 1: 'yes', 7: true, x: true }, ghost: { 0: true }, metrics: 5 } }
    expect(createProgress(storageWith(KEY, JSON.stringify(save))).get().solved).toEqual({ start: { 0: true } })
    expect(createProgress(storageWith(KEY, '{"version":2}')).get().solved).toEqual({})
  })
  it('nextStation is first unfinished, else the last', () => {
    const p = createProgress(memoryStorage())
    expect(nextStation(p.get()).id).toBe('start')
    const finish = (s) => { p.award(s.id, 20); s.quiz.forEach((q, i) => p.answer(s.id, i, q.answer)) }
    finish(STATIONS[0])
    expect(nextStation(p.get()).id).toBe(STATIONS[1].id)
    STATIONS.forEach(finish)
    expect(nextStation(p.get()).id).toBe(STATIONS[STATIONS.length - 1].id)
  })
  it('works in memory when storage throws', () => {
    const p = createProgress(throwingStorage())
    expect(() => p.award('start', 20)).not.toThrow()
    expect(xpOf(p.get())).toBe(20)
  })
  it('ignores corrupt, non-object or other-version saves', () => {
    expect(createProgress(storageWith(KEY, '{oops')).get().awards).toEqual({})
    expect(createProgress(storageWith(KEY, '[1,2]')).get().version).toBe(2)
    expect(createProgress(storageWith(KEY, 'null')).get().version).toBe(2)
    const old = createProgress(storageWith(KEY, '{"version":1,"xp":999}')).get()
    expect(old.version).toBe(2)
    expect(xpOf(old)).toBe(0)
  })
  it('survives hand-edited per-station answers', () => {
    const p = createProgress(storageWith(KEY, '{"version":2,"answers":{"start":"abc","metrics":5}}'))
    expect(() => xpOf(p.get())).not.toThrow()
    expect(xpOf(p.get())).toBe(0)
    expect(nextStation(p.get()).id).toBe('start')
    expect(() => p.answer('start', 0, 1)).not.toThrow()
    expect(p.get().answers.start).toEqual({ 0: 1 })
  })
  it('drops malformed answer entries but keeps valid ones', () => {
    const save = { version: 2, answers: { start: { 0: 1, 1: 99, x: 0, 7: 1, 2: 'a' }, ghost: { 0: 1 } } }
    const a = createProgress(storageWith(KEY, JSON.stringify(save))).get().answers
    expect(a).toEqual({ start: { 0: 1 } })
  })
  it('ignores bad award values', () => {
    const p = createProgress(storageWith(KEY, '{"version":2,"awards":{"start":99999,"metrics":null}}'))
    expect(xpOf(p.get())).toBe(0)
    expect(p.get().awards).toEqual({})
  })
  it('does not overwrite a bad save until the next change', () => {
    const s = storageWith(KEY, '{oops')
    const p = createProgress(s)
    expect(s.getItem(KEY)).toBe('{oops')
    p.award('start', 20)
    expect(JSON.parse(s.getItem(KEY)).awards).toEqual({ start: 20 })
  })
  it('persists and reloads', () => {
    const s = memoryStorage()
    const p = createProgress(s)
    p.setTheme('market'); p.award('start', 20); p.answer('start', 0, 2)
    const q = createProgress(s).get()
    expect(q.theme).toBe('market')
    expect(q.awards.start).toBe(20)
    expect(q.answers.start[0]).toBe(2)
  })
  it('reset clears progress but keeps the theme', () => {
    const s = memoryStorage()
    const p = createProgress(s)
    p.setTheme('market'); p.award('start', 20)
    p.reset()
    expect(p.get().theme).toBe('market')
    expect(p.get().awards).toEqual({})
    expect(createProgress(s).get().theme).toBe('market')
  })
  it('notifies subscribers with new state objects, until unsubscribed', () => {
    const p = createProgress(memoryStorage())
    const fn = vi.fn()
    const before = p.get()
    const off = p.subscribe(fn)
    p.award('start', 20)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn.mock.calls[0][0]).toBe(p.get())
    expect(p.get()).not.toBe(before)
    expect(before.awards).toEqual({})
    off(); p.setTheme('x')
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('stationProgress', () => {
  const s = STATIONS[2]
  const wrong = (q) => (q.answer + 1) % q.options.length
  it('reports an untouched station', () => {
    const p = createProgress(memoryStorage())
    expect(stationProgress(p.get(), s)).toEqual({
      firstPick: [null, null, null],
      earned: 0, max: 50, right: 0, solved: [false, false, false], quizSolved: 0, quizTotal: 3,
      tasksDone: 0, tasksTotal: 4, challengeDone: false, done: false,
    })
  })
  it('counts first-right answers for XP and any right pick for tasks', () => {
    const p = createProgress(memoryStorage())
    p.award(s.id, 20)
    p.answer(s.id, 0, s.quiz[0].answer)
    p.answer(s.id, 1, wrong(s.quiz[1])); p.answer(s.id, 1, s.quiz[1].answer)
    p.answer(s.id, 2, wrong(s.quiz[2]))
    expect(stationProgress(p.get(), s)).toEqual({
      firstPick: [s.quiz[0].answer, wrong(s.quiz[1]), wrong(s.quiz[2])],
      earned: 30, max: 50, right: 1, solved: [true, true, false], quizSolved: 2, quizTotal: 3,
      tasksDone: 3, tasksTotal: 4, challengeDone: true, done: false,
    })
  })
  it('treats an old save with a right first answer but no solved map as solved', () => {
    const save = { version: 2, awards: { [s.id]: 20 }, answers: { [s.id]: Object.fromEntries(s.quiz.map((q, i) => [i, q.answer])) } }
    const st = createProgress(storageWith(KEY, JSON.stringify(save))).get()
    expect(stationProgress(st, s).done).toBe(true)
    expect(stationProgress(st, s).earned).toBe(50)
  })
})

describe('two tabs', () => {
  it('merges what another tab saved instead of overwriting it', () => {
    const shared = memoryStorage()
    const a = createProgress(shared)
    const b = createProgress(shared)
    a.award('start', 20)
    a.answer('start', 0, 1)
    b.award('metrics', 20)
    b.setTheme('market')
    const saved = JSON.parse(shared.getItem(KEY))
    expect(saved.awards).toEqual({ start: 20, metrics: 20 })
    expect(saved.answers.start).toEqual({ 0: 1 })
    expect(saved.theme).toBe('market')
    expect(b.get().awards).toEqual({ start: 20, metrics: 20 })
  })
  it('keeps the earliest first answer and unions solved flags', () => {
    const shared = memoryStorage()
    const a = createProgress(shared)
    const b = createProgress(shared)
    const q = STATIONS[0].quiz[0]
    const wrong = (q.answer + 1) % q.options.length
    a.answer('start', 0, wrong)
    b.answer('start', 0, q.answer)
    const saved = JSON.parse(shared.getItem(KEY))
    expect(saved.answers.start[0]).toBe(wrong)
    expect(saved.solved.start).toEqual({ 0: true })
    expect(xpOf(b.get())).toBe(0)
  })
  it('the committing tab chooses the theme', () => {
    const shared = memoryStorage()
    const a = createProgress(shared)
    const b = createProgress(shared)
    a.setTheme('scope')
    b.setTheme('stickers')
    expect(JSON.parse(shared.getItem(KEY)).theme).toBe('stickers')
  })
  it('reset is not undone by the merge', () => {
    const shared = memoryStorage()
    const a = createProgress(shared)
    a.setTheme('market'); a.award('start', 20)
    a.reset()
    expect(JSON.parse(shared.getItem(KEY)).awards).toEqual({})
    expect(a.get().awards).toEqual({})
  })
  it('merges in memory when reading works but writing throws', () => {
    const m = memoryStorage()
    m.setItem(KEY, JSON.stringify({ version: 2, theme: 'scope', awards: { start: 20 }, answers: {}, solved: {} }))
    const readOnly = { getItem: m.getItem, setItem: () => { throw new Error('quota') }, removeItem: m.removeItem }
    const p = createProgress(readOnly)
    m.setItem(KEY, JSON.stringify({ version: 2, theme: 'scope', awards: { start: 20, turnover: 20 }, answers: {}, solved: {} }))
    expect(() => p.award('metrics', 20)).not.toThrow()
    expect(p.get().awards).toEqual({ start: 20, turnover: 20, metrics: 20 })
  })
  it('reloads when another tab writes the key, while subscribed', () => {
    const shared = memoryStorage()
    const a = createProgress(shared)
    const b = createProgress(shared)
    const fn = vi.fn()
    const off = a.subscribe(fn)
    b.award('drawdowns', 20)
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }))
    expect(fn).not.toHaveBeenCalled()
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
    expect(fn).toHaveBeenCalledTimes(1)
    expect(a.get().awards).toEqual({ drawdowns: 20 })
    off()
    b.award('start', 20)
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
