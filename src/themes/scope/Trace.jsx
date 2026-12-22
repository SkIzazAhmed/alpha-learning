import { rng } from '@/sim/random.js'

const W = 346
const MID = 14

const f = (n) => n.toFixed(1)

function sine(to) {
  const pts = []
  for (let x = 0; x < to; x += 3) pts.push(`${f(x)} ${f(MID + 9 * Math.sin((2 * Math.PI * x) / 46))}`)
  pts.push(`${f(to)} ${f(MID + 9 * Math.sin((2 * Math.PI * to) / 46))}`)
  return 'M' + pts.join(' L')
}

// Seeded, so a channel's noise never changes between renders.
function noise(from, seed) {
  const r = rng(seed)
  const pts = []
  for (let x = 0; x <= W; x += 5) {
    const y = MID + (r() - 0.5) * 20
    if (x >= from) pts.push(`${f(x)} ${f(y)}`)
  }
  return pts.length ? 'M' + pts.join(' L') : ''
}

// One channel's signal: clean for the share (0 to 1) that is done, noise for the rest.
// An idle channel is a flat dashed line. Decorative: the row's text says the same.
export default function Trace({ share = 0, seed = 1, idle = false }) {
  const split = Math.round(W * Math.min(Math.max(share, 0), 1))
  return (
    <svg className="scope-trace" viewBox={`0 0 ${W} 28`} preserveAspectRatio="none" aria-hidden="true">
      {idle ? (
        <path d={`M0 ${MID} H${W}`} strokeWidth="1.5" strokeDasharray="4 5" />
      ) : (
        <>
          {split > 0 && <path d={sine(split)} strokeWidth="2.5" />}
          {split < W && <path d={noise(split, seed)} strokeWidth="1.5" strokeOpacity="0.6" />}
        </>
      )}
    </svg>
  )
}
