// Applies R1's rules across devices after two copies are merged: a played day is never
// charged, and the streak counts every day played on any of them.
import { addDays } from '@/game/days.js'
import { has, mergeLedgers } from '@/game/ledger.js'

const RUN = 'run:'
const FREEZE_USE = 'use:freeze:'

// Gives back each running-cost charge on a day that was played. The half step in seq applies
// the refund right after its charge; the id names the charge, so it is given back once.
function refundPlayed(ledger, played) {
  const refunds = ledger
    .filter((e) => e.id.startsWith(RUN) && Object.hasOwn(played, e.id.slice(RUN.length)) && !has(ledger, `refund:${e.id}`))
    .map((e) => ({ id: `refund:${e.id}`, kind: 'refund', amount: -e.amount || 0, seq: e.seq + 0.5 }))
  return refunds.length ? mergeLedgers(ledger, refunds) : ledger
}

// Counts back from the latest day played (up to today) over played and frozen days.
function recountStreak(days, ledger, today) {
  const { played, lastPlayed, coveredThrough, settledThrough } = days
  const latest = Object.keys(played).filter((d) => d <= today).sort().at(-1)
  if (!latest) return days
  const frozen = new Set(ledger.filter((e) => e.id.startsWith(FREEZE_USE)).map((e) => e.id.slice(FREEZE_USE.length)))

  let count = 0
  for (let d = latest; Object.hasOwn(played, d) || frozen.has(d); d = addDays(d, -1)) {
    if (Object.hasOwn(played, d)) count += 1
  }
  let covered = latest
  for (let d = addDays(covered, 1); d < today && frozen.has(d); d = addDays(d, 1)) covered = d
  // A day after the coverage that is already settled was missed, which ended the streak.
  const next = addDays(covered, 1)
  const ended = next < today && settledThrough !== null && settledThrough >= next

  const out = {
    ...days,
    lastPlayed: lastPlayed > latest ? lastPlayed : latest,
    coveredThrough: coveredThrough > covered ? coveredThrough : covered,
    streak: ended ? 0 : count,
    playStreak: count,
  }
  return Object.keys(out).every((k) => out[k] === days[k]) ? days : out
}

// Returns the same state when nothing changes.
export function reconcile(state, today) {
  const ledger = refundPlayed(state.ledger, state.days.played)
  const days = recountStreak(state.days, ledger, today)
  return ledger === state.ledger && days === state.days ? state : { ...state, ledger, days }
}
