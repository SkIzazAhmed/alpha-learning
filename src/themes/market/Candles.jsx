import { levelStatus } from '@/progress/store.js'
import { levelsOf } from '@/play/levelView.js'

const TOP = 14
const BODY = 92

// One candle: risen once the level test is passed, partly filled by lessons while the
// level can earn, and flat until it can.
function Candle({ kind, share }) {
  return (
    <svg className={`mk-candle is-${kind}`} viewBox="0 0 40 120" width="40" height="120" aria-hidden="true">
      {kind === 'flat' ? (
        <path d="M20 96V116M4 106H36" />
      ) : (
        <>
          <path d={`M20 2V${TOP}M20 ${TOP + BODY}V118`} />
          <rect x="6" y={TOP} width="28" height={BODY} className="mk-candle-frame" />
          <rect x="6" y={TOP + BODY * (1 - share)} width="28" height={BODY * share} className="mk-candle-fill" />
        </>
      )}
    </svg>
  )
}

const WORDS = { up: '▲ Passed', open: 'Trading', flat: 'Flat' }

// A world's price chart: one candle per level.
export default function Candles({ state, world }) {
  return (
    <ul aria-label={`World ${world.id} chart`} className="mk-chart">
      {levelsOf(world.id).map((level) => {
        const { passed, canEarn, lessonsDone, lessonsTotal } = levelStatus(state, level.id)
        let kind = canEarn ? 'open' : 'flat'
        if (passed) kind = 'up'
        return (
          <li key={level.id}>
            <Candle kind={kind} share={passed ? 1 : lessonsDone / lessonsTotal} />
            <span className="mk-chart-ch">{`Ch ${level.chapter}`}</span>
            <span className={`mk-chart-word is-${kind}`}>{WORDS[kind]}</span>
            <span className="mk-chart-count">
              <span className="sr-only">lessons </span>
              {`${lessonsDone}/${lessonsTotal}`}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
