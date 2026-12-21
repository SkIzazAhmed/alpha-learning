import { STATIONS } from '@/content/stations.js'

export const STORAGE_KEY = 'alphaLearn.v1'

const defaultState = (theme = null) => ({ version: 2, theme, awards: {}, answers: {}, solved: {} })

function isPlainObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function defaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  } catch {
    // access itself can throw (Safari private mode, blocked cookies)
  }
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

function cleanAwards(raw) {
  const out = {}
  if (!isPlainObject(raw)) return out
  for (const s of STATIONS) {
    if (Object.hasOwn(raw, s.id) && raw[s.id] === 20) out[s.id] = 20
  }
  return out
}

function cleanAnswers(raw) {
  const out = {}
  if (!isPlainObject(raw)) return out
  for (const s of STATIONS) {
    if (!Object.hasOwn(raw, s.id) || !isPlainObject(raw[s.id])) continue
    const kept = {}
    s.quiz.forEach((q, i) => {
      const v = raw[s.id][i]
      if (Object.hasOwn(raw[s.id], i) && Number.isInteger(v) && v >= 0 && v < q.options.length) kept[i] = v
    })
    out[s.id] = kept
  }
  return out
}

// solved: {[stationId]: {[qIndex]: true}} — set by any right pick, first or retry.
function cleanSolved(raw) {
  const out = {}
  if (!isPlainObject(raw)) return out
  for (const s of STATIONS) {
    if (!Object.hasOwn(raw, s.id) || !isPlainObject(raw[s.id])) continue
    const kept = {}
    s.quiz.forEach((_, i) => {
      if (Object.hasOwn(raw[s.id], i) && raw[s.id][i] === true) kept[i] = true
    })
    out[s.id] = kept
  }
  return out
}

// Reads and cleans the saved object. Returns null when nothing usable is saved
// and undefined when storage itself cannot be read.
function readSaved(storage) {
  let raw
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return undefined
  }
  if (raw == null) return null
  try {
    const data = JSON.parse(raw)
    if (!isPlainObject(data) || data.version !== 2) return null
    return {
      version: 2,
      theme: typeof data.theme === 'string' ? data.theme : null,
      awards: cleanAwards(data.awards),
      answers: cleanAnswers(data.answers),
      solved: cleanSolved(data.solved),
    }
  } catch {
    return null
  }
}

function load(storage) {
  return readSaved(storage) || defaultState()
}

// Progress only grows, so two tabs' saves can be merged safely: awards and solved
// flags are unioned, and a first answer already on disk is the earliest one, so it wins.
function merge(disk, mine) {
  const answers = { ...mine.answers }
  for (const [id, saved] of Object.entries(disk.answers)) answers[id] = { ...answers[id], ...saved }
  const solved = { ...mine.solved }
  for (const [id, saved] of Object.entries(disk.solved)) solved[id] = { ...solved[id], ...saved }
  return {
    version: 2,
    theme: mine.theme,
    awards: { ...disk.awards, ...mine.awards },
    answers,
    solved,
  }
}

export function createProgress(storage = defaultStorage()) {
  let state = load(storage)
  const listeners = new Set()
  const notify = () => listeners.forEach((fn) => fn(state))

  function write(next) {
    state = next
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // keep working in memory for this visit
    }
    notify()
  }

  // Re-read before writing so another tab's progress is kept, not overwritten.
  function commit(next) {
    const disk = readSaved(storage)
    write(disk ? merge(disk, next) : next)
  }

  // Another tab wrote the key: pick up its state.
  function onStorage(event) {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    const disk = readSaved(storage)
    if (disk === undefined) return
    state = disk || defaultState()
    notify()
  }
  const canListen = typeof window !== 'undefined' && typeof window.addEventListener === 'function'

  const known = (id) => STATIONS.some((s) => s.id === id)

  return {
    get: () => state,
    award(stationId, xp) {
      if (!known(stationId) || Object.hasOwn(state.awards, stationId)) return
      commit({ ...state, awards: { ...state.awards, [stationId]: xp } })
    },
    // Records the first pick (which alone decides XP) and marks the question
    // solved on any right pick, so a wrong first answer can still be fixed.
    answer(stationId, qIndex, choice) {
      const station = STATIONS.find((s) => s.id === stationId)
      const q = station?.quiz[qIndex]
      if (!q || !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return
      const mine = state.answers[stationId] || {}
      const solvedHere = state.solved[stationId] || {}
      const first = !Object.hasOwn(mine, qIndex)
      const solves = choice === q.answer && solvedHere[qIndex] !== true
      if (!first && !solves) return
      commit({
        ...state,
        answers: first ? { ...state.answers, [stationId]: { ...mine, [qIndex]: choice } } : state.answers,
        solved: solves ? { ...state.solved, [stationId]: { ...solvedHere, [qIndex]: true } } : state.solved,
      })
    },
    setTheme(themeId) {
      commit({ ...state, theme: themeId })
    },
    reset() {
      write(defaultState(state.theme))
    },
    subscribe(fn) {
      if (listeners.size === 0 && canListen) window.addEventListener('storage', onStorage)
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
        if (listeners.size === 0 && canListen) window.removeEventListener('storage', onStorage)
      }
    },
  }
}

// Everything a look needs to show about one station.
// earned/right count only first answers (XP); solved/tasks count any right pick.
export function stationProgress(state, station) {
  const mine = state.answers[station.id] || {}
  const fixed = state.solved?.[station.id] || {}
  const firstRight = station.quiz.map((q, i) => Object.hasOwn(mine, i) && mine[i] === q.answer)
  const solved = station.quiz.map((_, i) => firstRight[i] || fixed[i] === true)
  const right = firstRight.filter(Boolean).length
  const quizSolved = solved.filter(Boolean).length
  const challengeDone = Object.hasOwn(state.awards, station.id)
  const challengeXp = challengeDone ? Number(state.awards[station.id]) || 0 : 0
  return {
    firstPick: station.quiz.map((_, i) => (Object.hasOwn(mine, i) ? mine[i] : null)),
    earned: challengeXp + 10 * right,
    max: station.challenge.xp + 10 * station.quiz.length,
    right,
    solved,
    quizSolved,
    quizTotal: station.quiz.length,
    tasksDone: quizSolved + (challengeDone ? 1 : 0),
    tasksTotal: station.quiz.length + 1,
    challengeDone,
    done: challengeDone && quizSolved === station.quiz.length,
  }
}

export function xpOf(state) {
  return STATIONS.reduce((xp, s) => xp + stationProgress(state, s).earned, 0)
}

export function isStationDone(state, station) {
  return stationProgress(state, station).done
}

export function nextStation(state) {
  return STATIONS.find((s) => !isStationDone(state, s)) || STATIONS[STATIONS.length - 1]
}
