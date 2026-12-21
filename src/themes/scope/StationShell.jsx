import { Link } from 'react-router-dom'
import { STATIONS } from '@/content/stations.js'
import { channelColor } from './channels.js'

function Chevron({ dir }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
    </svg>
  )
}

export default function StationShell({ station, children, prev, next }) {
  const index = STATIONS.findIndex((s) => s.id === station.id)
  const color = channelColor(index)
  const nextColor = next ? channelColor(STATIONS.findIndex((s) => s.id === next.id)) : color
  return (
    <main className="scope-station" style={{ '--ch': color }}>
      <Link to="/" className="scope-back">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        All channels
      </Link>
      <header>
        <div className="scope-station-ch">{`Channel ${index}`}</div>
        <h1>{station.name}</h1>
      </header>
      <div className="scope-station-body">{children}</div>
      <nav aria-label="Stations" className="scope-pager">
        {prev && (
          <Link to={`/station/${prev.id}`} className="scope-prev">
            <Chevron dir="left" />
            <span>{`Previous: ${prev.name}`}</span>
          </Link>
        )}
        {next && (
          <Link to={`/station/${next.id}`} className="scope-next" style={{ '--ch': nextColor }}>
            <span>{`Next: ${next.name}`}</span>
            <Chevron dir="right" />
          </Link>
        )}
      </nav>
    </main>
  )
}
