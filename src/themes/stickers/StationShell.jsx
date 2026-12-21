import { Link } from 'react-router-dom'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { stationProgress } from '@/progress/progress.js'
import { StationIcon, stationIndex, stickerFor, tiltOf } from './Sticker.jsx'

function Check({ on }) {
  return on ? (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d="M7 12l3.5 3.5L17 9" fill="none" stroke="var(--sk-band-bg)" strokeWidth="3" />
    </svg>
  ) : (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  )
}

export default function StationShell({ station, children, prev, next }) {
  const { state } = useProgress()
  const index = stationIndex(station)
  const c = stickerFor(station, index)
  const { done: stuck, challengeDone, quizSolved, quizTotal } = stationProgress(state, station)
  const quizDone = quizSolved === quizTotal

  return (
    <main className="sk-station">
      <header className="sk-sband" style={{ '--sk-band-bg': c.bg, background: c.bg, color: c.fg }}>
        <div className="sk-sband-in">
          <Link to="/" className="sk-back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            Album
          </Link>
          <div className="sk-sband-row">
            <span
              role="img"
              aria-label={`${station.name} sticker, ${stuck ? 'stuck in' : 'empty slot'}`}
              className={'sk-mini ' + (stuck ? 'is-stuck' : 'is-empty')}
              style={{ transform: `rotate(${tiltOf(index)}deg)` }}
            >
              <StationIcon id={station.id} size={46} />
            </span>
            <div>
              <h1>{station.name}</h1>
              <p className="sk-meta">{`Sticker ${index}. Book ch. ${station.book.chapter}, p. ${station.book.page}.`}</p>
            </div>
          </div>
          <ul className="sk-tasks" aria-label="Tasks">
            <li data-done={challengeDone ? 'true' : 'false'}>
              <Check on={challengeDone} />
              <span>Beat the challenge</span>
              <span className="sk-sr">{challengeDone ? ', done' : ', not done'}</span>
            </li>
            <li data-done={quizDone ? 'true' : 'false'}>
              <Check on={quizDone} />
              <span>{`Pass the quiz (${quizSolved} of ${quizTotal})`}</span>
              <span className="sk-sr">{quizDone ? ', done' : ', not done'}</span>
            </li>
          </ul>
        </div>
      </header>
      <div className="sk-station-body">{children}</div>
      <nav aria-label="Stations" className="sk-pager">
        {prev && <Link to={`/station/${prev.id}`} className="sk-prev">{`Previous: ${prev.name}`}</Link>}
        {next && <Link to={`/station/${next.id}`} className="sk-next">{`Next: ${next.name}`}</Link>}
      </nav>
    </main>
  )
}
