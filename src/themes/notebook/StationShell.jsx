import { Link } from 'react-router-dom'
import { STATIONS } from '@/content/stations.js'

export default function StationShell({ station, children, prev, next }) {
  const index = STATIONS.findIndex((s) => s.id === station.id)
  const where = index <= 0 ? 'Start here' : `Experiment ${index}`
  return (
    <main className="nb-station">
      <Link to="/" className="nb-back">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Contents
      </Link>
      <header>
        <p className="nb-where">{`${where}, book p. ${station.book.page}`}</p>
        <h1>{station.name}</h1>
      </header>
      <div className="nb-station-body">{children}</div>
      <nav aria-label="Stations" className="nb-pager">
        {prev && <Link to={`/station/${prev.id}`} className="nb-prev">{`Previous: ${prev.name}`}</Link>}
        {next && <Link to={`/station/${next.id}`} className="nb-next">{`Next: ${next.name}`}</Link>}
      </nav>
    </main>
  )
}
