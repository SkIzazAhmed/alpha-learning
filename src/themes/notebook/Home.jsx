import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { todayGoal } from '@/progress/store.js'
import FundCounter from '@/play/FundCounter.jsx'
import Notices from '@/play/Notices.jsx'
import { nextStep, worldStatus } from '@/play/levelView.js'
import Shell from './Shell.jsx'

const RING = 2 * Math.PI * 22

const shortSpan = ({ chapters }) =>
  chapters.length === 1 ? `Ch ${chapters[0]}` : `Ch ${chapters[0]}–${chapters[chapters.length - 1]}`

function Streak({ days }) {
  return (
    <p className="nb-streak">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z" />
      </svg>
      <span className="sr-only">{`Streak: ${days} ${days === 1 ? 'day' : 'days'}`}</span>
      <span aria-hidden="true">{days}</span>
    </p>
  )
}

function Goal({ done, goal }) {
  const shown = Math.min(done, goal)
  const left = goal - shown
  let line = 'Goal met for today.'
  if (left === 1) line = 'One more lesson to reach it.'
  else if (left > 1) line = `Finish ${left} lessons to reach it.`
  return (
    <section aria-labelledby="goal-heading" className="nb-card nb-goal">
      <svg width="54" height="54" viewBox="0 0 54 54" role="img" aria-label={`Today’s goal: ${done} of ${goal} lessons done`}>
        <circle cx="27" cy="27" r="22" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="6" />
        {shown > 0 && (
          <circle
            cx="27" cy="27" r="22" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={`${(shown / goal) * RING} ${RING}`} transform="rotate(-90 27 27)"
          />
        )}
        <text x="27" y="33" textAnchor="middle">{`${shown}/${goal}`}</text>
      </svg>
      <div>
        <h2 id="goal-heading">Today’s goal</h2>
        <p>{line}</p>
      </div>
    </section>
  )
}

function WorldRow({ world, status, current }) {
  let detail = 'Coming soon'
  if (status) detail = status.cleared ? 'boss beaten' : `${status.passed} of ${status.total} levels passed`
  let mark = ''
  if (status?.cleared) mark = 'cleared!'
  else if (current) mark = 'you are here'
  const body = (
    <>
      <span className={`nb-num${status?.cleared ? ' is-done' : ''}`} aria-hidden="true">{world.id}</span>
      <span className="nb-row-text">
        <span className="nb-name">
          <span className="sr-only">{`World ${world.id}: `}</span>
          {world.name}
        </span>
        <span className="nb-sub">
          {`${shortSpan(world)} · `}
          <span>{detail}</span>
        </span>
      </span>
      {mark && <span className="nb-mark">{mark}</span>}
    </>
  )
  const className = `nb-row nb-world${current ? ' is-now' : ''}`
  if (!world.available) return <div className={className}>{body}</div>
  return <Link to={`/world/${world.id}`} className={className}>{body}</Link>
}

// The notebook's world map.
export default function Home() {
  const { state } = useStore()
  const { done, goal } = todayGoal(state)
  const next = nextStep(state)
  const statuses = new Map(WORLDS.filter((w) => w.available).map((w) => [w.id, worldStatus(state, w)]))
  const currentId = WORLDS.find((w) => w.available && !statuses.get(w.id).cleared)?.id

  return (
    <Shell>
      <div className="nb-page">
        <header className="nb-top">
          <h1 className="nb-brand">AlphaLearn</h1>
          <div className="nb-top-right">
            <FundCounter />
            <Streak days={state.days.streak} />
          </div>
        </header>
        <Notices />
        <Goal done={done} goal={goal} />
        <Link to={next.to} className="nb-cta">{next.label}</Link>
        <h2 className="nb-heading">Your worlds</h2>
        <ul aria-label="Worlds" className="nb-rows nb-worlds">
          {WORLDS.map((world) => (
            <li key={world.id}>
              <WorldRow world={world} status={statuses.get(world.id)} current={world.id === currentId} />
            </li>
          ))}
        </ul>
        <div className="nb-bottom">
          <Link to="/shop" className="nb-shop">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 7h16l-1.5 12h-13z" />
              <path d="M9 7a3 3 0 0 1 6 0" />
            </svg>
            Shop: streak freezes, hints, looks
          </Link>
          <Link to="/settings" className="nb-settings">Settings</Link>
        </div>
      </div>
    </Shell>
  )
}
