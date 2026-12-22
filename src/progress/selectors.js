// Read-only views of the saved state. Inventory is derived from the ledger, never stored.
import { fundOf, has } from '@/game/ledger.js'
import { payout, MAX_FREEZES } from '@/game/money.js'
import { canEarn, levelPartsOpen } from '@/game/unlock.js'
import { LEVELS, levelById, unlockWorlds } from '@/content/worlds/index.js'

export const DAILY_GOAL = 2
const WORLDS = unlockWorlds()

export const fund = (state) => fundOf(state.ledger)

// The progressView that src/game/unlock.js reads. World ids are numbers, level ids strings.
export function view(state) {
  const passedIds = (records) => Object.keys(records).filter((id) => records[id]?.passed)
  return {
    worlds: WORLDS,
    testsPassed: new Set(passedIds(state.tests)),
    bossesCleared: new Set(passedIds(state.bosses).map(Number)),
    lessonsDone: new Set(Object.keys(state.lessons).filter((id) => state.lessons[id] === true)),
  }
}

const count = (ledger, prefix) => ledger.filter((entry) => entry.id.startsWith(prefix)).length

// Freezes and hints held: bought minus used (a hint spent on a voided test attempt is refunded,
// as is a freeze used on a day another device played). A freeze purchase given back
// ('refund:buy:freeze:…', kept apart from 'refund:freeze:<day>') does not count as bought.
// Freezes held stay between 0 and the limit.
export function inventory(state) {
  const bought = count(state.ledger, 'buy:freeze:') - count(state.ledger, 'refund:buy:freeze:')
  const held = bought - count(state.ledger, 'use:freeze:') + count(state.ledger, 'refund:freeze:')
  return {
    freezes: Math.max(0, Math.min(MAX_FREEZES, held)),
    hints: count(state.ledger, 'buy:hint:') + count(state.ledger, 'refund:hint:') - count(state.ledger, 'use:hint:'),
  }
}

const LESSON_LEVEL = new Map(LEVELS.flatMap((level) => level.lessons.map((lesson) => [lesson.id, { lesson, level }])))
const PUZZLES = new Set(['order', 'match'])

// What finishing a lesson pays while its level can earn: the lesson, plus its puzzle if it has one.
export function lessonReward(lessonId) {
  const found = LESSON_LEVEL.get(lessonId)
  if (!found) return 0
  const { lesson, level } = found
  const puzzle = lesson.activities.some((a) => PUZZLES.has(a.type)) ? payout('puzzle', level.world) : 0
  return payout('lesson', level.world) + puzzle
}

// Lessons done while their level could not earn yet: once it can, replaying each pays once.
export function unpaidLessons(state, levelId) {
  const level = levelById(levelId)
  if (!level || !canEarn(view(state), levelId)) return []
  return level.lessons.filter((l) => state.lessons[l.id] === true && !has(state.ledger, `lesson:${l.id}`)).map((l) => l.id)
}

// What a level screen needs: can it earn, which parts are open, lesson count, test result.
export function levelStatus(state, levelId) {
  const level = levelById(levelId)
  if (!level) return null
  const v = view(state)
  const record = state.tests[levelId]
  const unpaid = unpaidLessons(state, levelId)
  return {
    canEarn: canEarn(v, levelId),
    ...levelPartsOpen(v, levelId),
    lessonsDone: level.lessons.filter((lesson) => state.lessons[lesson.id] === true).length,
    lessonsTotal: level.lessons.length,
    passed: Boolean(record?.passed),
    best: record?.best ?? 0,
    unpaid,
    unpaidAmount: unpaid.reduce((sum, id) => sum + lessonReward(id), 0),
  }
}

// Distinct lessons finished on a day (local date key, e.g. store.today()) against the daily goal.
export function todayGoal(state, today) {
  const done = state.days.played[today]?.lessons.length ?? 0
  return { done, goal: DAILY_GOAL, met: done >= DAILY_GOAL }
}
