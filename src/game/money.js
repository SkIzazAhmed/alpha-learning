export const START_FUND = 10000
export const PAY = {
  lesson: 1000,
  puzzle: 1500,
  test: 6000,
  boss: 75000,
  callRight: 4000,
  callWrong: -2500,
  retake: -1000,
}
export const HINT_FACTOR = [1, 0.75, 0.5]
export const PRICES = { freeze: 20000, hint: 15000, look: 100000 }
export const MAX_FREEZES = 2
export const RUNNING_COST = 0.02

// Money for one award: base pay x world number; right calls shrink with hints used.
export function payout(kind, world, { hints = 0 } = {}) {
  if (!Object.hasOwn(PAY, kind)) throw new Error(`Unknown payout kind: ${kind}`)
  const factor = kind === 'callRight' ? HINT_FACTOR[hints] ?? HINT_FACTOR[HINT_FACTOR.length - 1] : 1
  return Math.round(PAY[kind] * world * factor) || 0
}
