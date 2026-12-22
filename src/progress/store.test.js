import { describe, it, expect } from 'vitest'
import { createStore, STORAGE_KEY, fund, view, levelStatus, todayGoal, inventory, unpaidLessons, lessonReward } from './store.js'
import { levelById, bossByWorld } from '@/content/worlds/index.js'
import { makeCall } from '@/game/calls.js'
import { merge } from './state.js'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

// A clock the test moves by hand; starts 2026-12-01 10:00 local time.
function clock() {
  let t = new Date(2026, 11, 1, 10).getTime()
  return {
    now: () => t,
    add: (ms) => void (t += ms),
    days: (n) => void (t += n * 86400000),
  }
}

// A saved state whose ledger already holds the given entries.
function storageWithLedger(entries) {
  const s = memoryStorage()
  const state = { ...createStore(s).get(), ledger: entries }
  s.setItem(STORAGE_KEY, JSON.stringify(state))
  return s
}

const ids = (state) => state.ledger.map((e) => e.id)
const L1 = 'w1-ch1'
const L2 = 'w1-ch2'

function finishLessons(store, levelId) {
  for (const lesson of levelById(levelId).lessons) store.completeLesson(lesson.id)
}

function passTest(store, levelId) {
  const bank = levelById(levelId).bank
  const attempt = store.startTest('level', levelId)
  for (const d of attempt.draw) store.answerTest('level', levelId, d.id, bank.find((q) => q.id === d.id).answer)
  return store.finishTest('level', levelId)
}

function failTest(store, kind, id) {
  const bank = kind === 'level' ? levelById(id).bank : bossByWorld(id).bank
  const attempt = store.startTest(kind, id)
  for (const d of attempt.draw) {
    const q = bank.find((x) => x.id === d.id)
    store.answerTest(kind, id, d.id, (q.answer + 1) % q.options.length)
  }
  return store.finishTest(kind, id)
}

describe('store basics', () => {
  it('starts at version 1 with $10,000 and the notebook look', () => {
    const s = createStore(memoryStorage())
    expect(s.get()).toMatchObject({ version: 1, theme: 'notebook', looks: { notebook: true }, sound: false })
    expect(fund(s.get())).toBe(10000)
  })

  it('ignores saved data of another version', () => {
    const storage = memoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, theme: 'scope', awards: {} }))
    expect(createStore(storage).get()).toMatchObject({ version: 1, theme: 'notebook', ledger: [] })
  })

  it('a reset is not undone by another tab that saves its older progress', () => {
    const c = clock()
    const storage = memoryStorage()
    const a = createStore(storage, { now: c.now })
    const b = createStore(storage, { now: c.now })
    a.completeLesson('w1-ch1-l1')
    b.completeLesson('w1-ch1-l2') // b now holds both lessons in memory
    c.add(1000)
    a.reset()
    // b never saw the storage event: its next action must start from the reset, not union with it.
    b.completeLesson('w1-ch1-l3')
    expect(Object.keys(b.get().lessons)).toEqual(['w1-ch1-l3'])
    expect(ids(b.get()).some((id) => id.includes('w1-ch1-l1') || id.includes('w1-ch1-l2'))).toBe(false)
    expect(JSON.parse(storage.getItem(STORAGE_KEY)).lessons).toEqual({ 'w1-ch1-l3': true })
  })

  it('reset keeps theme, looks and sound and clears the rest', () => {
    const storage = storageWithLedger([{ id: 'seed', kind: 'seed', amount: 200000, seq: 0 }])
    const s = createStore(storage)
    s.buy('look:scope')
    s.setTheme('scope')
    s.setSound(true)
    s.completeLesson('w1-ch1-l1')
    s.reset()
    expect(s.get()).toMatchObject({ theme: 'scope', looks: { notebook: true, scope: true }, sound: true, ledger: [], lessons: {} })
    expect(createStore(storage).get().theme).toBe('scope')
  })

  it('notifies subscribers', () => {
    const s = createStore(memoryStorage())
    let calls = 0
    const off = s.subscribe(() => calls++)
    s.setSound(true)
    off()
    s.setSound(false)
    expect(calls).toBe(1)
  })
})

describe('lessons', () => {
  it('a lesson pays once, with its puzzle bonus', () => {
    const s = createStore(memoryStorage())
    s.completeLesson('w1-ch1-l1')
    s.completeLesson('w1-ch1-l1')
    expect(ids(s.get())).toEqual(['lesson:w1-ch1-l1', 'puzzle:w1-ch1-l1'])
    expect(fund(s.get())).toBe(10000 + 1000 + 1500)
  })

  it('a lesson with no order or match activity pays no puzzle', () => {
    const s = createStore(memoryStorage())
    s.completeLesson('w1-ch1-l2')
    expect(ids(s.get())).toEqual(['lesson:w1-ch1-l2'])
  })

  it('records completed activities', () => {
    const s = createStore(memoryStorage())
    s.completeActivity('w1-ch1-l1', 1)
    s.completeActivity('w1-ch1-l1', 9)
    expect(s.get().activities).toEqual({ 'w1-ch1-l1': { 1: true } })
  })

  it('a lesson finished while its level cannot earn is done, pays $0, and pays once when finished after unlock', () => {
    const s = createStore(memoryStorage())
    s.completeLesson('w1-ch2-l1')
    expect(s.get().lessons['w1-ch2-l1']).toBe(true)
    expect(fund(s.get())).toBe(10000)
    finishLessons(s, L1)
    passTest(s, L1)
    const before = fund(s.get())
    s.completeLesson('w1-ch2-l1')
    s.completeLesson('w1-ch2-l1')
    expect(fund(s.get()) - before).toBe(1000 + 1500)
  })

  it('lists lessons read before their level could earn as unpaid once it can, with what replaying pays', () => {
    const s = createStore(memoryStorage())
    finishLessons(s, 'w1-ch2')
    expect(unpaidLessons(s.get(), 'w1-ch2')).toEqual([])
    finishLessons(s, L1)
    passTest(s, L1)
    const ids2 = levelById('w1-ch2').lessons.map((l) => l.id)
    expect(unpaidLessons(s.get(), 'w1-ch2')).toEqual(ids2)
    const status = levelStatus(s.get(), 'w1-ch2')
    expect(status.unpaid).toEqual(ids2)
    expect(status.unpaidAmount).toBe(ids2.reduce((sum, id) => sum + lessonReward(id), 0))
    expect(lessonReward('w1-ch2-l1')).toBe(levelById('w1-ch2').lessons[0].activities.some((a) => ['order', 'match'].includes(a.type)) ? 2500 : 1000)
    s.completeLesson(ids2[0])
    expect(unpaidLessons(s.get(), 'w1-ch2')).toEqual(ids2.slice(1))
    expect(unpaidLessons(s.get(), L1)).toEqual([])
  })

  it('counts lessons toward the daily goal of 2', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    s.completeLesson('w1-ch1-l1')
    s.completeLesson('w1-ch1-l1')
    expect(todayGoal(s.get(), '2026-12-01')).toEqual({ done: 1, goal: 2, met: false })
    s.completeLesson('w1-ch1-l2')
    expect(todayGoal(s.get(), '2026-12-01')).toEqual({ done: 2, goal: 2, met: true })
    expect(todayGoal(s.get(), '2026-12-02').done).toBe(0)
  })
})

describe('days and running costs', () => {
  it('a clock years ahead settles in bounded steps, each with its own notice', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    s.completeLesson('w1-ch1-l2')
    c.days(3650)
    s.settle()
    const runs = () => ids(s.get()).filter((id) => id.startsWith('run:'))
    expect(runs().length).toBeGreaterThanOrEqual(399)
    expect(runs().length).toBeLessThanOrEqual(400)
    for (let i = 0; i < 20; i++) s.settle()
    expect(runs()).toHaveLength(3649)
    expect(new Set(runs()).size).toBe(3649)
    const noticeIds = s.get().notices.map((n) => n.id)
    expect(new Set(noticeIds).size).toBe(noticeIds.length)
    const count = noticeIds.length
    s.settle()
    expect(s.get().notices).toHaveLength(count)
  })

  it('never keeps two notices with the same id, and keeps only the latest 10 dismissed ones', () => {
    const storage = memoryStorage()
    const blank = createStore(storage).get()
    const notices = [
      ...Array.from({ length: 15 }, (_, i) => ({ id: `settle:old${i}`, text: `old ${i}`, dismissed: true })),
      { id: 'settle:open', text: 'open' },
      { id: 'settle:open', text: 'open again' },
      { id: 'settle:new', text: 'new' },
    ]
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...blank, notices }))
    const s = createStore(storage)
    expect(s.get().notices.filter((n) => n.id === 'settle:open')).toHaveLength(1)
    s.dismissNotice('settle:new')
    const kept = s.get().notices
    expect(kept.filter((n) => n.dismissed).map((n) => n.id)).toEqual([...Array.from({ length: 9 }, (_, i) => `settle:old${i + 6}`), 'settle:new'])
    expect(kept.filter((n) => !n.dismissed).map((n) => n.id)).toEqual(['settle:open'])
  })

  it('charges 2% per missed day, day by day, and notes it', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    s.completeLesson('w1-ch1-l2') // fund 11,000 on 12-01
    c.days(3)
    s.settle()
    expect(ids(s.get()).filter((id) => id.startsWith('run:'))).toEqual(['run:2026-12-02', 'run:2026-12-03'])
    expect(fund(s.get())).toBe(11000 - 220 - 216)
    expect(s.get().notices.at(-1).text).toMatch(/2 days/)
    expect(s.get().days.streak).toBe(0)
  })

  it('never charges before the first day played', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    s.settle()
    c.days(5)
    s.settle()
    expect(s.get().ledger).toEqual([])
  })

  it('clock jumps back: settle is a no-op and nothing is charged twice', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    s.completeLesson('w1-ch1-l2')
    c.days(4)
    s.settle()
    const after = s.get().ledger.length
    const days = {
      firstDay: '2026-12-01',
      lastPlayed: '2026-12-01',
      settledThrough: '2026-12-04',
      coveredThrough: '2026-12-01',
      streak: 0,
      playStreak: 1,
      played: { '2026-12-01': { lessons: ['w1-ch1-l2'] } },
    }
    expect(s.get().days).toEqual(days)
    c.days(-3)
    s.settle()
    expect(s.get().ledger.length).toBe(after)
    expect(s.get().days).toEqual(days)
    c.days(3)
    s.settle()
    s.settle()
    expect(s.get().ledger.length).toBe(after)
    expect(new Set(ids(s.get())).size).toBe(after)
    expect(s.get().days).toEqual(days)
  })

  // A game with lessons played on Dec 1, 2 and 3, on clock c.
  function threeDayStreak(c, storage = memoryStorage()) {
    const s = createStore(storage, { now: c.now })
    for (const [i, lesson] of ['w1-ch1-l1', 'w1-ch1-l2', 'w1-ch1-l3'].entries()) {
      if (i) c.days(1)
      s.completeLesson(lesson)
    }
    return s
  }
  const runIds = (s) => ids(s.get()).filter((id) => id.startsWith('run:'))

  it('a clock set ahead for one visit keeps the streak and charges nothing more', () => {
    const c = clock()
    const s = threeDayStreak(c)
    c.days(20)
    s.settle()
    const charged = runIds(s)
    expect(charged).toHaveLength(19)
    c.days(-20) // fixed: Dec 3 again
    s.completeLesson('w1-ch1-l1')
    expect(s.get().days).toMatchObject({ lastPlayed: '2026-12-03', coveredThrough: '2026-12-03', settledThrough: '2026-12-22', streak: 3 })
    c.days(1)
    s.settle()
    s.completeLesson('w1-ch1-l2')
    expect(s.get().days).toMatchObject({ lastPlayed: '2026-12-04', streak: 4 })
    expect(runIds(s)).toEqual(charged)
  })

  it('a play on a clock set ahead is re-anchored, and days charged then are never charged again', () => {
    const c = clock()
    const s = threeDayStreak(c)
    c.days(20)
    s.completeLesson('w1-ch1-l1') // played on the wrong date, Dec 23
    const charged = runIds(s)
    c.days(-19) // fixed: Dec 4
    s.completeLesson('w1-ch1-l2')
    expect(s.get().days).toMatchObject({ lastPlayed: '2026-12-04', coveredThrough: '2026-12-04', settledThrough: '2026-12-22', streak: 1 })
    c.days(1)
    s.completeLesson('w1-ch1-l3')
    expect(s.get().days.streak).toBe(2)
    expect(runIds(s)).toEqual(charged)
    const fundBefore = fund(s.get())
    c.days(22) // Dec 27: Dec 6 to 22 were charged already, only Dec 24 to 26 are new
    s.settle()
    // Dec 23 was played (on the wrong date), so it stays free.
    expect(runIds(s).slice(charged.length)).toEqual(['run:2026-12-24', 'run:2026-12-25', 'run:2026-12-26'])
    expect(new Set(runIds(s)).size).toBe(runIds(s).length)
    expect(s.get().days).toMatchObject({ streak: 0, settledThrough: '2026-12-26' })
    expect(s.get().notices.at(-1).text).toContain(`${runIds(s).length - charged.length} days missed`)
    expect(fund(s.get())).toBeLessThan(fundBefore)
  })

  it('days really missed around a wrong clock still end the streak, without a second charge', () => {
    const c = clock()
    const s = threeDayStreak(c)
    c.days(20)
    s.settle()
    const charged = runIds(s)
    const fundBefore = fund(s.get())
    c.days(-17) // Dec 6: Dec 4 and 5 were missed, and are charged already
    s.completeLesson('w1-ch1-l1')
    expect(s.get().days).toMatchObject({ lastPlayed: '2026-12-06', streak: 1 })
    expect(runIds(s)).toEqual(charged)
    expect(fund(s.get())).toBe(fundBefore)
  })

  it('a first ever play on a clock set ahead does not leave the first day in the future', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    c.days(20)
    s.completeLesson('w1-ch1-l1')
    c.days(-20)
    s.completeLesson('w1-ch1-l2')
    expect(s.get().days).toMatchObject({ firstDay: '2026-12-01', lastPlayed: '2026-12-01', streak: 1 })
    c.days(3)
    s.settle()
    expect(runIds(s)).toEqual(['run:2026-12-02', 'run:2026-12-03'])
  })

  it('a tab still holding the wrong dates does not lose the streak', () => {
    const c = clock()
    const storage = memoryStorage()
    const a = threeDayStreak(c, storage)
    c.days(20)
    const b = createStore(storage, { now: c.now })
    b.settle()
    c.days(-20)
    a.completeLesson('w1-ch1-l1')
    b.completeLesson('w1-ch1-l2')
    expect(b.get().days).toMatchObject({ lastPlayed: '2026-12-03', streak: 3 })
  })

  it('playing on a clock put back charges no played day and keeps the streak', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    const lessons = [...levelById(L1).lessons, ...levelById(L2).lessons].map((l) => l.id)
    for (let i = 0; i < 6; i++) {
      if (i) c.days(1)
      s.completeLesson(lessons[i])
    }
    c.days(-5) // Dec 1 again
    s.completeLesson(lessons[0])
    expect(s.get().days.settledThrough).toBe('2026-12-05')
    c.days(6) // Dec 7
    s.settle()
    s.completeLesson(lessons[1])
    expect(runIds(s)).toEqual([])
    expect(s.get().days).toMatchObject({ lastPlayed: '2026-12-07', streak: 7 })
  })

  it('a day played with only a test is not charged after a westward move that skips a day', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    finishLessons(s, L1) // Dec 1
    c.days(2)
    failTest(s, 'level', L1) // Dec 3: no lesson, still a played day
    expect(s.get().days.played['2026-12-03']).toEqual({ lessons: [] })
    c.days(-1) // west: Dec 2, a day not played before
    s.completeLesson('w1-ch1-l1')
    c.days(3) // Dec 5, with Dec 4 skipped
    s.completeLesson('w1-ch1-l1')
    expect(runIds(s)).toEqual(['run:2026-12-02', 'run:2026-12-04'])
    expect(s.get().days.settledThrough).toBe('2026-12-04')
  })

  it('freezes spent while the clock was ahead still cover the real days', () => {
    const c = clock()
    const s = createStore(storageWithLedger([{ id: 'seed', kind: 'seed', amount: 200000, seq: 0 }]), { now: c.now })
    s.completeLesson('w1-ch1-l1')
    expect([s.buy('freeze'), s.buy('freeze')]).toEqual([true, true])
    c.days(20)
    s.settle()
    c.days(-17) // Dec 4: Dec 2 and 3 were frozen
    s.completeLesson('w1-ch1-l2')
    expect(s.get().days.streak).toBe(2)
  })

  it('a reset in a stale tab keeps a look bought in another tab', () => {
    const storage = storageWithLedger([{ id: 'seed', kind: 'seed', amount: 200000, seq: 0 }])
    const a = createStore(storage)
    const b = createStore(storage)
    expect(a.buy('look:market')).toBe(true)
    b.reset() // b never saw the purchase
    expect(JSON.parse(storage.getItem(STORAGE_KEY)).looks).toEqual({ notebook: true, market: true })
    a.setSound(true)
    expect(a.get().looks).toEqual({ notebook: true, market: true })
    expect(createStore(storage).get()).toMatchObject({ looks: { market: true }, ledger: [] })
  })

  it('settles before recording a play, so the day played last is not skipped wrongly', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    s.completeLesson('w1-ch1-l1')
    c.days(2)
    s.completeLesson('w1-ch1-l2') // no settle() call in between
    expect(ids(s.get())).toContain('run:2026-12-02')
    expect(s.get().days).toMatchObject({ lastPlayed: '2026-12-03', streak: 1 })
  })

  it('a held freeze covers a missed day, is used up and keeps the streak', () => {
    const c = clock()
    const storage = storageWithLedger([{ id: 'seed', kind: 'seed', amount: 100000, seq: 0 }])
    const s = createStore(storage, { now: c.now })
    s.buy('freeze')
    s.completeLesson('w1-ch1-l2')
    c.days(1)
    s.completeLesson('w1-ch1-l1')
    expect(s.get().days.streak).toBe(2)
    c.days(2)
    s.completeLesson('w1-ch1-l3')
    expect(ids(s.get())).toContain('use:freeze:2026-12-03')
    expect(ids(s.get()).some((id) => id.startsWith('run:'))).toBe(false)
    expect(inventory(s.get()).freezes).toBe(0)
    expect(s.get().days.streak).toBe(3)
    expect(s.get().notices.at(-1).text).toMatch(/freeze/)
  })
})

describe('shop', () => {
  it('refuses a look at $99,999 and sells it at $100,000', () => {
    const storage = storageWithLedger([{ id: 'seed', kind: 'seed', amount: 89999, seq: 0 }])
    const s = createStore(storage)
    expect(s.buy('look:scope')).toBe(false)
    expect(s.get().looks.scope).toBeUndefined()
    s.completeLesson('w1-ch1-l2')
    expect(fund(s.get())).toBe(100999)
    expect(s.buy('look:scope')).toBe(true)
    expect(s.get().looks.scope).toBe(true)
    expect(fund(s.get())).toBe(999)
    expect(s.buy('look:scope')).toBe(false)
  })

  it('caps freezes at 2', () => {
    const s = createStore(storageWithLedger([{ id: 'seed', kind: 'seed', amount: 100000, seq: 0 }]))
    expect(s.buy('freeze')).toBe(true)
    expect(s.buy('freeze')).toBe(true)
    expect(s.buy('freeze')).toBe(false)
    expect(inventory(s.get()).freezes).toBe(2)
    expect(fund(s.get())).toBe(110000 - 40000)
  })

  it('refuses unknown items and setTheme for looks not owned', () => {
    const s = createStore(memoryStorage())
    expect(s.buy('look:notebook')).toBe(false)
    expect(s.buy('gold')).toBe(false)
    s.setTheme('market')
    expect(s.get().theme).toBe('notebook')
  })
})

describe('trade calls', () => {
  function openCalls(s) {
    finishLessons(s, L1)
  }

  it('saves seed and start time on first view, and reload keeps them', () => {
    const c = clock()
    const storage = memoryStorage()
    const s = createStore(storage, { now: c.now })
    openCalls(s)
    const first = s.viewCall(L1, 1)
    c.add(5000)
    expect(s.viewCall(L1, 1)).toMatchObject({ seed: first.seed, startedAt: first.startedAt })
    expect(createStore(storage, { now: c.now }).viewCall(L1, 1)).toMatchObject({ seed: first.seed, startedAt: first.startedAt })
  })

  it('locked calls cannot be viewed or answered', () => {
    const s = createStore(memoryStorage())
    expect(s.viewCall(L1, 1)).toBe(null)
    expect(s.answerCall(L1, 1, true)).toBe(null)
  })

  it('a wrong call costs; a second answer costs nothing and never pays', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    openCalls(s)
    const { seed } = s.viewCall(L1, 1)
    const call = makeCall(levelById(L1).calls[0], seed)
    const before = fund(s.get())
    const wrong = s.answerCall(L1, 1, !call.profit)
    expect(wrong).toMatchObject({ right: false, final: true, amount: -2500 })
    expect(fund(s.get())).toBe(before - 2500)
    const again = s.answerCall(L1, 1, call.profit)
    expect(again).toMatchObject({ right: true, final: false, amount: 0 })
    expect(fund(s.get())).toBe(before - 2500)
  })

  it('reloading never escapes a wrong call', () => {
    const storage = memoryStorage()
    const s = createStore(storage)
    openCalls(s)
    const { seed } = s.viewCall(L1, 1)
    const call = makeCall(levelById(L1).calls[0], seed)
    s.answerCall(L1, 1, !call.profit)
    const t = createStore(storage)
    expect(t.answerCall(L1, 1, call.profit)).toMatchObject({ final: false, amount: 0 })
    expect(t.viewCall(L1, 1).answer).toMatchObject({ right: false })
  })

  it('a right call pays less after each hint time', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    openCalls(s)
    const { seed } = s.viewCall(L1, 2)
    const call = makeCall(levelById(L1).calls[1], seed)
    c.add(31000)
    expect(s.answerCall(L1, 2, call.profit)).toMatchObject({ right: true, final: true, amount: 3000, hints: 1 })
    expect(ids(s.get())).toContain('call:w1-ch1:2')
  })

  it('a right call answered at 60 s or later pays half (×0.5), and just before 60 s pays ×0.75', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    openCalls(s)
    const right = (n) => makeCall(levelById(L1).calls[n - 1], s.viewCall(L1, n).seed).profit
    const profit1 = right(1)
    const profit2 = right(2)
    c.add(59999)
    expect(s.answerCall(L1, 1, profit1)).toMatchObject({ right: true, final: true, amount: 3000, hints: 1 })
    c.add(1)
    expect(s.answerCall(L1, 2, profit2)).toMatchObject({ right: true, final: true, amount: 2000, hints: 2 })
    expect(s.get().ledger.filter((e) => e.id.startsWith('call:')).map((e) => [e.id, e.amount])).toEqual([
      ['call:w1-ch1:1', 3000],
      ['call:w1-ch1:2', 2000],
    ])
  })

  it('practice answers use the seed given', () => {
    const s = createStore(memoryStorage())
    openCalls(s)
    const { seed } = s.viewCall(L1, 1)
    s.answerCall(L1, 1, true)
    const fresh = makeCall(levelById(L1).calls[0], 'practice-1')
    expect(s.answerCall(L1, 1, fresh.profit, { seed: 'practice-1' })).toMatchObject({ right: true, final: false })
    expect(s.viewCall(L1, 1).seed).toBe(seed)
  })

  it('a wrong call at $1,000 leaves $0', () => {
    const storage = memoryStorage()
    const s = createStore(storage)
    openCalls(s)
    const state = { ...s.get(), ledger: [...s.get().ledger, { id: 'x', kind: 'x', amount: -(fund(s.get()) - 1000), seq: 99 }] }
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    const t = createStore(storage)
    expect(fund(t.get())).toBe(1000)
    const { seed } = t.viewCall(L1, 1)
    const call = makeCall(levelById(L1).calls[0], seed)
    t.answerCall(L1, 1, !call.profit)
    expect(fund(t.get())).toBe(0)
  })

  it('an answer records the day as played', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    openCalls(s)
    c.days(1)
    s.viewCall(L1, 1)
    s.answerCall(L1, 1, true)
    expect(s.get().days.lastPlayed).toBe('2026-12-02')
  })
})

describe('level tests and boss', () => {
  // A saved unfinished attempt whose draw names a question the bank no longer has.
  function staleAttemptStorage({ n = 1, ledger = [] } = {}) {
    const storage = memoryStorage()
    const s = createStore(storage)
    finishLessons(s, L1)
    const bank = levelById(L1).bank
    const saved = s.get()
    const draw = bank.slice(0, 4).map((q) => ({ id: q.id, order: q.options.map((_, i) => i) }))
    draw.push({ id: 'w1-ch1-q99', order: [0, 1, 2] })
    const attempts = {}
    for (let k = 1; k < n; k++) attempts[k] = { n: k, seed: `old${k}`, createdAt: k, draw: draw.slice(0, 4).concat([{ id: bank[4 + k].id, order: [0, 1] }]), answers: {}, startedAt: {}, finished: { score: 0, passed: false, at: k } }
    attempts[n] = { n, seed: 'stale', createdAt: 100, draw, answers: { [bank[0].id]: bank[0].answer }, startedAt: {} }
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, ledger: [...saved.ledger, ...ledger], tests: { [L1]: { attempts, passed: false, best: 0 } } }))
    return storage
  }

  it('on load, drops an unfinished attempt that names a question no longer in the bank, and draws a fresh one free', () => {
    const s = createStore(staleAttemptStorage())
    expect(s.get().tests[L1].attempts[1]).toBeUndefined()
    const before = fund(s.get())
    const a = s.startTest('level', L1)
    expect(a.n).toBe(1)
    const bankIds = new Set(levelById(L1).bank.map((q) => q.id))
    expect(a.draw.every((d) => bankIds.has(d.id))).toBe(true)
    expect(fund(s.get())).toBe(before)
    expect(passTest(s, L1)).toMatchObject({ passed: true })
  })

  it('drops an unfinished attempt whose saved option order no longer fits its question', () => {
    const storage = memoryStorage()
    const s0 = createStore(storage)
    finishLessons(s0, L1)
    const q = levelById(L1).bank[0]
    const draw = [{ id: q.id, order: [...q.options.map((_, i) => i), q.options.length] }]
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...s0.get(), tests: { [L1]: { attempts: { 1: { n: 1, seed: 'x', createdAt: 1, draw, answers: {}, startedAt: {} } }, passed: false, best: 0 } } }))
    expect(createStore(storage).get().tests[L1].attempts[1]).toBeUndefined()
  })

  it('on load, drops answers that are not options of their question, and crossed-out options that are not wrong ones', () => {
    const storage = memoryStorage()
    const s0 = createStore(storage)
    finishLessons(s0, L1)
    const bank = levelById(L1).bank
    const draw = bank.slice(0, 5).map((q) => ({ id: q.id, order: q.options.map((_, i) => i) }))
    const [q0, q1, q2] = bank
    const wrong = q0.options.map((_, i) => i).find((i) => i !== q0.answer)
    const answers = { [q1.id]: 99, [q2.id]: q2.answer }
    const hint = { questionId: q0.id, crossed: [q0.answer, wrong, 42] }
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...s0.get(), tests: { [L1]: { attempts: { 1: { n: 1, seed: 'x', createdAt: 1, draw, answers, startedAt: {}, hint } }, passed: false, best: 0 } } }))
    const a = createStore(storage).get().tests[L1].attempts[1]
    expect(a.answers).toEqual({ [q2.id]: q2.answer })
    expect(a.hint).toEqual({ questionId: q0.id, crossed: [wrong] })
  })

  it('a dropped retake is not charged twice when it is drawn again', () => {
    const storage = staleAttemptStorage({ n: 2, ledger: [{ id: `retake:${L1}:2`, kind: 'retake', amount: -1000, seq: 99 }] })
    const s = createStore(storage)
    const before = fund(s.get())
    expect(s.startTest('level', L1).n).toBe(2)
    expect(fund(s.get())).toBe(before)
    expect(ids(s.get()).filter((id) => id.startsWith('retake:'))).toEqual([`retake:${L1}:2`])
  })

  it('a question removed while the page is open voids the attempt at the next action', () => {
    const s = createStore(memoryStorage())
    finishLessons(s, L1)
    const a = s.startTest('level', L1)
    const bank = levelById(L1).bank
    const i = bank.findIndex((q) => q.id === a.draw[0].id)
    const [removed] = bank.splice(i, 1)
    try {
      const b = s.startTest('level', L1)
      expect(b.draw.some((d) => d.id === removed.id)).toBe(false)
      expect(b.n).toBe(1)
    } finally {
      bank.splice(i, 0, removed)
    }
  })

  // Runs fn with the bank question at draw[0] of the open attempt taken out, then puts it back.
  function withoutQuestion(attempt, fn) {
    const bank = levelById(L1).bank
    const i = bank.findIndex((q) => q.id === attempt.draw[0].id)
    const [removed] = bank.splice(i, 1)
    try {
      return fn(removed)
    } finally {
      bank.splice(i, 0, removed)
    }
  }

  // A game with chapter 1's lessons done, money to spend and `hints` hints bought, on clock c.
  function hintStorage(hints, c) {
    const storage = storageWithLedger([{ id: 'seed', kind: 'seed', amount: 100000, seq: 0 }])
    const s = createStore(storage, { now: c.now })
    finishLessons(s, L1)
    for (let i = 0; i < hints; i++) s.buy('hint')
    return storage
  }

  it('a hint spent on an attempt voided by a content change goes back to the inventory, once', () => {
    const c = clock()
    const storage = hintStorage(1, c)
    const s = createStore(storage, { now: c.now })
    const a = s.startTest('level', L1)
    expect(s.useHint('level', L1, a.draw[1].id)).toHaveLength(2)
    expect(inventory(s.get()).hints).toBe(0)
    c.add(1000)
    withoutQuestion(a, () => {
      const b = s.startTest('level', L1)
      expect(b.seed).not.toBe(a.seed)
      expect(inventory(s.get()).hints).toBe(1)
      expect(ids(s.get()).filter((id) => id.startsWith('refund:'))).toEqual([`refund:hint:level:${L1}:1:${a.seed}`])
      expect(inventory(createStore(storage, { now: c.now }).get()).hints).toBe(1) // reloading refunds nothing more
      // The redrawn attempt has the same number, but its hint is paid for again.
      expect(s.useHint('level', L1, b.draw[0].id)).not.toBe(null)
      expect(inventory(s.get()).hints).toBe(0)
    })
  })

  it('a voided attempt with no hint used refunds nothing', () => {
    const c = clock()
    const s = createStore(hintStorage(1, c), { now: c.now })
    const a = s.startTest('level', L1)
    c.add(1000)
    withoutQuestion(a, () => {
      s.startTest('level', L1)
      expect(ids(s.get()).some((id) => id.startsWith('refund:'))).toBe(false)
      expect(inventory(s.get()).hints).toBe(1)
    })
  })

  it('two tabs voiding the same attempt refund its hint once', () => {
    const c = clock()
    const storage = hintStorage(1, c)
    const a = createStore(storage, { now: c.now })
    const first = a.startTest('level', L1)
    a.useHint('level', L1, first.draw[1].id)
    const b = createStore(storage, { now: c.now }) // has the same attempt, and never hears of a's saves
    c.add(1000)
    withoutQuestion(first, () => {
      a.startTest('level', L1)
      c.add(1000)
      b.setSound(true)
      const saved = createStore(storage, { now: c.now }).get()
      expect(saved.ledger.filter((e) => e.id.startsWith('refund:'))).toHaveLength(1)
      expect(inventory(saved).hints).toBe(1)
      expect(inventory(b.get()).hints).toBe(1)
    })
  })

  it('a stale tab’s voided attempt does not replace the one another tab drew in its place', () => {
    const c = clock()
    const storage = hintStorage(0, c)
    const a = createStore(storage, { now: c.now })
    const first = a.startTest('level', L1)
    const b = createStore(storage, { now: c.now })
    c.add(1000)
    withoutQuestion(first, () => {
      const fresh = a.startTest('level', L1)
      c.add(1000)
      b.setSound(true) // b still holds the voided attempt, created earlier than fresh
      expect(createStore(storage, { now: c.now }).get().tests[L1].attempts[1].seed).toBe(fresh.seed)
    })
  })

  it('a hint used before hint ids named the attempt’s seed is refunded once too', () => {
    const storage = staleAttemptStorage({ ledger: [{ id: 'buy:hint:7', kind: 'buy', amount: -15000, seq: 98 }, { id: `use:hint:level:${L1}:1`, kind: 'use', amount: 0, seq: 99 }] })
    const saved = JSON.parse(storage.getItem(STORAGE_KEY))
    saved.tests[L1].attempts[1].hint = { questionId: levelById(L1).bank[1].id, crossed: [] }
    storage.setItem(STORAGE_KEY, JSON.stringify(saved))
    const s = createStore(storage)
    expect(inventory(s.get()).hints).toBe(1)
    s.startTest('level', L1)
    expect(inventory(createStore(storage).get()).hints).toBe(1)
    expect(ids(s.get()).filter((id) => id.startsWith('refund:'))).toEqual([`refund:hint:level:${L1}:1:stale`])
  })

  it('a locked test cannot start', () => {
    const s = createStore(memoryStorage())
    expect(s.startTest('level', L1)).toBe(null)
    expect(s.startTest('boss', 1)).toBe(null)
  })

  it('draws 5, resumes the same attempt, and pays the pass once', () => {
    const s = createStore(memoryStorage())
    finishLessons(s, L1)
    const a = s.startTest('level', L1)
    expect(a.n).toBe(1)
    expect(a.draw).toHaveLength(5)
    expect(s.startTest('level', L1)).toEqual(a)
    const before = fund(s.get())
    expect(passTest(s, L1)).toMatchObject({ passed: true, score: 5 })
    expect(fund(s.get()) - before).toBe(6000)
    expect(levelStatus(s.get(), L1)).toMatchObject({ passed: true, best: 5 })
    passTest(s, L1)
    expect(fund(s.get()) - before).toBe(6000)
    expect(view(s.get()).testsPassed.has(L1)).toBe(true)
  })

  it('reload restores the in-progress attempt: draw, answers and question start times', () => {
    const c = clock()
    const storage = memoryStorage()
    const s = createStore(storage, { now: c.now })
    finishLessons(s, L1)
    const a = s.startTest('level', L1)
    s.markQuestionShown('level', L1, a.draw[0].id)
    c.add(9000)
    s.markQuestionShown('level', L1, a.draw[0].id)
    s.answerTest('level', L1, a.draw[0].id, 2)
    const back = createStore(storage, { now: c.now }).startTest('level', L1)
    expect(back.draw).toEqual(a.draw)
    expect(back.answers).toEqual({ [a.draw[0].id]: 2 })
    expect(back.startedAt[a.draw[0].id]).toBe(a.createdAt)
  })

  it('first attempt is free; a retake after a fail charges $1,000 once', () => {
    const s = createStore(memoryStorage())
    finishLessons(s, L1)
    const before = fund(s.get())
    failTest(s, 'level', L1)
    expect(fund(s.get())).toBe(before)
    const b = s.startTest('level', L1)
    s.startTest('level', L1)
    expect(b.n).toBe(2)
    expect(ids(s.get())).toContain('retake:w1-ch1:2')
    expect(fund(s.get())).toBe(before - 1000)
  })

  it('once passed, a practice attempt after a failed practice attempt charges nothing', () => {
    const s = createStore(memoryStorage())
    finishLessons(s, L1)
    passTest(s, L1)
    const before = fund(s.get())
    failTest(s, 'level', L1)
    expect(s.startTest('level', L1).n).toBe(3)
    expect(fund(s.get())).toBe(before)
    expect(ids(s.get()).filter((id) => id.startsWith('retake:'))).toEqual([])
  })

  it('a retake draw avoids the previous attempt’s questions', () => {
    const s = createStore(memoryStorage())
    finishLessons(s, L1)
    const first = s.startTest('level', L1).draw.map((d) => d.id)
    failTest(s, 'level', L1)
    const second = s.startTest('level', L1).draw.map((d) => d.id)
    expect(second.some((id) => first.includes(id))).toBe(false)
  })

  it('a retake at $500 takes the fund to $0 and the attempt starts', () => {
    const storage = memoryStorage()
    const s = createStore(storage)
    finishLessons(s, L1)
    failTest(s, 'level', L1)
    const state = { ...s.get(), ledger: [...s.get().ledger, { id: 'x', kind: 'x', amount: -(fund(s.get()) - 500), seq: 99 }] }
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    const t = createStore(storage)
    expect(fund(t.get())).toBe(500)
    expect(t.startTest('level', L1)).toMatchObject({ n: 2 })
    expect(fund(t.get())).toBe(0)
  })

  it('a hint crosses out two wrong options, once per attempt, and is used up', () => {
    const s = createStore(storageWithLedger([{ id: 'seed', kind: 'seed', amount: 100000, seq: 0 }]))
    finishLessons(s, L1)
    expect(s.useHint('level', L1, 'nope')).toBe(null)
    const a = s.startTest('level', L1)
    expect(s.useHint('level', L1, a.draw[0].id)).toBe(null) // none held
    s.buy('hint')
    s.buy('hint')
    const crossed = s.useHint('level', L1, a.draw[0].id)
    const q = levelById(L1).bank.find((x) => x.id === a.draw[0].id)
    expect(crossed).toHaveLength(2)
    expect(crossed).not.toContain(q.answer)
    expect(new Set(crossed).size).toBe(2)
    expect(s.useHint('level', L1, a.draw[0].id)).toEqual(crossed)
    expect(s.useHint('level', L1, a.draw[1].id)).toBe(null)
    expect(inventory(s.get()).hints).toBe(1)
    expect(ids(s.get())).toContain(`use:hint:level:w1-ch1:1:${a.seed}`)
  })

  it('the boss opens when every level test is passed, draws 10, retakes free, pays 75,000 once', () => {
    const s = createStore(memoryStorage())
    for (const id of ['w1-ch1', 'w1-ch2', 'w1-ch3']) {
      finishLessons(s, id)
      passTest(s, id)
    }
    expect(s.startTest('boss', 1).draw).toHaveLength(10)
    const before = fund(s.get())
    failTest(s, 'boss', 1)
    const bank = bossByWorld(1).bank
    const a = s.startTest('boss', 1)
    expect(fund(s.get())).toBe(before)
    for (const d of a.draw) s.answerTest('boss', 1, d.id, bank.find((q) => q.id === d.id).answer)
    expect(s.finishTest('boss', 1)).toMatchObject({ passed: true })
    expect(fund(s.get()) - before).toBe(75000)
    expect(view(s.get()).bossesCleared.has(1)).toBe(true)
  })

  it('finishing a test records the day as played', () => {
    const c = clock()
    const s = createStore(memoryStorage(), { now: c.now })
    finishLessons(s, L1)
    c.days(1)
    failTest(s, 'level', L1)
    expect(s.get().days.lastPlayed).toBe('2026-12-02')
  })
})

describe('two tabs', () => {
  it('two stores on one storage both paying the same lesson give one entry', () => {
    const storage = memoryStorage()
    const a = createStore(storage)
    const b = createStore(storage)
    a.completeLesson('w1-ch1-l2')
    b.completeLesson('w1-ch1-l2')
    expect(ids(createStore(storage).get())).toEqual(['lesson:w1-ch1-l2'])
  })

  it('each step re-reads storage first, so a stale tab keeps what the other tab saved', () => {
    const { now } = clock()
    const storage = memoryStorage()
    const a = createStore(storage, { now })
    const b = createStore(storage, { now }) // opened before a saves anything, and never told about it
    a.completeLesson('w1-ch1-l2')
    b.completeLesson('w1-ch1-l3')
    const saved = createStore(storage, { now }).get()
    expect(ids(saved).filter((id) => id.startsWith('lesson:')).sort()).toEqual(['lesson:w1-ch1-l2', 'lesson:w1-ch1-l3'])
    expect(saved.lessons).toEqual({ 'w1-ch1-l2': true, 'w1-ch1-l3': true })
    expect(saved.days.played).toEqual({ '2026-12-01': { lessons: ['w1-ch1-l2', 'w1-ch1-l3'] } })
  })

  it('a second tab keeps the first tab’s call seed and does not charge a retake twice', () => {
    const storage = memoryStorage()
    const a = createStore(storage)
    const b = createStore(storage)
    finishLessons(a, L1)
    const seenA = a.viewCall(L1, 1)
    expect(b.viewCall(L1, 1).seed).toBe(seenA.seed)
    failTest(a, 'level', L1)
    a.startTest('level', L1)
    b.startTest('level', L1)
    expect(ids(createStore(storage).get()).filter((id) => id.startsWith('retake:'))).toEqual(['retake:w1-ch1:2'])
  })
})

describe('selectors', () => {
  it('view gives Sets and the unlock worlds', () => {
    const v = view(createStore(memoryStorage()).get())
    expect(v.testsPassed).toBeInstanceOf(Set)
    expect(v.bossesCleared).toBeInstanceOf(Set)
    expect(v.lessonsDone).toBeInstanceOf(Set)
    expect(v.worlds[0]).toMatchObject({ id: 1 })
  })

  it('levelStatus reports earning and open parts', () => {
    const s = createStore(memoryStorage())
    expect(levelStatus(s.get(), L1)).toMatchObject({ canEarn: true, calls: false, test: false, lessonsDone: 0, lessonsTotal: 4 })
    expect(levelStatus(s.get(), L2)).toMatchObject({ canEarn: false })
    finishLessons(s, L1)
    expect(levelStatus(s.get(), L1)).toMatchObject({ calls: true, test: true, lessonsDone: 4 })
  })
})

describe('purchases made offline on two copies', () => {
  // A generator that walks up from a given value, so each device gets its own repeatable tags.
  const seeded = (from) => () => (from = (from + 0.137) % 1)

  it('two offline purchases of a freeze on two copies both survive merge', () => {
    const seed = { id: 'seed', kind: 'seed', amount: 100000, seq: 0 }
    const a = createStore(storageWithLedger([seed]), { random: seeded(0.1) })
    const b = createStore(storageWithLedger([seed]), { random: seeded(0.5) })
    expect(a.buy('freeze')).toBe(true)
    expect(b.buy('freeze')).toBe(true)
    expect(ids(a.get())[1]).toMatch(/^buy:freeze:1:[0-9a-z]{6}$/)
    expect(ids(b.get())[1]).toMatch(/^buy:freeze:1:[0-9a-z]{6}$/)
    const both = merge(a.get(), b.get())
    expect(inventory(both).freezes).toBe(2)
    expect(fund(both)).toBe(fund(a.get()) + fund(b.get()) - fund(createStore(storageWithLedger([seed])).get()))
  })
})

describe('per-account key, absorb and reconcile on every step', () => {
  const [A1, A2] = levelById(L1).lessons.map((l) => l.id)

  it('saves under the given key and leaves the default key alone', () => {
    const s = memoryStorage()
    const store = createStore(s, { key: 'alphaLearn.v1:u1' })
    store.completeLesson(A1)
    expect(s.getItem(STORAGE_KEY)).toBeNull()
    expect(JSON.parse(s.getItem('alphaLearn.v1:u1')).lessons[A1]).toBe(true)
    expect(createStore(s, { key: 'alphaLearn.v1:u1' }).get().lessons[A1]).toBe(true)
    expect(createStore(s).get().lessons[A1]).toBeUndefined()
  })

  it('absorbs another copy: both kept, saved, listeners told, nothing paid twice', () => {
    const c = clock()
    const sb = memoryStorage()
    const a = createStore(memoryStorage(), { now: c.now })
    const b = createStore(sb, { now: c.now })
    a.completeLesson(A1)
    b.completeLesson(A1)
    b.completeLesson(A2)
    const seen = []
    b.subscribe((s) => seen.push(s))
    b.absorb(a.get())
    expect(b.get().lessons).toEqual({ [A1]: true, [A2]: true })
    expect(seen.length).toBe(1)
    expect(ids(b.get()).filter((id) => id === `lesson:${A1}`)).toHaveLength(1)
    expect(JSON.parse(sb.getItem(STORAGE_KEY)).lessons[A2]).toBe(true)
  })

  it('absorbing refunds a running cost charged for a day played on the other copy', () => {
    const c = clock()
    const a = createStore(memoryStorage(), { now: c.now })
    const b = createStore(memoryStorage(), { now: c.now })
    a.completeLesson(A1)
    b.completeLesson(A1)
    c.days(1)
    a.completeLesson(A2)
    const played = a.today()
    c.days(1)
    b.settle() // b charges the day a played
    expect(ids(b.get())).toContain(`run:${played}`)
    const before = fund(b.get())
    b.absorb(a.get())
    expect(ids(b.get())).toContain(`refund:run:${played}`)
    expect(fund(b.get())).toBeGreaterThan(before)
  })
})
