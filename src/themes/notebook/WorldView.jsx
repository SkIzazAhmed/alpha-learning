import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { payout } from '@/game/money.js'
import { PASS } from '@/game/tests.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { levelStatus } from '@/progress/store.js'
import FundCounter from '@/play/FundCounter.jsx'
import { formatMoney } from '@/play/format.js'
import { chapterSpan, levelsOf, replayLine, worldStatus } from '@/play/levelView.js'
import { bossLockReason, earningLockNote } from '@/play/playerParts.jsx'
import Shell from './Shell.jsx'

const hasSim = (level) => level.lessons.some((lesson) => lesson.activities.some((a) => a.type === 'sim'))

function LevelRow({ level, status, lessons, current }) {
  return (
    <Link
      to={`/level/${level.id}`}
      className={`nb-row nb-level${current ? ' is-now' : ''}${status.canEarn ? '' : ' is-locked'}`}
    >
      <span className="nb-ch">
        <span className="sr-only">Chapter </span>
        {level.chapter}
      </span>
      <span className="nb-row-text">
        <span className="nb-name">{level.title}</span>
        {status.canEarn ? (
          <span className="nb-progress">
            <span className="nb-dots" aria-hidden="true">
              {level.lessons.map((lesson) => (
                <span key={lesson.id} className={lessons[lesson.id] === true ? 'is-done' : undefined} />
              ))}
            </span>
            <span className="sr-only">{`${status.lessonsDone} of ${status.lessonsTotal} lessons done`}</span>
            {status.passed && <span className="nb-mark">passed</span>}
          </span>
        ) : (
          <span className="nb-sub">{earningLockNote(level.id)}</span>
        )}
        {status.unpaid.length > 0 && <span className="nb-sub">{`Read early: ${replayLine(status)}`}</span>}
      </span>
      <span className="nb-side">
        {hasSim(level) && (
          <span className="nb-sim">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M3 17l5-6 4 3 7-9" />
            </svg>
            sim
          </span>
        )}
        {!status.canEarn && (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="5" y="11" width="14" height="9" rx="1.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        )}
      </span>
    </Link>
  )
}

function Boss({ state, world }) {
  const { open, cleared } = worldStatus(state, world)
  const { n, need } = PASS.boss
  const body = (
    <>
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M5 10a7 7 0 0 1 14 0v6l-2-1-2 2-3-2-3 2-2-2-2 1z" />
        <circle cx="9.5" cy="10" r="1" />
        <circle cx="14.5" cy="10" r="1" />
      </svg>
      <span className="nb-row-text">
        <span className="nb-name">{`Boss: ${world.name}`}</span>
        <span className="nb-sub">{`${n} mixed questions, ${need} right to clear · pays ${formatMoney(payout('boss', world.id))}`}</span>
        {!open && <span className="nb-sub">{bossLockReason(state, world.id)}</span>}
        {cleared && <span className="nb-mark">cleared!</span>}
      </span>
    </>
  )
  if (!open) return <div className="nb-boss">{body}</div>
  return <Link to={`/world/${world.id}/boss`} className="nb-boss">{body}</Link>
}

// One world's page in the notebook: its levels and its boss.
export default function WorldView({ world }) {
  const { state } = useStore()
  const levels = world.available
    ? levelsOf(world.id).map((level) => ({ level, status: levelStatus(state, level.id) }))
    : []
  const currentId = levels.find(({ status }) => status.canEarn && !status.passed)?.level.id

  return (
    <Shell>
      <div className="nb-page">
        <div className="nb-top">
          <Link to="/" className="nb-back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            Worlds
          </Link>
          <FundCounter />
        </div>
        <header className="nb-title">
          <p>{`World ${world.id} of ${WORLDS.length}, ${chapterSpan(world)}`}</p>
          <h1>{world.name}</h1>
        </header>
        {!world.available ? (
          <p className="nb-card">Coming soon</p>
        ) : (
          <>
            <ul aria-label="Levels" className="nb-rows">
              {levels.map(({ level, status }) => (
                <li key={level.id}>
                  <LevelRow level={level} status={status} lessons={state.lessons} current={level.id === currentId} />
                </li>
              ))}
            </ul>
            <div className="nb-bottom">
              <Boss state={state} world={world} />
            </div>
          </>
        )}
      </div>
    </Shell>
  )
}
