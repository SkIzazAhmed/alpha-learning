import { seedOf } from '@/game/draw.js'
import { rng } from '@/sim/random.js'

// Indexes 0..length-1 in an order fixed by key, so a re-render never reshuffles.
export function shuffledIndexes(length, key) {
  const r = rng(seedOf(key))
  const out = Array.from({ length }, (_, i) => i)
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// A tappable answer. Looks set --good and --bad; states are also marked by symbols and text.
export const CHOICE =
  'flex min-h-[52px] w-full items-center gap-2 break-words rounded-md border-2 bg-background px-3 py-2 text-left text-base font-semibold text-foreground'
export const IDLE = 'border-border'
export const RIGHT = 'border-[color:var(--good,#14693f)]'
export const WRONG = 'border-dashed border-[color:var(--bad,#b3202a)]'
export const PICKED = 'border-primary bg-muted'
