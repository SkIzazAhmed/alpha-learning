import { Link } from 'react-router-dom'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { nextStation, stationProgress, xpOf } from '@/progress/progress.js'
import { STATIONS, TOTAL_XP } from '@/content/stations.js'

const SHORT = { start: 'Start', metrics: 'Metr.', turnover: 'Turn.', overfitting: 'Over.', drawdowns: 'Draw.', diversity: 'Div.' }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function today() {
  const d = new Date()
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

const W = 346
const PLOT_W = 312 // candles sit left of the value labels
const TOP = 30
const BASE = 240
const BODY_H = BASE - TOP
const STEP = PLOT_W / STATIONS.length
const CANDLE_W = Math.min(36, STEP * 0.7)
const candleX = (i) => STEP * i + (STEP - CANDLE_W) / 2
const yOf = (frac) => BASE - frac * BODY_H
const shortName = (station) => SHORT[station.id] || station.name

function Candles({ rows, nextId }) {
  const closed = rows.filter((r) => r.done).length
  const nextRow = rows.find((r) => r.station.id === nextId)
  const label =
    `Candlestick chart, one candle per station. ${closed} of ${rows.length} closed, filled teal.` +
    (nextRow
      ? ` ${nextRow.station.name} is in progress, filled ${nextRow.earned} of ${nextRow.max} XP.`
      : '') +
    ' Other stations are dashed outlines.'
  return (
    <svg viewBox={`0 0 ${W} 270`} width="100%" role="img" aria-label={label} className="mk-chart">
      <g stroke="#e8c4ac" strokeWidth="1">
        {[50, 40, 20].map((v) => (
          <line key={v} x1="0" y1={yOf(v / 50)} x2={PLOT_W} y2={yOf(v / 50)} />
        ))}
      </g>
      <line x1="0" y1={BASE} x2={PLOT_W} y2={BASE} stroke="#231f20" strokeWidth="2" />
      <g fontFamily="inherit" fontSize="13" fill="#6e5a4f" textAnchor="end">
        {[50, 40, 20, 0].map((v) => (
          <text key={v} x={W} y={yOf(v / 50) + 4}>{v}</text>
        ))}
      </g>
      {rows.map(({ station, done, earned, max }, i) => {
        const x = candleX(i)
        const cx = x + CANDLE_W / 2
        if (done)
          return (
            <g key={station.id}>
              <line x1={cx} y1="18" x2={cx} y2="246" stroke="#0d7680" strokeWidth="3" />
              <rect x={x} y={TOP} width={CANDLE_W} height={BODY_H} fill="#0d7680" />
            </g>
          )
        if (station.id === nextId) {
          const h = Math.min(1, earned / max) * BODY_H
          return (
            <g key={station.id}>
              <line x1={cx} y1="18" x2={cx} y2="246" stroke="#990f3d" strokeWidth="3" />
              <rect x={x} y={TOP} width={CANDLE_W} height={BODY_H} fill="#fde8da" stroke="#990f3d" strokeWidth="3" />
              {h > 0 && <rect x={x} y={BASE - h} width={CANDLE_W} height={h} fill="#990f3d" />}
            </g>
          )
        }
        return (
          <rect key={station.id} x={x} y={TOP} width={CANDLE_W} height={BODY_H} fill="none" stroke="#a07c64" strokeWidth="2" strokeDasharray="5 5" />
        )
      })}
      <g fontFamily="inherit" fontSize="13" fontWeight="600" fill="#231f20" textAnchor="middle">
        {rows.map(({ station }, i) => (
          <text key={station.id} x={STEP * i + STEP / 2} y="262" fill={station.id === nextId ? '#990f3d' : '#231f20'}>
            {shortName(station)}
          </text>
        ))}
      </g>
    </svg>
  )
}

export default function Home() {
  const { state } = useProgress()
  const xp = xpOf(state)
  const rows = STATIONS.map((s) => {
    const { done, earned, max } = stationProgress(state, s)
    return { station: s, done, earned, max }
  })
  const closed = rows.filter((r) => r.done).length
  const allDone = closed === STATIONS.length
  const next = allDone ? STATIONS[0] : nextStation(state)
  const nextEarned = rows.find((r) => r.station.id === next.id).earned
  const nextId = allDone ? null : next.id

  return (
    <main className="mk-home">
      <header className="mk-masthead">
        <h1>Alpha Lab</h1>
        <span className="mk-date">{today()}</span>
      </header>

      <p className="mk-score">
        <span className="mk-xp" data-testid="xp-total">{xp}</span>
        <span className="mk-xp-unit">XP</span>
        <span className="mk-xp-of">{`of ${TOTAL_XP}`}</span>
        <span className="mk-closed">{`${closed} of ${STATIONS.length} closed`}</span>
      </p>

      <Candles rows={rows} nextId={nextId} />

      <table className="mk-table">
        <thead>
          <tr>
            <th scope="col" className="mk-l">Station</th>
            <th scope="col" className="mk-r">XP</th>
            <th scope="col" className="mk-r">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ station, done, earned, max }) => {
            const isNext = station.id === nextId
            return (
              <tr key={station.id} className={isNext ? 'is-next' : done ? 'is-done' : ''}>
                <th scope="row" className="mk-l mk-name">
                  <Link to={`/station/${station.id}`}>{station.name}</Link>
                </th>
                <td className="mk-r">{`${earned}/${max}`}</td>
                <td className={'mk-r mk-status ' + (done ? 'is-closed' : isNext ? 'is-trading' : 'is-idle')}>
                  {done ? '\u25B2 Closed' : isNext ? 'Trading' : earned > 0 ? 'Started' : 'Not started'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <Link to={`/station/${next.id}`} className="mk-cta">
        {allDone ? `Market closed. Review ${next.name}` : `${nextEarned > 0 ? 'Resume' : 'Start'} ${next.name}`}
      </Link>
      <Link to="/settings" className="mk-settings">Settings</Link>
    </main>
  )
}
