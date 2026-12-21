// Seeded random helpers and return statistics for the simulators.

// mulberry32: a small seeded PRNG returning floats in [0, 1).
export function rng(seed) {
  let s = seed
  return () => {
    s |= 0
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Standard normal draw via Box–Muller, using the uniform source r.
export function gauss(r) {
  let u = 0
  while (!u) u = r()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}

// Annualised Sharpe: mean over population SD, times sqrt(252). 0 when SD is 0.
export function sharpe(values) {
  const n = values.length
  const mean = values.reduce((a, b) => a + b, 0) / n
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / n)
  return sd ? (mean / sd) * Math.sqrt(252) : 0
}

// Running sum of values.
export function cumulative(values) {
  let total = 0
  return values.map((x) => (total += x))
}
