// Diversification: how correlation limits what extra alphas add.

export function combinedSharpe(n, rho, s) {
  return s * Math.sqrt(n / (1 + (n - 1) * rho))
}

// kind: o = options, a = analyst, n = news, p = price, f = fundamental, c = chart
export const POOL = [
  { name: 'IV skew 180-day', sharpe: 2.4, kind: 'o' },
  { name: 'IV skew 90-day', sharpe: 2.0, kind: 'o' },
  { name: 'Put-call volume', sharpe: 1.8, kind: 'o' },
  { name: 'Analyst revisions', sharpe: 1.4, kind: 'a' },
  { name: 'News sentiment', sharpe: 1.3, kind: 'n' },
  { name: 'Short-term reversal', sharpe: 1.6, kind: 'p' },
  { name: 'Cash-flow yield', sharpe: 1.2, kind: 'f' },
  { name: 'Chart-pattern model', sharpe: 1.5, kind: 'c' },
]

const TABLE = { '0,1': 0.85, '0,2': 0.75, '1,2': 0.75, '3,4': 0.25, '5,7': 0.35, '3,6': 0.2 }

export function correlation(i, j) {
  if (i === j) return 1
  const known = TABLE[`${Math.min(i, j)},${Math.max(i, j)}`]
  if (known !== undefined) return known
  const optionsWithReversal = (POOL[i].kind === 'o' && j === 5) || (POOL[j].kind === 'o' && i === 5)
  return optionsWithReversal ? 0.15 : 0.1
}

// Sum of Sharpes over the root of the total of the correlation matrix.
export function portfolioSharpe(indices) {
  let s = 0
  let v = 0
  indices.forEach((i) => {
    s += POOL[i].sharpe
    indices.forEach((j) => { v += correlation(i, j) })
  })
  return s / Math.sqrt(v)
}

function findBestFour() {
  let best = { value: 0, indices: [] }
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) for (let c = b + 1; c < 8; c++) for (let d = c + 1; d < 8; d++) {
    const value = portfolioSharpe([a, b, c, d])
    if (value > best.value) best = { value, indices: [a, b, c, d] }
  }
  return best
}

const BEST = findBestFour()
export const BEST_FOUR = BEST.value
export const BEST_FOUR_INDICES = BEST.indices
