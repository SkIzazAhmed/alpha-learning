import { rng } from '../sim/random.js'
import { seedOf } from './draw.js'

const MAX_TRIES = 50
const MIN_MARGIN = 0.1

// One value on the var's step grid, between min and max inclusive.
function pick({ min, max, step }, r) {
  const k = Math.floor(r() * (Math.floor((max - min) / step + 1e-9) + 1))
  return Number((min + k * step).toFixed(10))
}

// Builds one trade call from a template; numbers come from the seed and stay at least
// 10% away from break-even so the answer is never a coin flip.
export function makeCall(template, seed) {
  const r = rng(seedOf(seed))
  for (let i = 0; i < MAX_TRIES; i++) {
    const vars = Object.fromEntries(Object.entries(template.vars).map(([name, spec]) => [name, pick(spec, r)]))
    if (template.margin(vars) >= MIN_MARGIN) {
      return { vars, facts: template.facts(vars), profit: template.profit(vars), working: template.working(vars) }
    }
  }
  throw new Error(`No numbers with margin >= ${MIN_MARGIN} for call template ${template.id}`)
}
