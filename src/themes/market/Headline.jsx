import { Link } from 'react-router-dom'
import { payout } from '@/game/money.js'
import { PASS } from '@/game/tests.js'
import { formatMoney } from '@/play/format.js'
import { worldStatus } from '@/play/levelView.js'
import { bossLockReason } from '@/play/playerParts.jsx'

// A world's boss round as the front-page story; a link once it is open.
export default function Headline({ state, world }) {
  const { open, cleared } = worldStatus(state, world)
  const { n, need } = PASS.boss
  let stamp = open ? 'Open now' : 'Locked'
  if (cleared) stamp = 'Cleared'
  const body = (
    <>
      <p className="mk-kicker">{`Headline event · ${stamp}`}</p>
      <h2>{`Boss round: ${world.name}`}</h2>
      <p>{`${n} mixed questions, ${need} right to clear · pays ${formatMoney(payout('boss', world.id))}`}</p>
      {!open && <p className="mk-muted">{bossLockReason(state, world.id)}</p>}
    </>
  )
  if (!open) return <div className="mk-headline">{body}</div>
  return <Link to={`/world/${world.id}/boss`} className="mk-headline is-open">{body}</Link>
}
