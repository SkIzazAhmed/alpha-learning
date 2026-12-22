import { Link } from 'react-router-dom'
import { WORLDS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { levelStatus } from '@/progress/store.js'
import FundCounter from '@/play/FundCounter.jsx'
import { chapterSpan, levelsOf } from '@/play/levelView.js'
import { earningLockNote } from '@/play/playerParts.jsx'
import Candles from './Candles.jsx'
import Headline from './Headline.jsx'
import Shell from './Shell.jsx'

const hasSim = (level) => level.lessons.some((lesson) => lesson.activities.some((a) => a.type === 'sim'))

function LevelRow({ level, status }) {
  return (
    <Link to={`/level/${level.id}`} className="mk-row">
      <span className="mk-ticker">
        <span className="sr-only">Chapter </span>
        <span aria-hidden="true">Ch </span>
        {level.chapter}
      </span>
      <span className="mk-row-text">
        <span className="mk-name">{level.title}</span>
        <span className="mk-sub">
          {status.canEarn
            ? `${status.lessonsDone} of ${status.lessonsTotal} lessons done`
            : earningLockNote(level.id)}
        </span>
      </span>
      <span className="mk-side">
        {status.passed && <span className="mk-passed">Passed</span>}
        {hasSim(level) && <span className="mk-tag">sim</span>}
      </span>
    </Link>
  )
}

// One world's market page: its chart, its levels and its boss as the headline.
export default function WorldView({ world }) {
  const { state } = useStore()

  return (
    <Shell>
      <div className="mk-page">
        <div className="mk-top">
          <Link to="/" className="mk-back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            Worlds
          </Link>
          <FundCounter />
        </div>
        <header className="mk-title">
          <p>{`World ${world.id} of ${WORLDS.length}, ${chapterSpan(world)}`}</p>
          <h1>{world.name}</h1>
        </header>
        {!world.available ? (
          <div className="mk-headline">
            <p className="mk-kicker">Not yet listed</p>
            <p>Coming soon</p>
          </div>
        ) : (
          <>
            <Candles state={state} world={world} />
            <ul aria-label="Levels" className="mk-rows">
              {levelsOf(world.id).map((level) => (
                <li key={level.id}>
                  <LevelRow level={level} status={levelStatus(state, level.id)} />
                </li>
              ))}
            </ul>
            <Headline state={state} world={world} />
          </>
        )}
      </div>
    </Shell>
  )
}
