import { rng } from '../sim/random.js'

// Turns a number or string seed into a 32-bit integer (FNV-1a for strings).
export function seedOf(seed) {
  if (typeof seed === 'number') return seed | 0
  let h = 0x811c9dc5
  for (const ch of String(seed)) {
    h ^= ch.codePointAt(0)
    h = Math.imul(h, 0x01000193)
  }
  return h | 0
}

// Fisher-Yates shuffle of a copy, using the uniform source r.
function shuffled(items, r) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Draws n distinct questions; ids in avoid are used only to fill a shortfall.
// order[k] is the original option index shown in position k.
export function drawQuestions(bank, n, seed, avoid = []) {
  if (bank.length < n) throw new Error(`Question bank has ${bank.length} questions, need ${n}`)
  const r = rng(seedOf(seed))
  const skip = new Set(avoid)
  const fresh = shuffled(bank.filter((q) => !skip.has(q.id)), r)
  const chosen = fresh.length >= n
    ? fresh.slice(0, n)
    : [...fresh, ...shuffled(bank.filter((q) => skip.has(q.id)), r).slice(0, n - fresh.length)]
  return shuffled(chosen, r).map((q) => ({
    id: q.id,
    order: shuffled(q.options.map((_, i) => i), r),
  }))
}
