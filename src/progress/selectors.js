// Read-only views of the saved state. Inventory is derived from the ledger, never stored.
import { fundOf } from '@/game/ledger.js'
import { canEarn, levelPartsOpen } from '@/game/unlock.js'
import { dayKey } from '@/game/days.js'
import { levelById, unlockWorlds } from '@/content/worlds/index.js'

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

// Freezes and hints held: bought minus used.
export function inventory(state) {
  return {
    freezes: count(state.ledger, 'buy:freeze:') - count(state.ledger, 'use:freeze:'),
    hints: count(state.ledger, 'buy:hint:') - count(state.ledger, 'use:hint:'),
  }
}

// What a level screen needs: can it earn, which parts are open, lesson count, test result.
export function levelStatus(state, levelId) {
  const level = levelById(levelId)
  if (!level) return null
  const v = view(state)
  const record = state.tests[levelId]
  return {
    canEarn: canEarn(v, levelId),
    ...levelPartsOpen(v, levelId),
    lessonsDone: level.lessons.filter((lesson) => state.lessons[lesson.id] === true).length,
    lessonsTotal: level.lessons.length,
    passed: Boolean(record?.passed),
    best: record?.best ?? 0,
  }
}

// Distinct lessons finished on a day (local date key) against the daily goal.
export function todayGoal(state, today = dayKey(new Date())) {
  const done = state.days.played[today]?.lessons.length ?? 0
  return { done, goal: DAILY_GOAL, met: done >= DAILY_GOAL }
}
