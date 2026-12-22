import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { payout } from '@/game/money.js'
import { PASS } from '@/game/tests.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { levelStatus } from '@/progress/store.js'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import { formatMoney } from './format.js'
import { chapterSpan, levelsOf, worldStatus } from './levelView.js'
import { CARD, KICKER, bossLockReason, earningLockNote } from './playerParts.jsx'

const ROW = `${CARD} flex min-h-12 items-center gap-3`

function levelLine(state, level) {
  const status = levelStatus(state, level.id)
  if (!status.canEarn) return earningLockNote(level.id)
  const lessons = `${status.lessonsDone} of ${status.lessonsTotal} lessons`
  return status.passed ? `${lessons} · test passed` : lessons
}

function Boss({ state, world }) {
  const { open, cleared } = worldStatus(state, world)
  const { n, need } = PASS.boss
  const about = `${n} mixed questions, ${need} right to clear · pays ${formatMoney(payout('boss', world.id))}`
  const title = <span className="block font-extrabold">{`Boss: ${world.name}`}</span>
  if (!open) {
    return (
      <div className={`${ROW} border-dashed`}>
        <span className="min-w-0 flex-1">
          {title}
          <span className={`block ${KICKER}`}>{bossLockReason(state, world.id)}</span>
        </span>
      </div>
    )
  }
  return (
    <Link to={`/world/${world.id}/boss`} className={`${ROW} hover:bg-muted`}>
      <span className="min-w-0 flex-1">
        {title}
        <span className={`block ${KICKER}`}>{cleared ? `Cleared · ${about}` : about}</span>
      </span>
    </Link>
  )
}

// A world's levels and its boss, in any look until that look has its own.
// Worlds that are not available yet say "Coming soon". Styled through theme tokens.
export default function BasicWorld({ world }) {
  const { Shell } = useTheme()
  const { state } = useStore()
  return (
    <Shell title={world.name} back={{ to: '/', label: 'Worlds' }}>
      <div className="flex flex-col gap-4">
        <p className={KICKER}>{`World ${world.id} of ${WORLDS.length}, ${chapterSpan(world)}`}</p>
        {!world.available ? (
          <p className={`${CARD} text-base`}>Coming soon</p>
        ) : (
          <>
            <ul aria-label="Levels" className="flex flex-col gap-2">
              {levelsOf(world.id).map((level) => (
                <li key={level.id}>
                  <Link to={`/level/${level.id}`} className={`${ROW} hover:bg-muted`}>
                    <span className="w-8 flex-none font-extrabold">
                      <span className="sr-only">Chapter </span>
                      {level.chapter}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold">{level.title}</span>
                      <span className={`block ${KICKER}`}>{levelLine(state, level)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Boss state={state} world={world} />
          </>
        )}
      </div>
    </Shell>
  )
}
