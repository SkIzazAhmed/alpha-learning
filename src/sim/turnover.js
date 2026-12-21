// Decay and trading-cost simulation: a slow-moving signal traded with
// different decay windows, with and without costs. All data is made up.
import { rng, gauss, sharpe } from '@/sim/random'

export const SPEEDS = [
  { id: 'fast', label: 'Fast data', phi: 0.5 },
  { id: 'medium', label: 'Medium', phi: 0.8 },
  { id: 'slow', label: 'Slow data', phi: 0.95 },
]

const N = 100
const T = 756
// Tuned (IC and the phi values above) so medium-speed data has an interior
// optimum decay at 5 bps.
const IC = 0.06
const NOISE = 1.5
const START = 19
const MAX_DECAY = 20

// One curve per decay 1..20. Each holds daily pnl and daily traded amount
// (sum of absolute weight changes) from the second trading day on.
export function buildCurves(speedId) {
  const index = SPEEDS.findIndex((s) => s.id === speedId)
  if (index < 0) throw new Error(`Unknown speed: ${speedId}`)
  const phi = SPEEDS[index].phi
  const r = rng(7 + index)
  const k = Math.sqrt(1 - phi * phi)

  let cur = Float64Array.from({ length: N }, () => gauss(r))
  const seen = []
  const ret = []
  for (let t = 0; t < T; t++) {
    const s = new Float64Array(N)
    const rr = new Float64Array(N)
    const next = new Float64Array(N)
    for (let i = 0; i < N; i++) next[i] = phi * cur[i] + k * gauss(r)
    cur = next
    for (let i = 0; i < N; i++) s[i] = cur[i] + NOISE * gauss(r)
    for (let i = 0; i < N; i++) rr[i] = 0.02 * (IC * cur[i] + Math.sqrt(1 - IC * IC) * gauss(r))
    seen.push(s)
    ret.push(rr)
  }

  const curves = []
  for (let d = 1; d <= MAX_DECAY; d++) {
    let prev = null
    const pnl = []
    const traded = []
    for (let t = START; t < T - 1; t++) {
      const x = new Float64Array(N)
      for (let j = 0; j < d; j++) {
        const w = d - j
        const row = seen[t - j]
        for (let i = 0; i < N; i++) x[i] += w * row[i]
      }
      let m = 0
      for (let i = 0; i < N; i++) m += x[i]
      m /= N
      let g = 0
      for (let i = 0; i < N; i++) {
        x[i] -= m
        g += Math.abs(x[i])
      }
      let p = 0
      let v = 0
      for (let i = 0; i < N; i++) {
        x[i] /= g
        p += x[i] * ret[t + 1][i]
        if (prev) v += Math.abs(x[i] - prev[i])
      }
      if (prev) {
        pnl.push(p)
        traded.push(v)
      }
      prev = x
    }
    curves.push({
      decay: d,
      pnl,
      traded,
      turnover: traded.reduce((a, b) => a + b, 0) / traded.length,
    })
  }
  return curves
}

// Sharpe before costs, Sharpe after paying `bps` basis points on what is traded.
export function curveStats(curve, bps) {
  const gross = sharpe(curve.pnl)
  const net = sharpe(curve.pnl.map((p, i) => p - (curve.traded[i] * bps) / 10000))
  return { gross, net, turnover: curve.turnover }
}

// The 1-based decay with the highest Sharpe after costs.
export function bestDecay(curves, bps) {
  let best = 0
  let bestNet = -Infinity
  curves.forEach((c, i) => {
    const { net } = curveStats(c, bps)
    if (net > bestNet) {
      bestNet = net
      best = i
    }
  })
  return best + 1
}
