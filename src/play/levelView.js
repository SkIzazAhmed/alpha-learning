import { LEVELS, WORLDS } from '@/content/worlds/index.js'
import { bossOpen } from '@/game/unlock.js'
import { view } from '@/progress/store.js'

// Read-only summaries the map screens (Home, WorldView) share.

export const levelsOf = (worldId) => LEVELS.filter((level) => level.world === worldId)

export function chapterSpan(world) {
  const first = world.chapters[0]
  const last = world.chapters[world.chapters.length - 1]
  return first === last ? `chapter ${first}` : `chapters ${first} to ${last}`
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

// Where "Continue" goes, along the path that can earn: the first level (in order) whose
// test is not passed decides it (its first unfinished lesson, then its unanswered trade
// calls, then its test); once a world's tests are all passed, its boss; once that is
// cleared, the next available world. { to, label }.
export function nextStep(state) {
  const worlds = WORLDS.filter((w) => w.available)
  for (const world of worlds) {
    for (const level of levelsOf(world.id)) {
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
