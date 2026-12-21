export const PASS = { level: { n: 5, need: 4 }, boss: { n: 10, need: 8 } }
export const NUDGE_AT = 45
export const CALL_HINT_AT = [30, 60]

// Right answers in an attempt; answers map question id to the original option index.
export function scoreAttempt(bank, draw, answers) {
  const byId = new Map(bank.map((q) => [q.id, q]))
  return draw.filter((d) => answers[d.id] === byId.get(d.id)?.answer).length
}

export function passed(kind, score) {
  if (!Object.hasOwn(PASS, kind)) throw new Error(`Unknown test kind: ${kind}`)
  return score >= PASS[kind].need
}

// How many trade-call hints are open after this many seconds on the call.
export function hintsAt(seconds) {
  return CALL_HINT_AT.filter((t) => seconds >= t).length
}
