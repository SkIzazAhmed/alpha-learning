// Applies R1's rules across devices after two copies are merged: a day played or frozen on any
// of them is never charged, a freeze is not spent on a played day, and the streak counts every
// day played.
import { addDays } from '@/game/days.js'
import { fundOf, has, mergeLedgers } from '@/game/ledger.js'

const RUN = 'run:'
const FREEZE_USE = 'use:freeze:'

const frozenDays = (ledger) => new Set(ledger.filter((e) => e.id.startsWith(FREEZE_USE)).map((e) => e.id.slice(FREEZE_USE.length)))

// A refund applies right after the entry it undoes (half a seq step later); its id names that
// entry, so it is given only once.
const refundOf = (id, entry, amount) => ({ id, kind: 'refund', amount, seq: entry.seq + 0.5 })

// What an entry really took from the fund, which the floor at $0 can make less than its amount.
function removedBy(ledger, id) {
  const ordered = mergeLedgers(ledger, [])
  const i = ordered.findIndex((e) => e.id === id)
  return fundOf(ordered.slice(0, i)) - fundOf(ordered.slice(0, i + 1))
}

// Gives back freezes used on played days, and running costs charged for played or frozen days.
// Charges go in ledger order, so each refund counts when the next charge is replayed.
function refundCovered(ledger, played) {
  const frozen = frozenDays(ledger)
  let out = ledger
  for (const entry of mergeLedgers(ledger, [])) {
    if (entry.id.startsWith(FREEZE_USE)) {
      const day = entry.id.slice(FREEZE_USE.length)
      const id = `refund:freeze:${day}`
      if (Object.hasOwn(played, day) && !has(out, id)) out = mergeLedgers(out, [refundOf(id, entry, 0)])
    } else if (entry.id.startsWith(RUN)) {
      const day = entry.id.slice(RUN.length)
      const id = `refund:${entry.id}`
      if (!(Object.hasOwn(played, day) || frozen.has(day)) || has(out, id)) continue
      const removed = removedBy(out, entry.id)
      if (removed > 0) out = mergeLedgers(out, [refundOf(id, entry, removed)])
    }
  }
  return out
}

// Counts back from the latest day played (up to today) over played and frozen days.
function recountStreak(days, ledger, today) {
  const { played, lastPlayed, coveredThrough, settledThrough } = days
  const latest = Object.keys(played).filter((d) => d <= today).sort().at(-1)
  if (!latest) return days
  const frozen = frozenDays(ledger)

  let count = 0
  for (let d = latest; Object.hasOwn(played, d) || frozen.has(d); d = addDays(d, -1)) {
    if (Object.hasOwn(played, d)) count += 1
  }
  let covered = latest
  for (let d = addDays(covered, 1); d < today && frozen.has(d); d = addDays(d, 1)) covered = d
  // A day after the coverage that is already settled was missed, which ended the streak.
  const next = addDays(covered, 1)
  const ended = next < today && settledThrough !== null && settledThrough >= next

  // A streak stored as of this day or a later one may have been carried over a clock that moved
  // back (rewindDays), past days this count cannot see: never count down from it.
  const streak = lastPlayed >= latest ? Math.max(count, days.playStreak ?? 0) : count

  const out = {
    ...days,
    lastPlayed: lastPlayed > latest ? lastPlayed : latest,
    coveredThrough: coveredThrough > covered ? coveredThrough : covered,
    streak: ended ? 0 : streak,
    playStreak: streak,
  }
  return Object.keys(out).every((k) => out[k] === days[k]) ? days : out
}

// Returns the same state when nothing changes.
export function reconcile(state, today) {
  const ledger = refundCovered(state.ledger, state.days.played)
  const days = recountStreak(state.days, ledger, today)
  return ledger === state.ledger && days === state.days ? state : { ...state, ledger, days }
}
