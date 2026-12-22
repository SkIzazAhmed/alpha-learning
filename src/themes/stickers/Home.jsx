import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { todayGoal } from '@/progress/store.js'
import FundCounter from '@/play/FundCounter.jsx'
import Notices from '@/play/Notices.jsx'
import { chapterSpan, dayCount, nextStep, worldStatus } from '@/play/levelView.js'
import Stickers from './Stickers.jsx'
import Shell from './Shell.jsx'

// The album's cover: its name, the fund, and the streak and today's goal.
function Cover({ streak, done, goal }) {
  const days = dayCount(streak)
  return (
    <header className="sk-cover">
      <div className="sk-cover-in">
        <div className="sk-cover-top">
          <div>
            <h1>AlphaLearn</h1>
            <p>Sticker album</p>
          </div>
          <FundCounter />
        </div>
        <div className="sk-stats">
          <p>
            <span className="sr-only">{`Streak: ${days}`}</span>
            <span aria-hidden="true">{`Streak ${days}`}</span>
          </p>
          <div role="img" aria-label={`Today’s goal: ${done} of ${goal} lessons done`}>
            {`Today’s goal ${Math.min(done, goal)}/${goal}`}
          </div>
        </div>
      </div>
    </header>
  )
}

// One album page per world: stickers for an open world, blank for one still to come.
function AlbumPage({ state, world }) {
  const title = (
    <>
      <span className="sk-page-num" aria-hidden="true">{`World ${world.id}`}</span>
      <span className="sk-page-name">
        <span className="sr-only">{`World ${world.id}: `}</span>
        {world.name}
      </span>
    </>
  )
  if (!world.available) {
    return (
      <div className="sk-page is-blank">
        <h2>{title}</h2>
        <p>{`Blank page · ${chapterSpan(world)}`}</p>
        <p>Coming soon</p>
      </div>
    )
  }
  const { passed, total, cleared } = worldStatus(state, world)
  return (
    <div className="sk-page">
      <h2>
        <Link to={`/world/${world.id}`} className="sk-page-link">{title}</Link>
      </h2>
      <p className={passed === total ? 'is-good' : undefined}>
        {`${passed} of ${total} level stickers${cleared ? ' · boss beaten' : ''}`}
      </p>
      <Stickers state={state} world={world} />
    </div>
  )
}

export default function Home() {
  const { state, store } = useStore()
  const { done, goal } = todayGoal(state, store.today())
  const next = nextStep(state)

  return (
    <Shell>
      <div className="sk-home">
        <Cover streak={state.days.streak} done={done} goal={goal} />
        <div className="sk-body">
          <Link to={next.to} className="sk-cta">{next.label}</Link>
          <Notices />
          <ul aria-label="Worlds" className="sk-pages">
            {WORLDS.map((world) => (
              <li key={world.id}>
                <AlbumPage state={state} world={world} />
              </li>
            ))}
          </ul>
          <div className="sk-foot">
            <Link to="/shop">Shop: streak freezes, hints, looks</Link>
            <Link to="/settings">Settings</Link>
          </div>
        </div>
      </div>
    </Shell>
  )
}
