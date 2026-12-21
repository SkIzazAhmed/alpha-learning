import { Link } from 'react-router-dom'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { nextStation, stationProgress, xpOf } from '@/progress/progress.js'
import { STATIONS, TOTAL_XP } from '@/content/stations.js'

function title(station, index) {
  return index === 0 ? station.name : `Exp. ${index}: ${station.name}`
}

function Box({ done }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="nb-box">
      <rect x="2" y="2" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" />
      {done && <path d="M6 12l4 4 9-11" fill="none" stroke="#e5484d" strokeWidth="3" strokeLinecap="round" />}
    </svg>
  )
}

export default function Home() {
  const { state } = useProgress()
  const xp = xpOf(state)
  const progress = Object.fromEntries(STATIONS.map((s) => [s.id, stationProgress(state, s)]))
  const allDone = STATIONS.every((s) => progress[s.id].done)
  const next = allDone ? STATIONS[0] : nextStation(state)
  const nextIndex = STATIONS.findIndex((s) => s.id === next.id)
  const pendingId = allDone ? null : next.id
  const { tasksDone: n, tasksTotal } = progress[next.id]

  return (
    <main className="nb-home">
      <header className="nb-head">
        <div>
          <h1>Alpha Lab</h1>
          <p className="nb-sub">research notebook</p>
        </div>
        <div className="nb-stamp" data-testid="xp-total">
          <span className="sr-only">{`${xp} of ${TOTAL_XP} XP`}</span>
          <span aria-hidden="true" className="nb-stamp-num">{xp}</span>
          <span aria-hidden="true" className="nb-stamp-of">{`of ${TOTAL_XP} XP`}</span>
        </div>
      </header>

      <h2 className="nb-contents-h">Contents</h2>
      <ul aria-label="Contents" className="nb-list">
        {STATIONS.map((s, i) => {
          const done = progress[s.id].done
          const isNext = s.id === pendingId
          return (
            <li key={s.id}>
              <Link
                to={`/station/${s.id}`}
                className={'nb-row' + (done ? ' is-done' : '') + (isNext ? ' is-next' : '')}
              >
                <Box done={done} />
                <span className="nb-title">{title(s, i)}</span>
                <span className="nb-page">{`p. ${s.book.page}`}</span>
              </Link>
              {isNext && (
                <p className="nb-note">{`pick up here${n ? `, ${n} of ${tasksTotal} tasks done` : ''}`}</p>
              )}
            </li>
          )
        })}
      </ul>

      <Link to={`/station/${next.id}`} className="nb-cta">
        {allDone
          ? `Notebook complete. Reread ${next.name}`
          : nextIndex === 0
            ? `Open ${next.name}`
            : `Open experiment ${nextIndex}`}
      </Link>
      <p className="nb-foot">Page numbers refer to Finding Alphas (2015). Notes save on this device.</p>
      <Link to="/settings" className="nb-settings">Settings</Link>
    </main>
  )
}
