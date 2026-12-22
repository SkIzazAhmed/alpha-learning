import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { payout } from '@/game/money.js'
import { PASS } from '@/game/tests.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { levelStatus } from '@/progress/store.js'
import FundCounter from '@/play/FundCounter.jsx'
import { formatMoney } from '@/play/format.js'
import { chapterSpan, levelsOf, worldStatus } from '@/play/levelView.js'
import { bossLockReason, earningLockNote } from '@/play/playerParts.jsx'
import Shell from './Shell.jsx'
import Trace from './Trace.jsx'

// One trace colour per level, in play order.
const COLORS = ['var(--chart-2)', 'var(--chart-1)', '#f5d90a']

const hasSim = (level) => level.lessons.some((lesson) => lesson.activities.some((a) => a.type === 'sim'))

function LevelChannel({ level, status, seed, current }) {
  const share = status.passed ? 1 : status.lessonsDone / status.lessonsTotal
  return (
    <Link
      to={`/level/${level.id}`}
      className={`scope-channel${current ? ' is-now' : ''}${status.canEarn ? '' : ' is-idle'}`}
    >
      <span className="scope-line">
        <span className="scope-ch">
          <span className="sr-only">Chapter </span>
          <span aria-hidden="true">CH </span>
          {level.chapter}
        </span>
        <span className="scope-name">{level.title}</span>
      </span>
      <Trace share={share} seed={seed} idle={!status.canEarn} />
      <span className="scope-line scope-meta">
        <span className="scope-sub">
          {status.canEarn
            ? `${status.lessonsDone} of ${status.lessonsTotal} lessons done`
            : earningLockNote(level.id)}
        </span>
        {status.passed && <span className="scope-mark is-good">passed</span>}
        {hasSim(level) && <span className="scope-tag">sim</span>}
      </span>
    </Link>
  )
}

// The boss as the trigger channel: it arms once every level test is passed.
function Boss({ state, world }) {
  const { open, cleared } = worldStatus(state, world)
  const { n, need } = PASS.boss
  let mode = open ? 'Armed' : 'Not armed'
  if (cleared) mode = 'Cleared'
  const body = (
    <>
      <span className="scope-line">
        <span className="scope-ch" aria-hidden="true">TRIG</span>
        <span className="scope-name">{`Boss: ${world.name}`}</span>
        <span className={`scope-mark${cleared ? ' is-good' : ''}`}>{mode}</span>
      </span>
      <svg className="scope-trace" viewBox="0 0 346 28" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 22 H150 V6 H196 V22 H346" strokeWidth="2.5" />
        <path d="M0 14 H346" strokeWidth="1" strokeDasharray="3 6" />
      </svg>
      <span className="scope-sub">{`${n} mixed questions, ${need} right to clear · pays ${formatMoney(payout('boss', world.id))}`}</span>
      {!open && <span className="scope-sub">{bossLockReason(state, world.id)}</span>}
    </>
  )
  if (!open) return <div className="scope-channel scope-boss">{body}</div>
  return <Link to={`/world/${world.id}/boss`} className="scope-channel scope-boss">{body}</Link>
}

// One world's page on the scope: its levels as channels and its boss as the trigger.
export default function WorldView({ world }) {
  const { state } = useStore()
  const levels = world.available
    ? levelsOf(world.id).map((level) => ({ level, status: levelStatus(state, level.id) }))
    : []
  const currentId = levels.find(({ status }) => status.canEarn && !status.passed)?.level.id

  return (
    <Shell>
      <div className="scope-page">
        <div className="scope-top">
          <Link to="/" className="scope-back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            Worlds
          </Link>
          <FundCounter />
        </div>
        <header className="scope-title">
          <p>{`World ${world.id} of ${WORLDS.length}, ${chapterSpan(world)}`}</p>
          <h1>{world.name}</h1>
        </header>
        {!world.available ? (
          <div className="scope-screen">
            <div className="scope-channel is-idle" style={{ '--ch': 'var(--chart-text)' }}>
              <Trace idle />
              <p className="scope-sub">Coming soon</p>
            </div>
          </div>
        ) : (
          <>
            <ul aria-label="Levels" className="scope-screen">
              {levels.map(({ level, status }, i) => (
                <li key={level.id} style={{ '--ch': COLORS[i % COLORS.length] }}>
                  <LevelChannel level={level} status={status} seed={2000 + i} current={level.id === currentId} />
                </li>
              ))}
            </ul>
            <div className="scope-screen scope-trigger">
              <Boss state={state} world={world} />
            </div>
          </>
        )}
      </div>
    </Shell>
  )
}
