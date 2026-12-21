import { START_FUND } from './money.js'

const byOrder = (a, b) => a.seq - b.seq || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export function has(ledger, id) {
  return ledger.some((entry) => entry.id === id)
}

export function addOnce(ledger, entry) {
  return has(ledger, entry.id) ? ledger : [...ledger, entry]
}

// Entries apply in seq order (ties by id); the fund never drops below 0 after any entry.
export function fundOf(ledger) {
  return [...ledger].sort(byOrder).reduce((fund, entry) => Math.max(0, fund + entry.amount), START_FUND)
}

export function mergeLedgers(a, b) {
  const merged = new Map()
  for (const entry of [...a, ...b]) if (!merged.has(entry.id)) merged.set(entry.id, entry)
  return [...merged.values()].sort(byOrder)
}
