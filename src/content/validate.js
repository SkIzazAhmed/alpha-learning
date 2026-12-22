import { makeCall } from '../game/calls.js'
import { LEVELS } from './worlds/index.js'

const MAX_NOTE_WORDS = 150
const MIN_BANK = 15
const MIN_BOSS_BANK = 30
const CALL_SEEDS = 200
// No single length rank (longest, 2nd longest, … counted from either end; ties share a rank)
// may hold the right answer in more than this share of a set, so length alone can't give it away.
const MAX_RANK_SHARE = 0.4
export const LABS = ['build-alpha', 'fitness', 'turnover', 'overfit', 'drawdown', 'diversity']

const filled = (s) => typeof s === 'string' && s.trim().length > 0
const wordCount = (notes) => notes.join(' ').split(/\s+/).filter(Boolean).length

// Options: 3–5 distinct non-empty strings; exactly one right answer (one in-range index).
function choiceErrors(where, { options, answer, explain }) {
  const errors = []
  if (!Array.isArray(options) || options.length < 3 || options.length > 5) {
    errors.push(`${where}: needs 3–5 options`)
  } else {
    if (!options.every(filled)) errors.push(`${where}: has an empty option`)
    if (new Set(options).size !== options.length) errors.push(`${where}: has two identical options`)
    if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) {
      errors.push(`${where}: answer must be one index into options`)
    }
  }
  if (!filled(explain)) errors.push(`${where}: needs an explain`)
  return errors
}

const ordinal = (n) => (n === 1 ? '' : `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'} `)

// The right option's rank by length, from the top and from the bottom (0 = longest / shortest).
// Null when the options are malformed; choiceErrors reports that case.
function lengthRanks({ options, answer }) {
  if (!Array.isArray(options) || !options.every((o) => typeof o === 'string')) return null
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) return null
  const lengths = [...new Set(options.map((o) => o.length))].sort((x, y) => y - x)
  const top = lengths.indexOf(options[answer].length)
  return { top, bottom: lengths.length - 1 - top }
}

function lengthRankErrors(questions, label) {
  const ranks = questions.map(lengthRanks).filter(Boolean)
  const errors = []
  for (const [end, word] of [['top', 'longest'], ['bottom', 'shortest']]) {
    const counts = new Map()
    for (const r of ranks) counts.set(r[end], (counts.get(r[end]) ?? 0) + 1)
    for (const [rank, hits] of [...counts].sort((x, y) => x[0] - y[0])) {
      if (hits > MAX_RANK_SHARE * questions.length) {
        errors.push(
          `${label}: right answer is the ${ordinal(rank + 1)}${word} option in ${hits} of ${questions.length}, at most ${MAX_RANK_SHARE * 100}%`,
        )
      }
    }
  }
  return errors
}

function questionErrors(bank, lessonIds, minSize, label) {
  const errors = []
  if (!Array.isArray(bank) || bank.length < minSize) {
    return [`${label}: bank needs at least ${minSize} questions, has ${bank?.length ?? 0}`]
  }
  const seen = new Set()
  for (const q of bank) {
    if (seen.has(q.id)) errors.push(`${label}: duplicate question id ${q.id}`)
    seen.add(q.id)
    if (!filled(q.q)) errors.push(`${q.id}: needs question text`)
    errors.push(...choiceErrors(q.id, q))
    if (!lessonIds.has(q.lesson)) errors.push(`${q.id}: lesson ${q.lesson} is not a lesson here`)
  }
  errors.push(...lengthRankErrors(bank, `${label} bank`))
  return errors
}

function activityErrors(where, a) {
  switch (a.type) {
    case 'mcq':
      return [...(filled(a.q) ? [] : [`${where}: needs question text`]), ...choiceErrors(where, a)]
    case 'order':
      return [
        ...(filled(a.prompt) ? [] : [`${where}: needs a prompt`]),
        ...(Array.isArray(a.steps) && a.steps.length >= 3 && a.steps.every(filled) && new Set(a.steps).size === a.steps.length
          ? [] : [`${where}: needs 3+ distinct steps`]),
        ...(filled(a.explain) ? [] : [`${where}: needs an explain`]),
      ]
    case 'match':
      return [
        ...(filled(a.prompt) ? [] : [`${where}: needs a prompt`]),
        ...(Array.isArray(a.pairs) && a.pairs.length >= 3 && a.pairs.every((p) => p.length === 2 && p.every(filled))
          ? [] : [`${where}: needs 3+ term/meaning pairs`]),
        ...(filled(a.explain) ? [] : [`${where}: needs an explain`]),
      ]
    case 'sim':
      return [
        ...(LABS.includes(a.lab) ? [] : [`${where}: unknown lab ${a.lab}`]),
        ...(filled(a.task) ? [] : [`${where}: needs a task`]),
      ]
    default:
      return [`${where}: unknown activity type ${a.type}`]
  }
}

function lessonErrors(lesson) {
  const errors = []
  const id = lesson.id
  if (!filled(lesson.title)) errors.push(`${id}: needs a title`)
  if (!Array.isArray(lesson.notes) || lesson.notes.length === 0 || !lesson.notes.every(filled)) {
    errors.push(`${id}: needs notes`)
  } else if (wordCount(lesson.notes) > MAX_NOTE_WORDS) {
    errors.push(`${id}: notes have ${wordCount(lesson.notes)} words, at most ${MAX_NOTE_WORDS}`)
  }
  if (!filled(lesson.example)) errors.push(`${id}: needs an example`)
  if (!filled(lesson.remember)) errors.push(`${id}: needs a remember line`)
  if (!Array.isArray(lesson.activities) || lesson.activities.length === 0) {
    errors.push(`${id}: needs at least one activity`)
  } else {
    lesson.activities.forEach((a, i) => errors.push(...activityErrors(`${id} activity ${i + 1}`, a)))
  }
  return errors
}

function callErrors(t) {
  const errors = []
  if (!filled(t.h1)) errors.push(`${t.id}: needs h1`)
  if (!filled(t.h2)) errors.push(`${t.id}: needs h2`)
  if (!filled(t.setup) || !filled(t.ask)) errors.push(`${t.id}: needs setup and ask`)
  for (let seed = 0; seed < CALL_SEEDS; seed++) {
    try {
      const call = makeCall(t, seed)
      if (typeof call.profit !== 'boolean') {
        errors.push(`${t.id}: seed ${seed} gives no definite profit/loss answer`)
        break
      }
    } catch (e) {
      errors.push(`${t.id}: seed ${seed} throws (${e.message})`)
      break
    }
  }
  return errors
}

// Returns a list of problems; empty when the level is valid.
export function validateLevel(level) {
  const errors = []
  const lessons = level.lessons ?? []
  if (lessons.length < 3 || lessons.length > 4) errors.push(`${level.id}: needs 3–4 lessons, has ${lessons.length}`)
  const ids = lessons.map((l) => l.id)
  if (new Set(ids).size !== ids.length) errors.push(`${level.id}: duplicate lesson ids`)
  for (const lesson of lessons) errors.push(...lessonErrors(lesson))
  const puzzles = lessons.flatMap((l) => l.activities ?? []).filter((a) => a.type === 'order' || a.type === 'match')
  if (puzzles.length === 0) errors.push(`${level.id}: needs at least one puzzle (order or match)`)
  const mcqs = lessons.flatMap((l) => l.activities ?? []).filter((a) => a.type === 'mcq')
  errors.push(...lengthRankErrors(mcqs, `${level.id} lesson mcqs`))
  errors.push(...questionErrors(level.bank, new Set(ids), MIN_BANK, level.id))
  const calls = level.calls ?? []
  if (calls.length < 1 || calls.length > 2) errors.push(`${level.id}: needs 1–2 call templates, has ${calls.length}`)
  for (const t of calls) errors.push(...callErrors(t))
  return errors
}

// boss: { world, bank }. Questions may name any lesson of any level in that world.
export function validateBoss(boss, levels = LEVELS) {
  const lessonIds = new Set(levels.filter((l) => l.world === boss.world).flatMap((l) => l.lessons.map((x) => x.id)))
  return questionErrors(boss.bank, lessonIds, MIN_BOSS_BANK, `boss ${boss.world}`)
}
