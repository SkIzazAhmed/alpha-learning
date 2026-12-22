// What the admin view shows about a player, worked out from their saved state.
import { addDays } from '@/game/days.js'
import { LEVELS, WORLDS } from '@/content/worlds/index.js'
import { fund, view } from '@/progress/selectors.js'

export function summaryOf(state, today) {
  const { testsPassed, bossesCleared, lessonsDone } = view(state)
  const levelsPassed = WORLDS.flatMap((world) => {
    const ids = LEVELS.filter((level) => level.world === world.id && testsPassed.has(level.id)).map((level) => level.id)
    return bossesCleared.has(world.id) ? [...ids, `boss:${world.id}`] : ids
  })
  // The furthest level reached: the latest in content order with a lesson done or its test passed.
  const reached = LEVELS.findLast((level) => testsPassed.has(level.id) || level.lessons.some((lesson) => lessonsDone.has(lesson.id)))
  const { streak, coveredThrough, lastPlayed, played } = state.days
  // A streak not covered through yesterday has lapsed, even if no settle has ended it yet.
  const lapsed = !coveredThrough || coveredThrough < addDays(today, -1)
  return {
    fund: fund(state),
    streak: lapsed ? 0 : streak,
    levelsPassed,
    furthest: reached?.id ?? null,
    lastPlayed,
    playedDays: Object.keys(played).filter((day) => day <= today).sort(),
  }
}
