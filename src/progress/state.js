// The saved AlphaLearn state: its default shape, cleaning what was read from storage,
// and merging two copies (two tabs) so nothing is lost or counted twice.
import { mergeLedgers } from '@/game/ledger.js'

export const STORAGE_KEY = 'alphaLearn.v1'
export const VERSION = 1

const emptyDays = () => ({
  firstDay: null,
  lastPlayed: null,
  settledThrough: null,
  coveredThrough: null,
  streak: 0,
  played: {}, // day -> { lessons: [lessonId] }
})

export const defaultState = ({ theme = 'notebook', looks = { notebook: true }, sound = false } = {}) => ({
  version: VERSION,
  theme,
  looks: { ...looks, notebook: true },
  sound,
  lessons: {}, // lessonId -> true
  activities: {}, // lessonId -> { index: true }
  calls: {}, // 'levelId:n' -> { seed, startedAt, answer?: { guess, right, hints, amount, at } }
  tests: {}, // levelId -> { attempts: { n: attempt }, passed, best }
  bosses: {}, // worldId -> same shape as tests
  ledger: [],
  days: emptyDays(),
  notices: [], // { id, text, dismissed? }
  resetAt: 0, // when progress was last reset (ms); merge never mixes progress from before it
})

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const obj = (v) => (isObject(v) ? v : {})
const dayOrNull = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
const isEntry = (e) => isObject(e) && typeof e.id === 'string' && Number.isFinite(e.amount) && Number.isFinite(e.seq)

// Reads a saved JSON string; null when it is not a usable version-1 state.
export function parseSaved(raw) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isObject(data) || data.version !== VERSION) return null
  const base = defaultState()
  const days = obj(data.days)
  return {
    ...base,
    theme: typeof data.theme === 'string' ? data.theme : base.theme,
    looks: { ...obj(data.looks), notebook: true },
    sound: data.sound === true,
    lessons: obj(data.lessons),
    activities: obj(data.activities),
    calls: obj(data.calls),
    tests: obj(data.tests),
    bosses: obj(data.bosses),
    ledger: Array.isArray(data.ledger) ? data.ledger.filter(isEntry) : [],
    days: {
      firstDay: dayOrNull(days.firstDay),
      lastPlayed: dayOrNull(days.lastPlayed),
      settledThrough: dayOrNull(days.settledThrough),
      coveredThrough: dayOrNull(days.coveredThrough),
      streak: Number.isInteger(days.streak) && days.streak >= 0 ? days.streak : 0,
      played: obj(days.played),
    },
    resetAt: Number.isFinite(data.resetAt) && data.resetAt > 0 ? data.resetAt : 0,
    notices: tidyNotices(Array.isArray(data.notices) ? data.notices.filter((n) => isObject(n) && typeof n.id === 'string' && typeof n.text === 'string') : []),
  }
}

// Day keys sort as strings; null means "not yet".
const later = (a, b) => (a == null ? b : b == null ? a : a > b ? a : b)
const earlier = (a, b) => (a == null ? b : b == null ? a : a < b ? a : b)

// Merges map values key by key with pick(a, b) when both sides have the key.
function mergeMaps(a, b, pick) {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = Object.hasOwn(out, k) ? pick(out[k], v) : v
  return out
}

// The earliest-started record wins; an exact twin keeps whichever was answered.
function pickCall(a, b) {
  if (a.startedAt !== b.startedAt) return a.startedAt < b.startedAt ? a : b
  return a.answer ? a : b
}

// The earliest-created attempt wins; the same attempt seen by two tabs is combined.
function pickAttempt(a, b) {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? a : b
  return {
    ...a,
    answers: { ...b.answers, ...a.answers },
    startedAt: mergeMaps(a.startedAt, b.startedAt, Math.min),
    hint: a.hint ?? b.hint,
    finished: a.finished ?? b.finished,
  }
}

const pickRecord = (a, b) => ({
  attempts: mergeMaps(obj(a.attempts), obj(b.attempts), pickAttempt),
  passed: Boolean(a.passed || b.passed),
  best: Math.max(a.best || 0, b.best || 0),
})

function mergeDays(a, b) {
  // The side that covered the later day knows the streak; on a tie, a reset (lower) wins.
  const streak =
    a.coveredThrough === b.coveredThrough ? Math.min(a.streak, b.streak) : later(a.coveredThrough, b.coveredThrough) === a.coveredThrough ? a.streak : b.streak
  return {
    firstDay: earlier(a.firstDay, b.firstDay),
    lastPlayed: later(a.lastPlayed, b.lastPlayed),
    settledThrough: later(a.settledThrough, b.settledThrough),
    coveredThrough: later(a.coveredThrough, b.coveredThrough),
    streak,
    played: mergeMaps(a.played, b.played, (x, y) => ({ lessons: [...new Set([...x.lessons, ...y.lessons])] })),
  }
}

// Dismissed notices kept (the latest ones), so another tab's copy cannot bring them back.
export const KEEP_DISMISSED = 10

// One notice per id (dismissed if either copy is), in first-seen order, with only the
// latest KEEP_DISMISSED dismissed ones kept.
export function tidyNotices(...lists) {
  const byId = new Map()
  for (const n of lists.flat()) {
    const seen = byId.get(n.id)
    byId.set(n.id, seen ? { ...seen, dismissed: seen.dismissed || n.dismissed || undefined } : n)
  }
  const all = [...byId.values()].map(({ dismissed, ...n }) => (dismissed ? { ...n, dismissed } : n))
  let drop = all.filter((n) => n.dismissed).length - KEEP_DISMISSED
  return all.filter((n) => !(n.dismissed && drop-- > 0))
}

// Progress only grows, so two copies combine by union. `mine` keeps its settings.
// A copy from before the other's reset is dropped whole, so a stale tab cannot undo a reset.
export function merge(disk, mine) {
  const diskReset = disk.resetAt ?? 0
  const mineReset = mine.resetAt ?? 0
  if (diskReset > mineReset) return disk
  if (mineReset > diskReset) return mine
  return {
    version: VERSION,
    theme: mine.theme,
    looks: { ...disk.looks, ...mine.looks },
    sound: mine.sound,
    lessons: { ...disk.lessons, ...mine.lessons },
    activities: mergeMaps(disk.activities, mine.activities, (x, y) => ({ ...x, ...y })),
    calls: mergeMaps(disk.calls, mine.calls, pickCall),
    tests: mergeMaps(disk.tests, mine.tests, pickRecord),
    bosses: mergeMaps(disk.bosses, mine.bosses, pickRecord),
    ledger: mergeLedgers(disk.ledger, mine.ledger),
    days: mergeDays(disk.days, mine.days),
    notices: tidyNotices(disk.notices, mine.notices),
    resetAt: mineReset,
  }
}
