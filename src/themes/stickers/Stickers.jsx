import { Link } from 'react-router-dom'
import { payout } from '@/game/money.js'
import { PASS } from '@/game/tests.js'
import { levelStatus } from '@/progress/store.js'
import { formatMoney } from '@/play/format.js'
import { lessonsLine, levelsOf, replayLine, worldStatus } from '@/play/levelView.js'
import { bossLockReason, earningLockNote } from '@/play/playerParts.jsx'

const COLOURS = ['blue', 'orange', 'green', 'pink']

function Star() {
  return (
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />
    </svg>
  )
}

// One level's slot: the sticker once its test is passed, outlined while it can earn,
// dashed until then (its notes and lessons are still open).
function LevelSticker({ level, status, colour, detailed }) {
  const { passed, canEarn, lessonsDone, lessonsTotal } = status
  let kind = canEarn ? 'progress' : 'locked'
  if (passed) kind = `earned is-${colour}`
  return (
    <Link to={`/level/${level.id}`} className={`sk-stk is-${kind}`}>
      <span className="sk-stk-kicker">{`Chapter ${level.chapter}`}</span>
      {passed && <Star />}
      <span className="sk-stk-name">{level.title}</span>
      {passed && <span className="sk-stk-state">Earned</span>}
      {passed && status.unpaid.length > 0 && <span className="sk-stk-note">{`Read early: ${replayLine(status)}`}</span>}
      {!passed && canEarn && (
        <>
          <span className="sk-dots" aria-hidden="true">
            {Array.from({ length: lessonsTotal }, (_, i) => (
              <span key={i} className={i < lessonsDone ? 'on' : ''} />
            ))}
          </span>
          <span className="sk-stk-note">{lessonsLine(status)}</span>
        </>
      )}
      {!passed && !canEarn && (
        <span className="sk-stk-note">{detailed ? earningLockNote(level.id) : 'Notes open'}</span>
      )}
    </Link>
  )
}

// The world's boss: the gold sticker, with its lock reason until it opens.
function BossSticker({ state, world }) {
  const { open, cleared } = worldStatus(state, world)
  const { n, need } = PASS.boss
  let kind = open ? 'open' : 'locked'
  let stamp = open ? 'Open now' : 'Locked'
  if (cleared) {
    kind = 'earned'
    stamp = 'Cleared'
  }
  const body = (
    <>
      <span className="sk-stk-kicker">{`Boss sticker · ${stamp}`}</span>
      <Star />
      <span className="sk-stk-name">{`Boss round: ${world.name}`}</span>
      <span className="sk-stk-note">{`${n} mixed questions, ${need} right to clear · pays ${formatMoney(payout('boss', world.id))}`}</span>
      {!open && <span className="sk-stk-note">{bossLockReason(state, world.id)}</span>}
    </>
  )
  if (!open) return <div className={`sk-stk sk-gold is-${kind}`}>{body}</div>
  return <Link to={`/world/${world.id}/boss`} className={`sk-stk sk-gold is-${kind}`}>{body}</Link>
}

// An available world's sticker slots: one per level, then the boss.
export default function Stickers({ state, world, detailed = false }) {
  return (
    <ul aria-label={`World ${world.id} stickers`} className="sk-grid">
      {levelsOf(world.id).map((level, i) => (
        <li key={level.id}>
          <LevelSticker
            level={level}
            status={levelStatus(state, level.id)}
            colour={COLOURS[i % COLOURS.length]}
            detailed={detailed}
          />
        </li>
      ))}
      <li className="sk-wide">
        <BossSticker state={state} world={world} />
      </li>
    </ul>
  )
}
