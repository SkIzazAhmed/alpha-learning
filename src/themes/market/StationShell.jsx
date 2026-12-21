import { Link } from 'react-router-dom'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { stationProgress } from '@/progress/progress.js'

export default function StationShell({ station, children, prev, next }) {
  const { state } = useProgress()
  const { earned, max } = stationProgress(state, station)
  return (
    <main className="mk-station">
      <Link to="/" className="mk-back">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Your progress
      </Link>
      <header className="mk-station-head">
        <h1>{station.name}</h1>
        <p className="mk-meta">{`Book chapter ${station.book.chapter}, page ${station.book.page}. ${earned} of ${max} XP earned.`}</p>
      </header>
      <div className="mk-station-body">{children}</div>
      <nav aria-label="Stations" className="mk-pager">
        {prev && <Link to={`/station/${prev.id}`} className="mk-prev">{`Previous: ${prev.name}`}</Link>}
        {next && (
          <Link to={`/station/${next.id}`} className="mk-next">
            <span>{`Next: ${next.name}`}</span>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
              <path d="M5 12h13M13 6l6 6-6 6" />
            </svg>
          </Link>
        )}
      </nav>
    </main>
  )
}
