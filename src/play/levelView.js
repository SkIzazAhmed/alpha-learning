import { LEVELS, WORLDS } from '@/content/worlds/index.js'
import { payout } from '@/game/money.js'
import { PASS } from '@/game/tests.js'
import { bossOpen } from '@/game/unlock.js'
import { view, unpaidLessons, lessonReward } from '@/progress/store.js'
import { formatMoney } from './format.js'

// Read-only summaries the map screens (Home, WorldView) share.

export const levelsOf = (worldId) => LEVELS.filter((level) => level.world === worldId)

export function chapterSpan(world) {
  const first = world.chapters[0]
  const last = world.chapters[world.chapters.length - 1]
  return first === last ? `chapter ${first}` : `chapters ${first} to ${last}`
}

// "Ch 2" or "Ch 1–3": a world's chapters, short.
export const shortSpan = ({ chapters }) =>
  chapters.length === 1 ? `Ch ${chapters[0]}` : `Ch ${chapters[0]}–${chapters[chapters.length - 1]}`

// Whether any of a level's lessons has a simulator activity.
export const hasSim = (level) => level.lessons.some((lesson) => lesson.activities.some((a) => a.type === 'sim'))

// "10 mixed questions, 8 right to clear · pays $75,000" for a world's boss round.
export function bossLine(world) {
  const { n, need } = PASS.boss
  return `${n} mixed questions, ${need} right to clear · pays ${formatMoney(payout('boss', world.id))}`
}

// A world's progress in a few words, from worldStatus (undefined for a world still to come).
export function worldDetail(status) {
  if (!status) return 'Coming soon'
  return status.cleared ? 'boss beaten' : `${status.passed} of ${status.total} levels passed`
}

// "1 day", "3 days".
export const dayCount = (n) => `${n} ${n === 1 ? 'day' : 'days'}`

// "3 of 4 lessons done", plus what replaying lessons read before the level could earn pays.
export function lessonsLine(status) {
  const done = `${status.lessonsDone} of ${status.lessonsTotal} lessons done`
  return status.unpaid.length ? `${done} · ${replayLine(status)}` : done
}

// "replay 2 to earn $3,500" for a level's unpaid lessons ('' when there are none).
export function replayLine(status) {
  return status.unpaid.length ? `replay ${status.unpaid.length} to earn ${formatMoney(status.unpaidAmount)}` : ''
}

// { passed, total, open, cleared } for an available world's level tests and boss.
// Only call for available worlds: bossOpen is true for a world with no levels.
export function worldStatus(state, world) {
  const levels = levelsOf(world.id)
  const passed = levels.filter((level) => state.tests[level.id]?.passed).length
  return {
    passed,
    total: levels.length,
    open: bossOpen(view(state), world.id),
    cleared: Boolean(state.bosses[String(world.id)]?.passed),
  }
}

// Where "Continue" goes, along the path that can earn: a lesson read before its level could
// earn and not yet replayed comes first (in level order); then the first level whose test
// is not passed decides it (its first unfinished lesson, then its unanswered trade calls,
// then its test); once a world's tests are all passed, its boss; once that is cleared, the
// next available world. { to, label }.
export function nextStep(state) {
  const worlds = WORLDS.filter((w) => w.available)
  for (const world of worlds) {
    for (const level of levelsOf(world.id)) {
      const [unpaid] = unpaidLessons(state, level.id)
      if (unpaid) {
        const title = level.lessons.find((l) => l.id === unpaid).title
        return { to: `/lesson/${unpaid}`, label: `Continue: ${title} · replay to earn ${formatMoney(lessonReward(unpaid))}` }
      }
      if (state.tests[level.id]?.passed) continue
      const lesson = level.lessons.find((l) => state.lessons[l.id] !== true)
      if (lesson) return { to: `/lesson/${lesson.id}`, label: `Continue: ${lesson.title}` }
      const call = level.calls.findIndex((_, i) => !state.calls[`${level.id}:${i + 1}`]?.answer)
      if (call >= 0) {
        return { to: `/level/${level.id}/call/${call + 1}`, label: `Continue: ${level.title}, trade call ${call + 1}` }
      }
      return { to: `/level/${level.id}/test`, label: `Continue: ${level.title} level test` }
    }
    if (!state.bosses[String(world.id)]?.passed) {
      return { to: `/world/${world.id}/boss`, label: `Continue: World ${world.id} boss round` }
    }
  }
  const last = worlds[worlds.length - 1]
  return { to: `/world/${last.id}`, label: `World ${last.id} cleared` }
}
