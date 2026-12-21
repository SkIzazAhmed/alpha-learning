// Overfitting casino: try many variations of a pure-noise strategy and keep the best in-sample.
import { rng, gauss, sharpe } from '@/sim/random'

const DAYS = 756
const IN_SAMPLE_DAYS = 504

// Best in-sample of n noise variations (756 days of 0.01 x gauss each).
export function casino(n, seed) {
  const r = rng(seed)
  let best = null
  for (let k = 0; k < n; k++) {
    const pnl = Array.from({ length: DAYS }, () => 0.01 * gauss(r))
    const inSample = sharpe(pnl.slice(0, IN_SAMPLE_DAYS))
    if (!best || inSample > best.inSample) best = { pnl, inSample }
  }
  return { ...best, outSample: sharpe(best.pnl.slice(IN_SAMPLE_DAYS)) }
}

// Average winner Sharpe in and out of sample over several seeded repeats.
export function casinoAverages(n, repeats = 40) {
  let inSample = 0
  let outSample = 0
  for (let k = 0; k < repeats; k++) {
    const c = casino(n, k * 7919 + n)
    inSample += c.inSample
    outSample += c.outSample
  }
  return { inSample: inSample / repeats, outSample: outSample / repeats }
}
