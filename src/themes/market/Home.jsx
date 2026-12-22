import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { todayGoal } from '@/progress/store.js'
import FundCounter from '@/play/FundCounter.jsx'
import Notices from '@/play/Notices.jsx'
import { nextStep, worldStatus } from '@/play/levelView.js'
import Candles from './Candles.jsx'
import Headline from './Headline.jsx'
import Shell from './Shell.jsx'

const shortSpan = ({ chapters }) =>
  chapters.length === 1 ? `Ch ${chapters[0]}` : `Ch ${chapters[0]}–${chapters[chapters.length - 1]}`

const today = () => new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

// The headline price (the fund) with streak and goal as the figures under it.
function Quote({ streak, done, goal }) {
  return (
    <section aria-label="Market data" className="mk-quote">
      <div className="mk-price">
        <span className="mk-label" aria-hidden="true">Your fund</span>
        <FundCounter />
      </div>
      <div className="mk-figures">
        <p>
          <span className="sr-only">{`Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`}</span>
          <span className="mk-label" aria-hidden="true">Streak</span>
          <span className="mk-figure" aria-hidden="true">{`${streak} ${streak === 1 ? 'day' : 'days'}`}</span>
        </p>
        <div role="img" aria-label={`Today’s goal: ${done} of ${goal} lessons done`}>
          <span className="mk-label">Today’s goal</span>
          <span className={`mk-figure${done >= goal ? ' is-good' : ''}`}>{`${Math.min(done, goal)}/${goal}`}</span>
        </div>
      </div>
    </section>
  )
}

function Listing({ world, status }) {
  let detail = 'Coming soon'
  if (status) detail = status.cleared ? 'boss beaten' : `${status.passed} of ${status.total} levels passed`
  const body = (
    <>
      <span className="mk-ticker" aria-hidden="true">{`W${world.id}`}</span>
      <span className="mk-row-text">
        <span className="mk-name">
          <span className="sr-only">{`World ${world.id}: `}</span>
          {world.name}
        </span>
        <span className="mk-sub">
          {`${shortSpan(world)} · `}
          {!status && <><span>Not yet listed</span>{' · '}</>}
          <span>{detail}</span>
        </span>
      </span>
      {status && <span className="mk-mark" aria-hidden="true">›</span>}
    </>
  )
  if (!status) return <div className="mk-row is-unlisted">{body}</div>
  return <Link to={`/world/${world.id}`} className="mk-row">{body}</Link>
}

// The market's front page: the fund as the price, World 1 as the chart, worlds as listings.
export default function Home() {
  const { state } = useStore()
  const { done, goal } = todayGoal(state)
  const next = nextStep(state)
  const available = WORLDS.filter((w) => w.available)
  const statuses = new Map(available.map((w) => [w.id, worldStatus(state, w)]))
  const current = available.find((w) => !statuses.get(w.id).cleared) ?? available[available.length - 1]

  return (
    <Shell>
      <div className="mk-page">
        <header className="mk-masthead">
          <h1>AlphaLearn</h1>
          <span className="mk-date">{today()}</span>
        </header>
        <Quote streak={state.days.streak} done={done} goal={goal} />
        <Link to={next.to} className="mk-cta">{next.label}</Link>
        <Notices />
        <h2 className="mk-heading">{`World ${current.id} chart`}</h2>
        <Candles state={state} world={current} />
        <Headline state={state} world={current} />
        <h2 className="mk-heading">Your worlds</h2>
        <ul aria-label="Worlds" className="mk-rows">
          {WORLDS.map((world) => (
            <li key={world.id}>
              <Listing world={world} status={statuses.get(world.id)} />
            </li>
          ))}
        </ul>
        <div className="mk-foot">
          <Link to="/shop">Shop: streak freezes, hints, looks</Link>
          <Link to="/settings">Settings</Link>
        </div>
      </div>
    </Shell>
  )
}
