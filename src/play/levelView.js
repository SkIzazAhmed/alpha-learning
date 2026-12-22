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

// Where "Continue" goes: the first unfinished lesson, else the first level test not passed,
// else the first available world's boss, else that world. { to, label }.
export function nextStep(state) {
  for (const level of LEVELS) {
    const lesson = level.lessons.find((l) => state.lessons[l.id] !== true)
    if (lesson) return { to: `/lesson/${lesson.id}`, label: `Continue: ${lesson.title}` }
  }
  const level = LEVELS.find((l) => !state.tests[l.id]?.passed)
  if (level) return { to: `/level/${level.id}`, label: `Continue: ${level.title} level test` }
  const world = WORLDS.find((w) => w.available && !state.bosses[String(w.id)]?.passed)
  if (world) return { to: `/world/${world.id}/boss`, label: `Continue: World ${world.id} boss round` }
  return { to: '/world/1', label: 'Revisit World 1' }
}
