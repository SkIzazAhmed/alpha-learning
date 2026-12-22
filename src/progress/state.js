// The saved AlphaLearn state: its default shape, cleaning what was read from storage,
// and merging two copies (two tabs) so nothing is lost or counted twice.
import { mergeLedgers } from '@/game/ledger.js'
import { addDays } from '@/game/days.js'

export const STORAGE_KEY = 'alphaLearn.v1'
export const VERSION = 1

const emptyDays = () => ({
  firstDay: null,
  lastPlayed: null,
  settledThrough: null,
  coveredThrough: null,
  streak: 0,
  played: {}, // every day played -> { lessons: [lessonId] }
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
// A real calendar day 'YYYY-MM-DD' (so not 2026-02-31 or 0000-00-00), else null.
const dayOrNull = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && addDays(v, 0) === v ? v : null)
const isEntry = (e) => isObject(e) && typeof e.id === 'string' && Number.isFinite(e.amount) && Number.isFinite(e.seq)

// ---- cleaning what was read: anything malformed is dropped, never trusted ----

const isInt = (v) => Number.isInteger(v)
const isNum = (v) => Number.isFinite(v)
const isCount = (v) => isInt(v) && v >= 0
// The entries of an object whose values pass keep (mapped by fix, which may return undefined to drop).
function cleanMap(v, fix) {
  const out = {}
  for (const [k, x] of Object.entries(obj(v))) {
    const y = fix(x, k)
    if (y !== undefined) out[k] = y
  }
  return out
}
const onlyTrue = (v) => cleanMap(v, (x) => (x === true ? true : undefined))

function cleanAnswer(a) {
  if (!isObject(a) || typeof a.guess !== 'boolean' || typeof a.right !== 'boolean' || !isNum(a.amount)) return undefined
  return { guess: a.guess, right: a.right, hints: isInt(a.hints) && a.hints >= 0 ? a.hints : 0, amount: a.amount, at: isNum(a.at) ? a.at : 0 }
}

function cleanCall(c) {
  if (!isObject(c) || typeof c.seed !== 'string' || !isNum(c.startedAt)) return undefined
  const answer = cleanAnswer(c.answer)
  return answer ? { seed: c.seed, startedAt: c.startedAt, answer } : { seed: c.seed, startedAt: c.startedAt }
}

const isDrawEntry = (d) => isObject(d) && typeof d.id === 'string' && Array.isArray(d.order) && d.order.every(isInt)
// A draw the players can show: at least one question, each drawn once.
const isDraw = (v) => Array.isArray(v) && v.length > 0 && v.every(isDrawEntry) && new Set(v.map((d) => d.id)).size === v.length

function cleanAttempt(a, key) {
  if (!isObject(a) || a.n !== Number(key) || !isInt(a.n) || a.n < 1) return undefined
  if (typeof a.seed !== 'string' || !isNum(a.createdAt) || !isDraw(a.draw)) return undefined
  const drawn = new Set(a.draw.map((d) => d.id))
  const inDraw = (fix) => (x, id) => (drawn.has(id) ? fix(x) : undefined)
  const out = {
    n: a.n,
    seed: a.seed,
    createdAt: a.createdAt,
    draw: a.draw.map((d) => ({ id: d.id, order: [...d.order] })),
    answers: cleanMap(a.answers, inDraw((x) => (isInt(x) ? x : undefined))),
    startedAt: cleanMap(a.startedAt, inDraw((x) => (isNum(x) ? x : undefined))),
  }
  const h = a.hint
  if (isObject(h) && drawn.has(h.questionId) && Array.isArray(h.crossed) && h.crossed.every(isInt)) {
    out.hint = { questionId: h.questionId, crossed: [...new Set(h.crossed)].sort((x, y) => x - y) }
  }
  if (a.finished !== undefined) {
    const f = a.finished
    if (!isObject(f) || !isInt(f.score) || typeof f.passed !== 'boolean') return undefined
    out.finished = { score: f.score, passed: f.passed, at: isNum(f.at) ? f.at : 0 }
  }
  return out
}

function cleanRecord(r) {
  if (!isObject(r)) return undefined
  return {
    attempts: cleanMap(r.attempts, cleanAttempt),
    passed: r.passed === true,
    best: isInt(r.best) && r.best >= 0 ? r.best : 0,
  }
}

function cleanPlayed(v) {
  const out = {}
  for (const [day, x] of Object.entries(obj(v))) {
    if (!dayOrNull(day) || !isObject(x)) continue
    out[day] = { lessons: Array.isArray(x.lessons) ? [...new Set(x.lessons.filter((id) => typeof id === 'string'))] : [] }
  }
  return out
}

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
    looks: { ...onlyTrue(data.looks), notebook: true },
    sound: data.sound === true,
    lessons: onlyTrue(data.lessons),
    activities: cleanMap(data.activities, (x) => (isObject(x) ? onlyTrue(x) : undefined)),
    calls: cleanMap(data.calls, cleanCall),
    tests: cleanMap(data.tests, cleanRecord),
    bosses: cleanMap(data.bosses, cleanRecord),
    // One entry per id (the first kept), in ledger order.
    ledger: Array.isArray(data.ledger) ? mergeLedgers(data.ledger.filter(isEntry), []) : [],
    days: {
      firstDay: dayOrNull(days.firstDay),
      lastPlayed: dayOrNull(days.lastPlayed),
      settledThrough: dayOrNull(days.settledThrough),
      coveredThrough: dayOrNull(days.coveredThrough),
      streak: isCount(days.streak) ? days.streak : 0,
      // The streak as of lastPlayed; absent until the first play.
      ...(isCount(days.playStreak) && { playStreak: days.playStreak }),
      played: cleanPlayed(days.played),
    },
    resetAt: Number.isFinite(data.resetAt) && data.resetAt > 0 ? data.resetAt : 0,
    notices: tidyNotices(Array.isArray(data.notices) ? data.notices.filter((n) => isObject(n) && typeof n.id === 'string' && typeof n.text === 'string').map((n) => (n.dismissed ? { id: n.id, text: n.text, dismissed: true } : { id: n.id, text: n.text })) : []),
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
  // The side that played the later day knows the streak as of it.
  const playStreak =
    a.lastPlayed === b.lastPlayed
      ? earlier(a.playStreak, b.playStreak)
      : later(a.lastPlayed, b.lastPlayed) === a.lastPlayed
        ? a.playStreak
        : b.playStreak
  return {
    ...(playStreak !== undefined && { playStreak }),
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
