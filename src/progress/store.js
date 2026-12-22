// AlphaLearn's progress store: the only module that touches storage. Each action turns a
// player step into state changes and ledger entries, using the rules in src/game/.
import { addOnce, fundOf, has } from '@/game/ledger.js'
import { payout, PRICES, MAX_FREEZES } from '@/game/money.js'
import { dayKey, settleDays, recordPlay, rewindDays } from '@/game/days.js'
import { drawQuestions, seedOf } from '@/game/draw.js'
import { scoreAttempt, passed, hintsAt, PASS } from '@/game/tests.js'
import { makeCall } from '@/game/calls.js'
import { canEarn, bossOpen, levelPartsOpen } from '@/game/unlock.js'
import { rng } from '@/sim/random.js'
import { LEVELS, levelById, worldById, bossByWorld } from '@/content/worlds/index.js'
import { STORAGE_KEY, defaultState, parseSaved, merge, tidyNotices } from './state.js'
import { view, inventory } from './selectors.js'
import { reconcile } from './reconcile.js'

export { STORAGE_KEY } from './state.js'
export { fund, view, levelStatus, todayGoal, inventory, unpaidLessons, lessonReward, DAILY_GOAL } from './selectors.js'

const LEVEL_OF_LESSON = new Map(LEVELS.flatMap((level) => level.lessons.map((lesson) => [lesson.id, level])))
const PUZZLES = new Set(['order', 'match'])
const SHOP = {
  freeze: PRICES.freeze,
  hint: PRICES.hint,
  'look:scope': PRICES.look,
  'look:market': PRICES.look,
  'look:stickers': PRICES.look,
}
// Six random base-36 characters, so two devices buying offline never make the same ledger id.
const randomTag = (random) => Array.from({ length: 6 }, () => Math.floor(random() * 36).toString(36)).join('')
const money = (n) => `$${n.toLocaleString('en-US')}`
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

function defaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  } catch {
    // access itself can throw (Safari private mode, blocked cookies)
  }
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

// ---- pure steps on a state ----

const nextSeq = (ledger) => ledger.reduce((max, entry) => Math.max(max, entry.seq + 1), 0)

const pay = (state, id, kind, amount) => ({ ...state, ledger: addOnce(state.ledger, { id, kind, amount, seq: nextSeq(state.ledger) }) })

// Charges or freezes the missed days before today and leaves a notice saying so.
function settleState(state, today) {
  const { days, ledger } = state
  const r = settleDays({ ...days, freezes: inventory(state).freezes }, today, fundOf(ledger), nextSeq(ledger))
  if (r.settledThrough === days.settledThrough) return state
  let next = ledger
  for (const entry of r.entries) next = addOnce(next, entry)
  for (const day of r.frozen) next = addOnce(next, { id: FREEZE_USE + day, kind: 'use', amount: 0, seq: nextSeq(next) })
  const parts = []
  if (r.entries.length) {
    const charged = -r.entries.reduce((sum, entry) => sum + entry.amount, 0)
    parts.push(`Running costs: ${plural(r.entries.length, 'day')} missed, −${money(charged)}.`)
  }
  if (r.frozen.length) parts.push(`${plural(r.frozen.length, 'streak freeze')} used.`)
  const { settledThrough, streak, coveredThrough } = r
  // Named by the last day settled, which only moves forward, so each settle has its own id.
  const id = `settle:${settledThrough}`
  const notices = parts.length ? [...state.notices.filter((n) => n.id !== id), { id, text: parts.join(' ') }] : state.notices
  return { ...state, ledger: next, notices, days: { ...days, settledThrough, streak, coveredThrough } }
}

const FREEZE_USE = 'use:freeze:'

// Recovers from a clock that moved back, settles, then marks today played. Every day played is
// kept in days.played (with no lessons for a test or call), so settling never charges it.
function playToday(state, today, lessonId) {
  const frozen = new Set(state.ledger.filter((e) => e.id.startsWith(FREEZE_USE)).map((e) => e.id.slice(FREEZE_USE.length)))
  const settled = settleState({ ...state, days: rewindDays(state.days, today, frozen) }, today)
  const played = recordPlay(settled.days, today)
  const days = { ...settled.days, ...played, playStreak: played.streak, firstDay: settled.days.firstDay ?? today }
  const done = days.played[today]?.lessons ?? []
  const lessons = lessonId && !done.includes(lessonId) ? [...done, lessonId] : done
  days.played = { ...days.played, [today]: { lessons } }
  return { ...settled, days }
}

// Where a level test or boss lives and how it is gated and paid.
function testInfo(kind, id) {
  if (kind === 'level') {
    const level = levelById(id)
    if (!level) return null
    const open = (v) => levelPartsOpen(v, id).test
    return { bank: level.bank, world: level.world, field: 'tests', key: id, award: `test:${id}`, payKind: 'test', open, earn: (v) => canEarn(v, id) }
  }
  if (kind === 'boss') {
    const boss = bossByWorld(id)
    if (!boss || !worldById(id)?.available) return null
    const open = (v) => bossOpen(v, id)
    return { bank: boss.bank, world: id, field: 'bosses', key: String(id), award: `boss:${id}`, payKind: 'boss', open, earn: open }
  }
  return null
}

const recordOf = (state, info) => state[info.field][info.key] ?? { attempts: {}, passed: false, best: 0 }

function latestAttempt(record) {
  const ns = Object.keys(record.attempts).map(Number)
  return ns.length ? record.attempts[Math.max(...ns)] : null
}

const withRecord = (state, info, record) => ({ ...state, [info.field]: { ...state[info.field], [info.key]: record } })

const withAttempt = (state, info, attempt) => {
  const record = recordOf(state, info)
  return withRecord(state, info, { ...record, attempts: { ...record.attempts, [attempt.n]: attempt } })
}

// An unfinished attempt is void when its draw names a question the bank no longer has,
// or an option order that no longer fits its question (content changed in a new release),
// or holds no questions or one question twice (hand-edited storage).
function attemptFits(bank, attempt) {
  if (!attempt.draw.length || new Set(attempt.draw.map((d) => d.id)).size !== attempt.draw.length) return false
  return attempt.draw.every((d) => {
    const q = bank.find((x) => x.id === d.id)
    if (!q) return false
    const n = q.options.length
    return d.order.length === n && new Set(d.order).size === n && d.order.every((i) => Number.isInteger(i) && i >= 0 && i < n)
  })
}

// The attempt with only answers that are options of their question, and only crossed-out
// options that are wrong ones (hand-edited storage); the same attempt when all fit.
function repairAttempt(bank, attempt) {
  const byId = new Map(bank.map((q) => [q.id, q]))
  const isOption = (id, i) => byId.has(id) && Number.isInteger(i) && i >= 0 && i < byId.get(id).options.length
  const answers = Object.entries(attempt.answers).filter(([id, i]) => isOption(id, i))
  const hint = attempt.hint
  const crossed = hint ? hint.crossed.filter((i) => isOption(hint.questionId, i) && i !== byId.get(hint.questionId).answer) : []
  const answersFit = answers.length === Object.keys(attempt.answers).length
  if (answersFit && (!hint || crossed.length === hint.crossed.length)) return attempt
  const out = { ...attempt, answers: Object.fromEntries(answers) }
  if (hint) out.hint = { ...hint, crossed }
  return out
}

// Checks every unfinished attempt in records against its bank: void ones are dropped (and
// listed in voided, with their record key), the rest repaired.
function checkAttempts(records, bankOf, voided) {
  let out = records
  for (const [key, record] of Object.entries(records)) {
    const bank = bankOf(key)
    if (!bank) continue
    let attempts = record.attempts
    for (const [n, attempt] of Object.entries(record.attempts)) {
      if (attempt.finished) continue
      const fixed = attemptFits(bank, attempt) ? repairAttempt(bank, attempt) : null
      if (fixed === attempt) continue
      if (attempts === record.attempts) attempts = { ...record.attempts }
      if (fixed) attempts[n] = fixed
      else {
        delete attempts[n]
        voided.push({ key, attempt })
      }
    }
    if (attempts !== record.attempts) out = { ...out, [key]: { ...record, attempts } }
  }
  return out
}

// The ledger id of the hint used on an attempt; seed tells apart attempts redrawn under one number.
const hintUseId = (kind, key, attempt) => `use:hint:${kind}:${key}:${attempt.n}:${attempt.seed}`
// Before attempts carried their seed in it, the id stopped at the number.
const oldHintUseId = (kind, key, attempt) => `use:hint:${kind}:${key}:${attempt.n}`
const hintRefundId = (kind, key, attempt) => `refund:hint:${kind}:${key}:${attempt.n}:${attempt.seed}`

// Gives back the hint spent on each voided attempt, once: the refund id names the attempt,
// so tabs that void the same attempt add one entry between them.
function refundHints(state, kind, voided) {
  let ledger = state.ledger
  for (const { key, attempt } of voided) {
    if (!attempt.hint) continue
    const spent =
      has(ledger, hintUseId(kind, key, attempt)) ||
      (has(ledger, oldHintUseId(kind, key, attempt)) && !ledger.some((e) => e.id.startsWith(`refund:hint:${kind}:${key}:${attempt.n}:`)))
    if (spent) ledger = addOnce(ledger, { id: hintRefundId(kind, key, attempt), kind: 'refund', amount: 0, seq: nextSeq(ledger) })
  }
  return ledger === state.ledger ? state : { ...state, ledger }
}

// Drops void unfinished attempts so the player draws fresh questions (free: the fee for that
// attempt number, if any, was already charged) and gives back a hint spent on one; repairs
// the rest. Returns the same state when nothing changes.
function dropStaleAttempts(state) {
  const voidTests = []
  const voidBosses = []
  const tests = checkAttempts(state.tests, (key) => levelById(key)?.bank, voidTests)
  const bosses = checkAttempts(state.bosses, (key) => bossByWorld(Number(key))?.bank, voidBosses)
  if (tests === state.tests && bosses === state.bosses) return state
  return refundHints(refundHints({ ...state, tests, bosses }, 'level', voidTests), 'boss', voidBosses)
}

// ---- the store ----

// key: where the state is saved; signed in, each account has its own ('alphaLearn.v1:<user id>').
export function createStore(storage = defaultStorage(), { now = () => Date.now(), random = Math.random, key = STORAGE_KEY } = {}) {
  const today = () => dayKey(new Date(now()))

  // The saved state; null when nothing usable is saved, undefined when storage can't be read.
  function read() {
    let raw
    try {
      raw = storage.getItem(key)
    } catch {
      return undefined
    }
    if (raw == null) return null
    const saved = parseSaved(raw)
    return saved && dropStaleAttempts(saved)
  }

  let state = read() || defaultState()
  const listeners = new Set()
  const notify = () => listeners.forEach((fn) => fn(state))

  function write(next) {
    state = next
    try {
      storage.setItem(key, JSON.stringify(state))
    } catch {
      // keep working in memory for this visit
    }
    notify()
  }

  // Applies step to the freshest state (another tab's save merged in) and saves the result.
  // step returns [nextState, result]; returning the state it was given changes nothing.
  function run(step) {
    const disk = read()
    // Each copy is checked before merging, so a stale copy's void attempt cannot win over a
    // fresh one drawn under the same number in another tab.
    const mine = dropStaleAttempts(state)
    const base = disk ? dropStaleAttempts(merge(disk, mine)) : mine
    const [next, result] = step(base)
    if (next !== base) write(next)
    return result
  }

  function onStorage(event) {
    if (event.key !== key && event.key !== null) return
    const disk = read()
    if (disk === undefined) return
    state = disk || defaultState()
    notify()
  }
  const canListen = typeof window !== 'undefined' && typeof window.addEventListener === 'function'

  // An unfinished attempt with this question in its draw, or null.
  function openAttempt(state, info, questionId) {
    const attempt = latestAttempt(recordOf(state, info))
    if (!attempt || attempt.finished) return null
    if (questionId !== undefined && !attempt.draw.some((d) => d.id === questionId)) return null
    return attempt
  }

  return {
    get: () => state,

    // Where this store saves.
    key,

    // The store's wall clock (ms), so players time things on the same clock it saves.
    now: () => now(),

    // Today's local date key ('YYYY-MM-DD') by the store's clock.
    today: () => today(),

    subscribe(fn) {
      if (listeners.size === 0 && canListen) window.addEventListener('storage', onStorage)
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
        if (listeners.size === 0 && canListen) window.removeEventListener('storage', onStorage)
      }
    },

    reset() {
      // resetAt only moves forward, even if the clock was put back.
      const resetAt = Math.max(now(), (state.resetAt ?? 0) + 1)
      const looks = { ...read()?.looks, ...state.looks } // a look bought in another tab stays bought
      write({ ...defaultState({ theme: state.theme, looks, sound: state.sound }), resetAt })
    },

    settle() {
      run((s) => [settleState(s, today()), undefined])
    },

    // Merges in another copy of this player's progress (from the account) and saves the result.
    absorb(other) {
      run((s) => [reconcile(dropStaleAttempts(merge(dropStaleAttempts(other), s)), today())])
    },

    completeActivity(lessonId, index) {
      const lesson = LEVEL_OF_LESSON.get(lessonId)?.lessons.find((l) => l.id === lessonId)
      if (!lesson || !Number.isInteger(index) || index < 0 || index >= lesson.activities.length) return
      run((s) => {
        if (s.activities[lessonId]?.[index]) return [s]
        return [{ ...s, activities: { ...s.activities, [lessonId]: { ...s.activities[lessonId], [index]: true } } }]
      })
    },

    // Marks the lesson done and records play; pays only while its level can earn.
    completeLesson(lessonId) {
      const level = LEVEL_OF_LESSON.get(lessonId)
      if (!level) return
      const lesson = level.lessons.find((l) => l.id === lessonId)
      run((s) => {
        const earn = canEarn(view(s), level.id)
        let next = playToday({ ...s, lessons: { ...s.lessons, [lessonId]: true } }, today(), lessonId)
        if (earn) {
          next = pay(next, `lesson:${lessonId}`, 'lesson', payout('lesson', level.world))
          if (lesson.activities.some((a) => PUZZLES.has(a.type))) next = pay(next, `puzzle:${lessonId}`, 'puzzle', payout('puzzle', level.world))
        }
        return [next]
      })
    },

    // n counts from 1 (level.calls[n - 1]). Returns { seed, startedAt, answer? } or null while locked.
    viewCall(levelId, n) {
      if (!levelById(levelId)?.calls[n - 1]) return null
      const key = `${levelId}:${n}`
      return run((s) => {
        if (!levelPartsOpen(view(s), levelId).calls) return [s, null]
        if (s.calls[key]) return [s, s.calls[key]]
        const record = { seed: `${key}:${now()}`, startedAt: now() }
        return [{ ...s, calls: { ...s.calls, [key]: record } }, record]
      })
    },

    // profit: the player's guess (true = profit). The first answer is final and moves money;
    // later answers are practice on { seed } (fresh numbers chosen by the caller), never paid.
    // Returns { right, final, amount, hints, call } or null when locked or not yet viewed.
    answerCall(levelId, n, profit, { seed } = {}) {
      const level = levelById(levelId)
      const template = level?.calls[n - 1]
      if (!template || typeof profit !== 'boolean') return null
      const key = `${levelId}:${n}`
      return run((s) => {
        const record = s.calls[key]
        if (!record || !levelPartsOpen(view(s), levelId).calls) return [s, null]
        const t = today()
        if (record.answer || has(s.ledger, `call:${key}`)) {
          const call = makeCall(template, seed ?? record.seed)
          return [playToday(s, t), { right: call.profit === profit, final: false, amount: 0, hints: 0, call }]
        }
        const call = makeCall(template, record.seed)
        const right = call.profit === profit
        const hints = hintsAt(Math.max(0, now() - record.startedAt) / 1000)
        // Calls open only when the level can earn, so a first answer always moves money.
        const amount = payout(right ? 'callRight' : 'callWrong', level.world, { hints })
        const answer = { guess: profit, right, hints, amount, at: now() }
        let next = playToday({ ...s, calls: { ...s.calls, [key]: { ...record, answer } } }, t)
        next = pay(next, `call:${key}`, 'call', amount)
        return [next, { right, final: true, amount, hints, call }]
      })
    },

    // kind 'level' (id = level id) or 'boss' (id = world number). Returns the unfinished
    // attempt, or starts the next: { n, seed, createdAt, draw, answers: {}, startedAt: {} }.
    // Until the level test is passed, a retake charges retake:<level>:<n> (may take the fund to $0);
    // after a pass every attempt is free practice.
    startTest(kind, id) {
      const info = testInfo(kind, id)
      if (!info) return null
      return run((s) => {
        const v = view(s)
        if (!info.open(v)) return [s, null]
        const last = latestAttempt(recordOf(s, info))
        if (last && !last.finished) return [s, last]
        const n = last ? last.n + 1 : 1
        const seed = `${kind}:${id}:${n}:${now()}`
        const avoid = last ? last.draw.map((d) => d.id) : []
        const draw = drawQuestions(info.bank, PASS[kind].n, seed, avoid)
        const attempt = { n, seed, createdAt: now(), draw, answers: {}, startedAt: {} }
        let next = withAttempt(s, info, attempt)
        if (kind === 'level' && last && !recordOf(s, info).passed && info.earn(v)) {
          next = pay(next, `retake:${id}:${n}`, 'retake', payout('retake', info.world))
        }
        return [next, attempt]
      })
    },

    // choice is the original option index (as in the bank); it can change until finishTest.
    answerTest(kind, id, questionId, choice) {
      const info = testInfo(kind, id)
      const question = info?.bank.find((q) => q.id === questionId)
      if (!question || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) return
      run((s) => {
        const attempt = openAttempt(s, info, questionId)
        if (!attempt || attempt.answers[questionId] === choice) return [s]
        return [withAttempt(s, info, { ...attempt, answers: { ...attempt.answers, [questionId]: choice } })]
      })
    },

    // Saves when a question was first shown, for its count-up timer.
    markQuestionShown(kind, id, questionId) {
      const info = testInfo(kind, id)
      if (!info) return
      run((s) => {
        const attempt = openAttempt(s, info, questionId)
        if (!attempt || Object.hasOwn(attempt.startedAt, questionId)) return [s]
        return [withAttempt(s, info, { ...attempt, startedAt: { ...attempt.startedAt, [questionId]: now() } })]
      })
    },

    // Spends one held hint (one per attempt). Returns the original option indexes to cross
    // out (two, or fewer so that the right option and at least one wrong one stay showing),
    // the same ones again for that question, or null (nothing spent when none can go).
    useHint(kind, id, questionId) {
      const info = testInfo(kind, id)
      const question = info?.bank.find((q) => q.id === questionId)
      if (!question) return null
      return run((s) => {
        const attempt = openAttempt(s, info, questionId)
        if (!attempt) return [s, null]
        if (attempt.hint) return [s, attempt.hint.questionId === questionId ? attempt.hint.crossed : null]
        if (inventory(s).hints < 1) return [s, null]
        const r = rng(seedOf(`${attempt.seed}:${questionId}`))
        const wrong = question.options.map((_, i) => i).filter((i) => i !== question.answer)
        const count = Math.min(2, wrong.length - 1)
        if (count < 1) return [s, null]
        const byRandom = wrong.map((i) => [r(), i]).sort((a, b) => a[0] - b[0])
        const crossed = byRandom.slice(0, count).map(([, i]) => i).sort((a, b) => a - b)
        let next = withAttempt(s, info, { ...attempt, hint: { questionId, crossed } })
        next = pay(next, hintUseId(kind, info.key, attempt), 'use', 0)
        return [next, crossed]
      })
    },

    // Scores the open attempt and records play; pays test:<level> / boss:<world> once.
    // Returns { score, passed, need, of } or null when no attempt is open.
    finishTest(kind, id) {
      const info = testInfo(kind, id)
      if (!info) return null
      return run((s) => {
        const attempt = openAttempt(s, info)
        if (!attempt) return [s, null]
        const earn = info.earn(view(s))
        const score = scoreAttempt(info.bank, attempt.draw, attempt.answers)
        const ok = passed(kind, score)
        let next = withAttempt(s, info, { ...attempt, finished: { score, passed: ok, at: now() } })
        const record = recordOf(next, info)
        next = withRecord(next, info, { ...record, passed: record.passed || ok, best: Math.max(record.best, score) })
        next = playToday(next, today())
        if (ok && earn) next = pay(next, info.award, info.payKind, payout(info.payKind, info.world))
        return [next, { score, passed: ok, need: PASS[kind].need, of: PASS[kind].n }]
      })
    },

    // item: 'freeze' | 'hint' | 'look:scope' | 'look:market' | 'look:stickers'. Returns true when bought.
    buy(item) {
      if (!Object.hasOwn(SHOP, item)) return false
      const price = SHOP[item]
      const look = item.startsWith('look:') ? item.slice(5) : null
      return run((s) => {
        if (fundOf(s.ledger) < price) return [s, false]
        if (item === 'freeze' && inventory(s).freezes >= MAX_FREEZES) return [s, false]
        if (look && s.looks[look]) return [s, false]
        const seq = nextSeq(s.ledger)
        const next = { ...s, ledger: [...s.ledger, { id: `buy:${item}:${seq}:${randomTag(random)}`, kind: 'buy', amount: -price, seq }] }
        if (look) next.looks = { ...s.looks, [look]: true }
        return [next, true]
      })
    },

    setTheme(id) {
      run((s) => [s.looks[id] === true && s.theme !== id ? { ...s, theme: id } : s])
    },

    setSound(on) {
      if (typeof on !== 'boolean') return
      run((s) => [s.sound === on ? s : { ...s, sound: on }])
    },

    dismissNotice(id) {
      run((s) => {
        if (!s.notices.some((n) => n.id === id && !n.dismissed)) return [s]
        return [{ ...s, notices: tidyNotices(s.notices.map((n) => (n.id === id ? { ...n, dismissed: true } : n))) }]
      })
    },
  }
}
