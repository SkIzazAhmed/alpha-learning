// Drawdown simulation and measurement.
import { rng, gauss, cumulative } from '@/sim/random'

const DAYS = 756
const DAILY_SD = 0.006

// 756 days of returns with the given annualised Sharpe.
export function simulatePnl({ sharpe, seed }) {
  const r = rng(seed)
  const mu = (sharpe / Math.sqrt(252)) * DAILY_SD
  return Array.from({ length: DAYS }, () => mu + DAILY_SD * gauss(r))
}

// Deepest fall of the cumulative sum, as indices. `open` when never back to the peak.
export function maxDrawdown(pnl) {
  const c = cumulative(pnl)
  let high = 0
  let highIdx = 0
  let depth = 0
  let peak = 0
  let trough = 0
  c.forEach((x, i) => {
    if (x > high) { high = x; highIdx = i }
    if (high - x > depth) { depth = high - x; peak = highIdx; trough = i }
  })
  let recovery = c.findIndex((x, i) => i > trough && x >= c[peak])
  if (recovery < 0) recovery = c.length - 1
  return { depth, peak, trough, recovery, open: c[c.length - 1] < c[peak] }
}

// Percent guess vs true percent depth: within 25% of the depth, at least 1 point.
export function guessWins(guessPct, depthPct) {
  return Math.abs(guessPct - depthPct) <= Math.max(1, 0.25 * depthPct)
}
