import { Link } from 'react-router-dom'
import { LEVELS } from '@/content/worlds/index.js'
import { levelStatus } from '@/progress/store.js'
import FundCounter from './FundCounter.jsx'

// Shared pieces of the lesson, test and trade-call players.

export const HEADING = 'text-2xl font-extrabold leading-tight [font-family:var(--font-heading,inherit)]'
export const CARD = 'rounded-md border-2 border-border bg-background p-3'
export const KICKER = 'text-base font-semibold text-muted-foreground'
// The looks colour every link, so button-styled links must force their text colour.
export const PRIMARY_LINK = '!text-primary-foreground'
// Each look defines these so every pair passes 4.5:1 (see contrast.test.js).
export const GOOD = 'text-[color:var(--good-ink,#14693f)]'
export const BAD = 'text-[color:var(--bad-ink,#b3202a)]'

// Leave link and fund, as on LessonPlayer (the Shell supplies <main>).
export function PlayerHeader({ closeTo }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Link to={closeTo} className="flex min-h-11 items-center gap-2 text-base font-semibold">
        <span aria-hidden="true">✕</span>
        Leave
      </Link>
      <FundCounter />
    </div>
  )
}

// The one polite live region a player speaks through: right/wrong, hints, nudges.
export function Announcer({ message }) {
  return (
    <p aria-live="polite" aria-atomic="true" data-announcer="" className="sr-only">
      {message}
    </p>
  )
}

// Why a level's trade calls and test are still shut.
export function partsLockReason(state, levelId) {
  const status = levelStatus(state, levelId)
  if (!status.canEarn) {
    const level = LEVELS.find((l) => l.id === levelId)
    const previous = LEVELS[LEVELS.indexOf(level) - 1]
    if (previous.world === level.world) return `Pass ${previous.title}’s level test first.`
    return `Clear the World ${previous.world} boss round first.`
  }
  return `Finish this level’s lessons first (${status.lessonsDone} of ${status.lessonsTotal} done).`
}

// Why a world's boss round is still shut.
export function bossLockReason(state, worldId) {
  const levels = LEVELS.filter((l) => l.world === worldId)
  const passed = levels.filter((l) => state.tests[l.id]?.passed).length
  return `Pass every level test in World ${worldId} first (${passed} of ${levels.length} passed).`
}

// What a level that cannot earn yet waits for: the level before it, or the last world's boss.
export function earningOpensAfter(levelId) {
  const level = LEVELS.find((l) => l.id === levelId)
  const previous = LEVELS[LEVELS.indexOf(level) - 1]
  return previous.world === level.world ? previous.title : `the World ${previous.world} boss`
}

// The note on a level that cannot earn yet: notes and lessons stay open.
export const earningLockNote = (levelId) => `Notes open · earning opens after ${earningOpensAfter(levelId)}`

const LESSON_INFO = new Map(
  LEVELS.flatMap((level) => level.lessons.map((lesson, i) => [lesson.id, { lesson, level, number: i + 1 }])),
)

// { lesson, level, number } for a lesson id, or undefined.
export const lessonInfo = (lessonId) => LESSON_INFO.get(lessonId)

export const lessonHref = (lessonId) => `/lesson/${lessonId}`
