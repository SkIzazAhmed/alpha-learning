import { Link } from 'react-router-dom'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { nextStation, stationProgress, xpOf } from '@/progress/progress.js'
import { STATIONS } from '@/content/stations.js'
import { StationIcon, stickerFor, tiltOf } from './Sticker.jsx'

export default function Home() {
  const { state } = useProgress()
  const xp = xpOf(state)
  const progress = Object.fromEntries(STATIONS.map((s) => [s.id, stationProgress(state, s)]))
  const done = STATIONS.filter((s) => progress[s.id].done)
  const allDone = done.length === STATIONS.length
  const next = allDone ? STATIONS[0] : nextStation(state)

  return (
    <main className="sk-home">
      <header className="sk-band">
        <div className="sk-band-in">
          <div>
            <h1>Alpha Lab</h1>
            <p>{`Sticker album. ${done.length} of ${STATIONS.length} stuck in.`}</p>
          </div>
          <p className="sk-xp" data-testid="xp-total">{`${xp} XP`}</p>
        </div>
      </header>

      <div className="sk-body">
        <ul className="sk-album" aria-label="Sticker album">
          {STATIONS.map((s, i) => {
            const { done: isDone, tasksDone: got, tasksTotal: total } = progress[s.id]
            const isNext = !allDone && s.id === next.id
            const c = stickerFor(s, i)
            const kind = isDone ? 'done' : isNext ? 'next' : 'idle'
            return (
              <li key={s.id}>
                <Link to={`/station/${s.id}`} className={`sk-slot is-${kind}`}>
                  {isDone ? (
                    <span className="sk-sticker" style={{ background: c.bg, color: c.fg, transform: `rotate(${tiltOf(i)}deg)` }}>
                      <StationIcon id={s.id} size={54} />
                      <span className="sk-sticker-name">{s.name}</span>
                    </span>
                  ) : (
                    <>
                      <span className="sk-num" aria-hidden="true">{i}</span>
                      <span className="sk-slot-name">{s.name}</span>
                      {isNext && (
                        <span className="sk-dots" role="img" aria-label={`${got} of ${total} tasks done`}>
                          {Array.from({ length: total }, (_, k) => (
                            <span key={k} className={k < got ? 'on' : ''} />
                          ))}
                        </span>
                      )}
                    </>
                  )}
                  <span className="sk-sr">{' '}{isDone ? 'Stuck in' : isNext ? 'Next' : 'Not started'}</span>
                </Link>
              </li>
            )
          })}
        </ul>

        <Link to={`/station/${next.id}`} className="sk-cta">
          {allDone ? `Album complete. Revisit ${next.name}` : `Earn the ${next.name} sticker`}
        </Link>
        <Link to="/settings" className="sk-settings">Settings</Link>
      </div>
    </main>
  )
}
