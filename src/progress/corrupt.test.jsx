import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { levelById } from '@/content/worlds/index.js'
import { createStore, fund, inventory, STORAGE_KEY } from './store.js'

// Hand-edited or corrupted saves must never crash the app: each case below is loaded and
// Home, a lesson, the level test and a trade call are rendered over it.

function memoryStorage(raw) {
  const m = new Map(raw === undefined ? [] : [[STORAGE_KEY, raw]])
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

const now = () => new Date(2026, 11, 5, 10).getTime()
const L1 = 'w1-ch1'
const bank = levelById(L1).bank
const [q0, q1, q2, q3, q4] = bank
const order = (q) => q.options.map((_, i) => i)
const drawOf = (...qs) => qs.map((q) => ({ id: q.id, order: order(q) }))

// A valid save with chapter 1's lessons done, so its calls and test are open.
function base() {
  const storage = memoryStorage()
  const s = createStore(storage, { now: () => new Date(2026, 11, 1, 10).getTime() })
  for (const lesson of levelById(L1).lessons) s.completeLesson(lesson.id)
  return JSON.parse(storage.getItem(STORAGE_KEY))
}

const attempt = (over) => ({ n: 1, seed: 'hand', createdAt: 1, draw: drawOf(q0, q1, q2, q3, q4), answers: {}, startedAt: {}, ...over })
const withAttempt = (b, a) => ({ ...b, tests: { [L1]: { attempts: { [a.n ?? 1]: a }, passed: false, best: 0 } } })

const CASES = [
  ['an unfinished attempt with draw: []', (b) => withAttempt(b, attempt({ draw: [] }))],
  ['a finished attempt with draw: []', (b) => withAttempt(b, attempt({ draw: [], finished: { score: 3, passed: false, at: 2 } }))],
  ['a draw naming one question twice', (b) => withAttempt(b, attempt({ draw: drawOf(q0, q0, q1, q2, q3) }))],
  ['answers as an array', (b) => withAttempt(b, attempt({ answers: [0, 1, 2] }))],
  ['answers as a string', (b) => withAttempt(b, attempt({ answers: 'all right' }))],
  ['an answer that is not an option', (b) => withAttempt(b, attempt({ answers: { [q0.id]: 99, [q1.id]: -1 } }))],
  ['an answer to a question not in the draw', (b) => withAttempt(b, attempt({ draw: drawOf(q0, q1, q2, q3), answers: { [q4.id]: q4.answer } }))],
  ['a hint crossing out the right answer and a missing option', (b) => withAttempt(b, attempt({ hint: { questionId: q0.id, crossed: [q0.answer, 42] } }))],
  ['a hint on a question not in the draw', (b) => withAttempt(b, attempt({ draw: drawOf(q0, q1, q2, q3), hint: { questionId: q4.id, crossed: [0] } }))],
  ['a question start time far in the future', (b) => withAttempt(b, attempt({ startedAt: { [q0.id]: 8.64e15 } }))],
  ['test records as arrays', (b) => ({ ...b, tests: { [L1]: { attempts: [attempt({})], passed: 'yes', best: 'lots' } }, bosses: [1, 2] })],
  ['ledger amounts that are not numbers', (b) => ({ ...b, ledger: [...b.ledger, { id: 'x', kind: 'buy', amount: '5000', seq: 50 }, { id: 'y', kind: 'buy', amount: null, seq: 51 }, { id: 'z', kind: 'buy', amount: { n: 1 }, seq: 52 }, { id: 'w', amount: 5, seq: 'last' }] })],
  ['a ledger that is not an array', (b) => ({ ...b, ledger: { 'lesson:w1-ch1-l1': 1000 } })],
  ['ledger entries with the same id twice', (b) => ({ ...b, ledger: [...b.ledger, ...b.ledger] })],
  ['ledger entries that are not objects', (b) => ({ ...b, ledger: [null, 7, 'buy', [1], ...b.ledger] })],
  [
    'bad day keys',
    (b) => ({
      ...b,
      days: {
        firstDay: '0000-00-00',
        lastPlayed: '2026-13-45',
        settledThrough: '9999-99-99',
        coveredThrough: 'yesterday',
        streak: -3,
        played: { '2026-02-31': { lessons: ['w1-ch1-l1'] }, 20261201: { lessons: [] }, '2026-12-01': 'yes' },
      },
    }),
  ],
  ['day keys of the wrong type', (b) => ({ ...b, days: { ...b.days, firstDay: 20261201, lastPlayed: true, settledThrough: [], coveredThrough: {}, played: [] } })],
  ['every field of the wrong type', (b) => ({ ...b, days: 'x', tests: [], bosses: null, calls: 'x', lessons: [], activities: 5, notices: {}, looks: [], theme: 7, sound: 'loud', resetAt: 'never' })],
  ['an unknown look chosen', (b) => ({ ...b, theme: 'nope', looks: { nope: true } })],
  ['call records with bad fields', (b) => ({ ...b, calls: { [`${L1}:1`]: { seed: 5, startedAt: 'now' }, [`${L1}:2`]: { seed: 'x', startedAt: 1, answer: { guess: 'yes', right: 1, amount: '4000' } } } })],
  ['a call answer whose amount is not a number', (b) => ({ ...b, calls: { [`${L1}:1`]: { seed: 'x', startedAt: 1, answer: { guess: true, right: true, hints: 'two', amount: 'lots', at: 1 } } } })],
  ['notices of the wrong shape', (b) => ({ ...b, notices: [null, { id: 1 }, { text: 'no id' }, 'note'] })],
  ['an attempt filed under the wrong number', (b) => ({ ...b, tests: { [L1]: { attempts: { 3: attempt({ n: 1 }) }, passed: false, best: 0 } } })],
  ['not JSON', () => '{"version":1, oops'],
  ['JSON null', () => 'null'],
]

const raw = (make) => {
  const out = make(base())
  return typeof out === 'string' ? out : JSON.stringify(out)
}

function renderAt(path, storage) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App storage={storage} now={now} />
    </MemoryRouter>,
  )
}

let errors
beforeEach(() => {
  delete document.documentElement.dataset.look
  errors = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  errors.mockRestore()
})

describe('corrupted saved data', () => {
  describe.each(CASES)('%s', (_, make) => {
    it('the store loads and acts without throwing, with a sane fund and inventory', () => {
      const storage = memoryStorage(raw(make))
      const s = createStore(storage, { now })
      expect(() => {
        s.settle()
        s.completeLesson('w1-ch1-l1')
        const a = s.startTest('level', L1)
        if (a) {
          for (const d of a.draw) s.markQuestionShown('level', L1, d.id)
          s.useHint('level', L1, a.draw[0]?.id)
          for (const d of a.draw) s.answerTest('level', L1, d.id, 0)
          s.finishTest('level', L1)
        }
        s.viewCall(L1, 1)
        s.answerCall(L1, 1, true)
        s.buy('hint')
      }).not.toThrow()
      expect(Number.isFinite(fund(s.get()))).toBe(true)
      const held = inventory(s.get())
      expect(held.hints).toBeGreaterThanOrEqual(0)
      expect(held.freezes).toBeGreaterThanOrEqual(0)
    })

    it('renders Home, a lesson, the level test and a trade call', async () => {
      const text = raw(make)
      let view = renderAt('/', memoryStorage(text))
      expect(await screen.findByRole('list', { name: 'Worlds' })).toBeInTheDocument()
      view.unmount()

      view = renderAt('/lesson/w1-ch1-l1', memoryStorage(text))
      expect(await screen.findByRole('heading', { level: 1, name: levelById(L1).lessons[0].title })).toBeInTheDocument()
      view.unmount()

      view = renderAt(`/level/${L1}/test`, memoryStorage(text))
      expect(await screen.findByText(/Level test · Chapter 1/)).toBeInTheDocument()
      expect(screen.queryAllByRole('heading', { level: 1 }).length + screen.queryAllByText(/Finish this level’s lessons first/).length).toBeGreaterThan(0)
      view.unmount()

      view = renderAt(`/level/${L1}/call/1`, memoryStorage(text))
      expect(await screen.findByRole('heading', { level: 1, name: 'Profit or loss?' })).toBeInTheDocument()
      view.unmount()
      expect(errors).not.toHaveBeenCalled()
    })
  })
})
