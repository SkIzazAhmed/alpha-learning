// Applies R1's rules across devices after two copies are merged: a day played or frozen on any
// of them is never charged, a freeze is not spent on a played day, and the streak counts every
// day played. A look bought on two devices is paid for once, and freezes bought beyond what can
// be held are given back.
import { addDays } from '@/game/days.js'
import { fundOf, has, mergeLedgers } from '@/game/ledger.js'
import { MAX_FREEZES } from '@/game/money.js'

const RUN = 'run:'
const FREEZE_USE = 'use:freeze:'
const FREEZE_BUY = 'buy:freeze:'
const LOOK_BUY = 'buy:look:'
// A purchase given back is 'refund:' + its id, so 'refund:buy:freeze:…' never starts with
// 'refund:freeze:' (a freeze given back for a played day).
export const refundIdOf = (buyId) => `refund:${buyId}`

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

// Gives back freezes used on played days, running costs charged for played or frozen days, a
// look bought again after its first purchase, and a freeze bought while as many as can be held
// were held. Entries go in ledger order, so each refund counts when the next one is worked out.
function refundCovered(ledger, played) {
  const frozen = frozenDays(ledger)
  const looks = new Set() // looks whose first purchase has been seen
  let held = 0 // freezes held: bought (and kept) + given back - used
  let out = ledger
  const giveBack = (entry) => {
    const id = refundIdOf(entry.id)
    if (!has(out, id)) out = mergeLedgers(out, [refundOf(id, entry, Math.max(0, removedBy(out, entry.id)))])
  }
  for (const entry of mergeLedgers(ledger, [])) {
    if (entry.id.startsWith(LOOK_BUY)) {
      const look = entry.id.slice(LOOK_BUY.length).split(':')[0]
      if (looks.has(look)) giveBack(entry)
      else looks.add(look)
    } else if (entry.id.startsWith(FREEZE_BUY)) {
      if (has(out, refundIdOf(entry.id))) continue
      if (held + 1 > MAX_FREEZES) giveBack(entry)
      else held += 1
    } else if (entry.id.startsWith(FREEZE_USE)) {
      held -= 1
      const day = entry.id.slice(FREEZE_USE.length)
      const id = `refund:freeze:${day}`
      if (Object.hasOwn(played, day) && !has(out, id)) out = mergeLedgers(out, [refundOf(id, entry, 0)])
      if (has(out, id)) held += 1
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
