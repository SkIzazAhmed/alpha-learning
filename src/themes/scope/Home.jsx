import { Link } from 'react-router-dom'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { nextStation, stationProgress, xpOf } from '@/progress/progress.js'
import { STATIONS, TOTAL_XP } from '@/content/stations.js'
import { rng } from '@/sim/random.js'
import { channelColor, countWord } from './channels.js'

const W = 346
const ROW = 48
const BASE = 30
const SPLIT = 174
// One row per station, with BASE of room above the first trace and below the last.
const H = 2 * BASE + ROW * (STATIONS.length - 1)
const GRID_Y = STATIONS.slice(1).map((_, i) => BASE + ROW / 2 + ROW * i)
const capital = (s) => s[0].toUpperCase() + s.slice(1)

const f = (n) => n.toFixed(1)

function sinePath(base, from, to) {
  const pts = []
  for (let x = from; x <= to; x += 3) pts.push(`${f(x)} ${f(base + 12 * Math.sin((2 * Math.PI * x) / 46))}`)
  return 'M' + pts.join(' L')
}

function noisePath(base, from, to, seed) {
  const r = rng(seed)
  const pts = []
  for (let x = from; x <= to; x += 4) pts.push(`${f(x)} ${f(base + (r() - 0.5) * 26)}`)
  return 'M' + pts.join(' L')
}

// Noise never changes between renders: it is generated once from a fixed seed per channel.
const NOISE = STATIONS.map((_, i) => noisePath(BASE + ROW * i, 0, W - 2, 1000 + i))
const NOISE_HALF = STATIONS.map((_, i) => noisePath(BASE + ROW * i, SPLIT, W, 2000 + i))

function Traces({ done, nextId }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`${capital(countWord(STATIONS.length))} channels. Finished stations show a clean signal; unfinished ones are still noise. The next station is half clean.`}
      style={{ display: 'block' }}
    >
      <g stroke="#262a55" strokeWidth="1">
        {GRID_Y.map((y) => (
          <line key={y} x1="0" y1={y} x2={W} y2={y} />
        ))}
        {[69, 138, 207, 276].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2={H} />
        ))}
      </g>
      {STATIONS.map((s, i) => {
        const color = channelColor(i)
        const base = BASE + ROW * i
        if (done[s.id]) return <path key={s.id} d={sinePath(base, 0, W - 1)} stroke={color} strokeWidth="2.5" fill="none" />
        if (s.id === nextId)
          return (
            <g key={s.id}>
              <path d={sinePath(base, 0, SPLIT)} stroke={color} strokeWidth="3" fill="none" />
              <path d={NOISE_HALF[i]} stroke={color} strokeWidth="1.5" strokeOpacity="0.6" fill="none" />
              <circle cx={SPLIT} cy={base} r="6" fill={color} stroke="#0f1126" strokeWidth="2" />
            </g>
          )
        return <path key={s.id} d={NOISE[i]} stroke={color} strokeWidth="1.5" strokeOpacity="0.55" fill="none" />
      })}
    </svg>
  )
}

function statusText({ done, tasksDone: n, tasksTotal }, isNext) {
  if (done) return 'Locked in'
  if (isNext) return n ? `Tuning, ${n} of ${tasksTotal}` : 'Up next'
  return n ? `Started, ${n} of ${tasksTotal}` : 'Not started'
}

export default function Home() {
  const { state } = useProgress()
  const xp = xpOf(state)
  const progress = Object.fromEntries(STATIONS.map((s) => [s.id, stationProgress(state, s)]))
  const allDone = STATIONS.every((s) => progress[s.id].done)
  const next = allDone ? STATIONS[0] : nextStation(state)
  const nextIndex = STATIONS.findIndex((s) => s.id === next.id)
  const done = Object.fromEntries(STATIONS.map((s) => [s.id, progress[s.id].done]))
  const pending = done[next.id] ? null : next.id

  return (
    <main className="scope-home">
      <header className="scope-head">
        <div>
          <h1>Alpha Lab</h1>
          <p>Find the signal in the noise.</p>
        </div>
        <div className="scope-xp" data-testid="xp-total">
          <span className="sr-only">{`${xp} of ${TOTAL_XP} XP`}</span>
          <div aria-hidden="true" className="scope-xp-num">{xp}</div>
          <div aria-hidden="true" className="scope-xp-of">{`of ${TOTAL_XP} XP`}</div>
        </div>
      </header>

      <div className="scope-screen">
        <Traces done={done} nextId={pending} />
      </div>

      <nav aria-label="Channels" className="scope-channels">
        {STATIONS.map((s, i) => {
          const isNext = s.id === pending
          return (
            <Link
              key={s.id}
              to={`/station/${s.id}`}
              className={'scope-row' + (isNext ? ' is-next' : '') + (done[s.id] ? ' is-done' : '')}
              style={{ '--ch': channelColor(i) }}
            >
              <span className="scope-ch">{`Ch ${i}`}</span>
              <span className="scope-name">{s.name}</span>
              <span className="scope-status">{statusText(progress[s.id], isNext)}</span>
            </Link>
          )
        })}
      </nav>

      <Link to={`/station/${next.id}`} className="scope-cta" style={{ '--ch': channelColor(nextIndex) }}>
        {allDone ? `All ${countWord(STATIONS.length)} channels locked in. Replay ${next.name}` : `Tune channel ${nextIndex}: ${next.name}`}
      </Link>
      <Link to="/settings" className="scope-settings">Settings</Link>
    </main>
  )
}
