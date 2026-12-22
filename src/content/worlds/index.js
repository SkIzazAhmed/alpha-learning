import ch1 from './1/ch1.js'
import ch2 from './1/ch2.js'
import ch3 from './1/ch3.js'
import boss1 from './1/boss.js'

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

export const WORLDS = [
  { id: 1, name: 'Getting started', chapters: range(1, 3), available: true },
  { id: 2, name: 'Design and evaluation', chapters: range(4, 18), available: false },
  { id: 3, name: 'Extended topics', chapters: range(19, 25), available: false },
  { id: 4, name: 'Today on BRAIN', chapters: range(26, 33), available: false },
  { id: 5, name: 'A final word', chapters: [34], available: false },
]

// Levels of available worlds only, in play order.
export const LEVELS = [ch1, ch2, ch3]

// Boss banks of available worlds: { world, bank }.
export const BOSSES = [boss1]

export const worldById = (id) => WORLDS.find((w) => w.id === id)
export const levelById = (id) => LEVELS.find((l) => l.id === id)
export const bossByWorld = (id) => BOSSES.find((b) => b.world === id)

// The shape src/game/unlock.js reads: [{ id, levels: [{ id, lessons: [{ id }] }] }].
export function unlockWorlds() {
  return WORLDS.map((w) => ({
    id: w.id,
    levels: w.available
      ? LEVELS.filter((l) => l.world === w.id).map((l) => ({ id: l.id, lessons: l.lessons.map((x) => ({ id: x.id })) }))
      : [],
  }))
}
