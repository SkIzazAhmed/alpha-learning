import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { todayGoal } from '@/progress/store.js'
import FundCounter from '@/play/FundCounter.jsx'
import Notices from '@/play/Notices.jsx'
import { levelsOf, nextStep, worldStatus } from '@/play/levelView.js'
import Shell from './Shell.jsx'
import Trace from './Trace.jsx'

const shortSpan = ({ chapters }) =>
  chapters.length === 1 ? `Ch ${chapters[0]}` : `Ch ${chapters[0]}–${chapters[chapters.length - 1]}`

// Lessons finished and level tests passed, as a share of all of them.
function worldShare(state, worldId) {
  const parts = levelsOf(worldId).flatMap((level) => [
    ...level.lessons.map((lesson) => state.lessons[lesson.id] === true),
    Boolean(state.tests[level.id]?.passed),
  ])
  return parts.filter(Boolean).length / parts.length
}

function goalLine(left) {
  if (left <= 0) return 'Goal met for today.'
  if (left === 1) return 'One more lesson to reach today’s goal.'
  return `Finish ${left} lessons to reach today’s goal.`
}

function Readouts({ streak, done, goal }) {
  return (
    <div className="scope-readouts">
      <div className="scope-readout scope-readout-fund">
        <span className="scope-label" aria-hidden="true">Fund</span>
        <FundCounter />
      </div>
      <div className="scope-readout">
        <span className="scope-label" aria-hidden="true">Streak</span>
        <p>
          <span className="sr-only">{`Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`}</span>
          <span className="scope-value" aria-hidden="true">{`${streak} d`}</span>
        </p>
      </div>
      <div className="scope-readout">
        <span className="scope-label" aria-hidden="true">Goal</span>
        <div className="scope-goal" role="img" aria-label={`Today’s goal: ${done} of ${goal} lessons done`}>
          <span className="scope-value">{`${Math.min(done, goal)}/${goal}`}</span>
          <span className="scope-leds">
            {Array.from({ length: goal }, (_, i) => (
              <span key={i} className={i < done ? 'is-on' : undefined} />
            ))}
          </span>
        </div>
      </div>
    </div>
  )
}

function Channel({ world, status, share, live }) {
  let detail = 'Coming soon'
  if (status) detail = status.cleared ? 'boss beaten' : `${status.passed} of ${status.total} levels passed`
  let mark = 'Idle'
  if (status) mark = status.cleared ? 'Locked in' : live ? 'Live' : 'Ready'
  const body = (
    <>
      <span className="scope-line">
        <span className="scope-ch" aria-hidden="true">{`CH ${world.id}`}</span>
        <span className="scope-name">
          <span className="sr-only">{`World ${world.id}: `}</span>
          {world.name}
        </span>
        <span className="scope-mark">{mark}</span>
      </span>
      <Trace share={share} seed={1000 + world.id} idle={!world.available} />
      <span className="scope-sub">
        {`${shortSpan(world)} · `}
        <span>{detail}</span>
      </span>
    </>
  )
  const className = `scope-channel${live ? ' is-now' : ''}${world.available ? '' : ' is-idle'}`
  if (!world.available) return <div className={className}>{body}</div>
  return <Link to={`/world/${world.id}`} className={className}>{body}</Link>
}

// The scope's world map: every world is a channel on the screen.
export default function Home() {
  const { state } = useStore()
  const { done, goal } = todayGoal(state)
  const next = nextStep(state)
  const statuses = new Map(WORLDS.filter((w) => w.available).map((w) => [w.id, worldStatus(state, w)]))
  const liveId = WORLDS.find((w) => w.available && !statuses.get(w.id).cleared)?.id

  return (
    <Shell>
      <div className="scope-page">
        <header className="scope-title">
          <h1>AlphaLearn</h1>
          <p>Find the signal in the noise.</p>
        </header>
        <Readouts streak={state.days.streak} done={done} goal={goal} />
        <p className="scope-hint">{goalLine(goal - done)}</p>
        <Notices />
        <h2>Your worlds</h2>
        <ul aria-label="Worlds" className="scope-screen">
          {WORLDS.map((world) => (
            <li key={world.id} style={{ '--ch': world.available ? 'var(--chart-1)' : 'var(--chart-text)' }}>
              <Channel
                world={world}
                status={statuses.get(world.id)}
                share={world.available ? worldShare(state, world.id) : 0}
                live={world.id === liveId}
              />
            </li>
          ))}
        </ul>
        <div className="scope-bottom">
          <Link to={next.to} className="scope-cta">{next.label}</Link>
          <Link to="/shop" className="scope-shop">Shop: streak freezes, hints, looks</Link>
          <Link to="/settings" className="scope-settings">Settings</Link>
        </div>
      </div>
    </Shell>
  )
}
