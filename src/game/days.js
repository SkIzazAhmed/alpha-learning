import { RUNNING_COST, MAX_FREEZES } from './money.js'

const DAY_MS = 86400000
const toUtc = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10)
const pad = (n) => String(n).padStart(2, '0')

// Local calendar date of a Date, as 'YYYY-MM-DD'.
export function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(key, n) {
  return fromUtc(toUtc(key) + n * DAY_MS)
}

export function daysBetween(a, b) {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS)
}

// Days settled in one call at most, so a clock set years ahead cannot lock up the page.
export const MAX_SETTLE_DAYS = 400

// Charges or freezes every missed day after settledThrough and before today, at most
// MAX_SETTLE_DAYS of them per call (the next call goes on from there).
// A day is missed when it is on or after firstDay and is not lastPlayed. ids holds the ledger
// ids so far: a day already charged or frozen (see rewindDays) is not charged or frozen again.
export function settleDays(days, today, fundBefore, seqStart, ids = new Set()) {
  const { settledThrough, firstDay, lastPlayed, coveredThrough, streak } = days
  const same = { settledThrough, streak, coveredThrough, frozen: [], entries: [] }
  if (!firstDay || (settledThrough && today <= settledThrough)) return same

  let freezes = Math.min(days.freezes, MAX_FREEZES)
  let fund = fundBefore
  let seq = seqStart
  let nextStreak = streak
  let covered = coveredThrough
  const frozen = []
  const entries = []
  const first = settledThrough ? addDays(settledThrough, 1) : firstDay
  const start = first < firstDay ? firstDay : first
  const end = daysBetween(start, today) > MAX_SETTLE_DAYS ? addDays(start, MAX_SETTLE_DAYS) : today
  for (let d = start; d < end; d = addDays(d, 1)) {
    if (d === lastPlayed) continue
    if (ids.has('use:freeze:' + d)) {
      covered = d
      continue
    }
    if (ids.has('run:' + d)) {
      nextStreak = 0
      continue
    }
    if (freezes > 0) {
      freezes -= 1
      frozen.push(d)
      covered = d
      continue
    }
    nextStreak = 0
    const amount = -Math.round(fund * RUNNING_COST) || 0
    entries.push({ id: 'run:' + d, kind: 'run', amount, seq: seq++ })
    fund = Math.max(0, fund + amount)
  }
  return { settledThrough: addDays(end, -1), streak: nextStreak, coveredThrough: covered, frozen, entries }
}

// Stored days reach today or later only when the clock was ahead. Called before a play, this
// moves them back so the days from the last real play on can be settled and played again.
// playStreak is the streak as of lastPlayed, before any later settling ended it.
export function rewindDays(days, today) {
  const { firstDay, lastPlayed, coveredThrough, settledThrough, streak, playStreak = streak } = days
  if (!(lastPlayed > today || coveredThrough > today || settledThrough >= today)) return days
  const playedAhead = lastPlayed > today
  const anchor = lastPlayed && !playedAhead ? lastPlayed : today
  return {
    ...days,
    firstDay: firstDay > today ? today : firstDay,
    lastPlayed: playedAhead ? today : lastPlayed,
    coveredThrough: anchor,
    settledThrough: addDays(anchor, -1),
    // A play on the wrong date has replaced the earlier streak, so keep the one there is.
    streak: playedAhead ? streak : playStreak,
  }
}

// First play of a day extends the streak when yesterday was played or frozen; else it restarts at 1.
export function recordPlay(days, today) {
  const { lastPlayed, coveredThrough, streak } = days
  if (lastPlayed && today <= lastPlayed) return { lastPlayed, coveredThrough, streak }
  const next = coveredThrough === addDays(today, -1) ? streak + 1 : 1
  return { lastPlayed: today, coveredThrough: today, streak: next }
}
