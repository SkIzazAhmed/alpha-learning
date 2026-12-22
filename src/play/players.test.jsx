import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, cleanup, within, renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { StoreProvider, useStore } from '@/progress/StoreProvider.jsx'
import { createStore, fund, inventory, STORAGE_KEY } from '@/progress/store.js'
import { makeCall } from '@/game/calls.js'
import { LEVELS, levelById, bossByWorld } from '@/content/worlds/index.js'
import TestPlayer from './TestPlayer.jsx'
import CallPlayer from './CallPlayer.jsx'
import { useClock } from './useClock.js'

vi.mock('./sound.js', () => ({ playBlip: vi.fn() }))

const L1 = 'w1-ch1'
const LESSONS = new Map(LEVELS.flatMap((level) => level.lessons.map((lesson) => [lesson.id, lesson])))

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

// One wall clock shared by the store and the players; tick() also runs the fake timers.
let t
const now = () => t
function tick(seconds) {
  act(() => {
    for (let i = 0; i < seconds; i++) {
      t += 1000
      vi.advanceTimersByTime(1000)
    }
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  t = new Date(2026, 11, 1, 10).getTime()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

let api
function Probe() {
  api = useStore()
  return null
}
function renderIn(ui, storage) {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider storage={storage} now={now}>
        <Probe />
        {ui}
      </StoreProvider>
    </MemoryRouter>,
  )
}

// A saved game with the given levels' lessons done (and tests passed), plus extra money.
function prepared({ lessons = [L1], passed = [], extra = 0, hints = 0 } = {}) {
  const storage = memoryStorage()
  if (extra) {
    const blank = createStore(storage, { now }).get()
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...blank, ledger: [{ id: 'extra', kind: 'seed', amount: extra, seq: 0 }] }))
  }
  const s = createStore(storage, { now })
  for (const id of new Set([...lessons, ...passed])) for (const lesson of levelById(id).lessons) s.completeLesson(lesson.id)
  for (const id of passed) {
    const bank = levelById(id).bank
    const a = s.startTest('level', id)
    for (const d of a.draw) s.answerTest('level', id, d.id, bank.find((q) => q.id === d.id).answer)
    s.finishTest('level', id)
  }
  for (let i = 0; i < hints; i++) s.buy('hint')
  return storage
}

const click = (name) => fireEvent.click(screen.getByRole('button', { name }))
const live = () => document.querySelector('[aria-live="polite"][data-announcer]').textContent

describe('useClock', () => {
  it('counts whole seconds from the start time by the wall clock, ticking each second', () => {
    const start = t
    const { result } = renderHook(() => useClock(start, now))
    expect(result.current).toBe(0)
    tick(3)
    expect(result.current).toBe(3)
    // Time spent away (no timers ran) still counts.
    act(() => {
      t += 120000
      vi.advanceTimersByTime(1000)
    })
    expect(result.current).toBe(123)
  })

  it('ticks on the whole-second boundary since the start, not a second after mounting', () => {
    const start = t - 29500
    const { result } = renderHook(() => useClock(start, now))
    expect(result.current).toBe(29)
    act(() => {
      t += 500
      vi.advanceTimersByTime(500)
    })
    expect(result.current).toBe(30)
  })

  it('catches up as soon as the page is shown again', () => {
    const start = t
    const { result } = renderHook(() => useClock(start, now))
    act(() => {
      t += 45300 // timers held back while the page was hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current).toBe(45)
  })

  it('is 0 without a start time', () => {
    const { result } = renderHook(() => useClock(undefined, now))
    expect(result.current).toBe(0)
  })
})

describe('CallPlayer', () => {
  const template = levelById(L1).calls[0]
  const callOf = () => makeCall(template, api.state.calls[`${L1}:1`].seed)
  const reward = () => screen.getByText(/^Right call:/).textContent

  it('opens hint 1 at 30 s and hint 2 at 60 s; the reward goes $4,000 → $3,000 → $2,000', () => {
    renderIn(<CallPlayer levelId={L1} n={1} />, prepared())
    expect(screen.getByRole('heading', { level: 1, name: 'Profit or loss?' })).toBeInTheDocument()
    expect(screen.getByText(template.setup)).toBeInTheDocument()
    expect(reward()).toContain('+$4,000')
    expect(reward()).toContain('−$2,500')
    expect(screen.queryByText(/Hint 1/)).toBeNull()
    expect(screen.getByRole('timer')).toHaveTextContent('0:00')

    tick(29)
    expect(screen.queryByText(/Hint 1/)).toBeNull()
    tick(1)
    expect(screen.getByText(template.h1)).toBeInTheDocument()
    expect(reward()).toContain('+$3,000')
    expect(live()).toMatch(/Hint 1/)
    expect(screen.getByRole('timer')).toHaveTextContent('0:30')

    tick(30)
    expect(screen.getByText(template.h2)).toBeInTheDocument()
    expect(reward()).toContain('+$2,000')
    expect(live()).toMatch(/Hint 2/)

    const before = fund(api.state)
    click(callOf().profit ? 'Profit' : 'Loss')
    expect(screen.getByText('Good call')).toBeInTheDocument()
    expect(fund(api.state)).toBe(before + 2000)
  })

  it('the shown reward drops at 30.0 s, matching what the store pays, even when reopened mid-second', () => {
    const storage = prepared()
    const s = createStore(storage, { now })
    s.viewCall(L1, 1)
    t += 29500 // reopened half a second before the first hint
    renderIn(<CallPlayer levelId={L1} n={1} />, storage)
    expect(reward()).toContain('+$4,000')
    act(() => {
      t += 600
      vi.advanceTimersByTime(600)
    })
    expect(reward()).toContain('+$3,000')
    const before = fund(api.state)
    click(callOf().profit ? 'Profit' : 'Loss')
    expect(fund(api.state)).toBe(before + 3000)
  })

  it('reloading mid-call shows the same facts and keeps the clock running', () => {
    const storage = prepared()
    renderIn(<CallPlayer levelId={L1} n={1} />, storage)
    const facts = callOf().facts
    for (const f of facts) expect(screen.getAllByText(f.v).length).toBeGreaterThan(0)
    tick(12)
    cleanup()
    t += 5000 // away from the page

    renderIn(<CallPlayer levelId={L1} n={1} />, storage)
    const grid = screen.getByRole('list', { name: 'Facts' })
    expect(within(grid).getAllByRole('listitem').map((li) => li.textContent)).toEqual(facts.map((f) => `${f.k}${f.v}`))
    expect(screen.getByRole('timer')).toHaveTextContent('0:17')
  })

  it('a wrong answer shows −$2,500 and the working; a second visit offers practice only', () => {
    const storage = prepared()
    renderIn(<CallPlayer levelId={L1} n={1} />, storage)
    const call = callOf()
    const before = fund(api.state)
    click(call.profit ? 'Loss' : 'Profit')
    expect(screen.getByText('Wrong call')).toBeInTheDocument()
    expect(screen.getByText('−$2,500')).toBeInTheDocument()
    expect(screen.getByText(call.working)).toBeInTheDocument()
    expect(live()).toMatch(/Wrong call/)
    expect(fund(api.state)).toBe(before - 2500)
    expect(screen.queryByRole('button', { name: 'Profit' })).toBeNull()
    cleanup()

    renderIn(<CallPlayer levelId={L1} n={1} />, storage)
    expect(screen.getByText('Wrong call')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Profit' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Loss' })).toBeNull()
    click('Practice with new numbers')
    expect(screen.getByText(/Practice: no money/)).toBeInTheDocument()
    const ledgerBefore = api.state.ledger.length
    click('Profit')
    expect(screen.getByText(/^(Right|Wrong), for practice$/)).toBeInTheDocument()
    expect(fund(api.state)).toBe(before - 2500)
    expect(api.state.ledger).toHaveLength(ledgerBefore)
    expect(api.state.calls[`${L1}:1`].answer.right).toBe(false) // the first answer stands
    expect(screen.getByRole('button', { name: 'Practice with new numbers' })).toBeInTheDocument()
  })

  it('practice rounds use fresh numbers each time', () => {
    const storage = prepared()
    renderIn(<CallPlayer levelId={L1} n={2} />, storage)
    click('Profit')
    const seen = new Set()
    const workings = new Set()
    for (let i = 0; i < 6; i++) {
      click('Practice with new numbers')
      seen.add(screen.getByRole('list', { name: 'Facts' }).textContent)
      click('Loss')
      // The result is worked on the practice numbers, not the saved ones.
      workings.add(document.querySelector('[data-working]').textContent)
    }
    expect(seen.size).toBeGreaterThan(1)
    expect(workings.size).toBeGreaterThan(1)
  })

  it('says what to finish first while the calls are locked', () => {
    renderIn(<CallPlayer levelId={L1} n={1} />, prepared({ lessons: [] }))
    expect(screen.getByText(/Finish this level’s lessons first/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Profit' })).toBeNull()
    expect(api.state.calls).toEqual({})
  })
})

describe('TestPlayer', () => {
  const bank = levelById(L1).bank
  const attemptOf = (kind = 'level', id = L1) => {
    const record = kind === 'level' ? api.state.tests[id] : api.state.bosses[String(id)]
    return record.attempts[Math.max(...Object.keys(record.attempts).map(Number))]
  }
  const questionOf = (qid, b = bank) => b.find((q) => q.id === qid)
  const optionButtons = () => screen.getAllByRole('button').filter((b) => b.dataset.option !== undefined)

  // Answers the shown question right or wrong, then moves on.
  function answer(right, b = bank, kind = 'level', id = L1) {
    const a = attemptOf(kind, id)
    const k = Number(screen.getByText(/^Question \d+ of/).textContent.match(/\d+/)[0]) - 1
    const q = questionOf(a.draw[k].id, b)
    const pick = right ? q.answer : (q.answer + 1) % q.options.length
    click(q.options[pick])
    click(k === a.draw.length - 1 ? 'See my score' : 'Next question')
  }

  it('a shown question taken out of the bank does not trap the player: new questions are drawn free', () => {
    const ui = <TestPlayer kind="level" id={L1} />
    const storage = prepared()
    const { rerender } = renderIn(ui, storage)
    const a = attemptOf()
    const i = bank.findIndex((q) => q.id === a.draw[0].id)
    const [removed] = bank.splice(i, 1)
    try {
      rerender(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <StoreProvider storage={storage} now={now}>
            <Probe />
            <TestPlayer kind="level" id={L1} />
          </StoreProvider>
        </MemoryRouter>,
      )
      expect(screen.getByRole('heading', { level: 1, name: 'This question was taken out of the test' })).toBeInTheDocument()
      const before = fund(api.state)
      click('Draw new questions')
      const b = attemptOf()
      expect(b.draw.some((d) => d.id === removed.id)).toBe(false)
      expect(screen.getByText('Question 1 of 5')).toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1, name: questionOf(b.draw[0].id).q })).toBeInTheDocument()
      expect(fund(api.state)).toBe(before)
    } finally {
      bank.splice(i, 0, removed)
    }
  })

  it('shows the options in draw order, passes with 4 right and pays $6,000 once', () => {
    renderIn(<TestPlayer kind="level" id={L1} />, prepared())
    const a = attemptOf()
    expect(screen.getByText('Question 1 of 5')).toBeInTheDocument()
    const q = questionOf(a.draw[0].id)
    expect(screen.getByRole('heading', { level: 1, name: q.q })).toBeInTheDocument()
    expect(optionButtons().map((b) => b.textContent)).toEqual(a.draw[0].order.map((i) => q.options[i]))

    const before = fund(api.state)
    click(q.options[q.answer])
    expect(live()).toMatch(/^Right/)
    expect(screen.getByText(q.explain)).toBeInTheDocument()
    expect(optionButtons().every((b) => b.disabled)).toBe(true)
    click('Next question')
    answer(true)
    answer(true)
    answer(true)
    answer(false)

    expect(screen.getByRole('heading', { level: 1, name: '4 of 5' })).toBeInTheDocument()
    expect(screen.getByText('+$6,000')).toBeInTheDocument()
    expect(fund(api.state)).toBe(before + 6000)
    expect(screen.getByText(new RegExp(levelById('w1-ch2').title))).toBeInTheDocument()
  })

  it('failing, then retaking, states the $1,000 fee and draws none of the previous 5', () => {
    renderIn(<TestPlayer kind="level" id={L1} />, prepared())
    const first = attemptOf().draw.map((d) => d.id)
    for (let i = 0; i < 5; i++) answer(i < 2)
    expect(screen.getByRole('heading', { level: 1, name: '2 of 5' })).toBeInTheDocument()
    expect(screen.getByText(/You need 4 to pass/)).toBeInTheDocument()
    const notes = screen.getByRole('link', { name: 'Look at the notes first' })
    expect(notes.getAttribute('href')).toMatch(/^\/lesson\/w1-ch1-l\d$/)

    click('Retake with new questions')
    expect(screen.getByText(/costs \$1,000/)).toBeInTheDocument()
    const before = fund(api.state)
    click('Start retake')
    expect(fund(api.state)).toBe(before - 1000)
    expect(screen.getByText('Question 1 of 5')).toBeInTheDocument()
    const second = attemptOf().draw.map((d) => d.id)
    expect(second).toHaveLength(5)
    expect(second.filter((id) => first.includes(id))).toEqual([])
  })

  it('reloading mid-test resumes the same draw at the next unanswered question', () => {
    const storage = prepared()
    renderIn(<TestPlayer kind="level" id={L1} />, storage)
    answer(true)
    const q2 = questionOf(attemptOf().draw[1].id)
    click(q2.options[q2.answer]) // answered, not moved on
    const draw = attemptOf().draw
    cleanup()

    renderIn(<TestPlayer kind="level" id={L1} />, storage)
    expect(attemptOf().draw).toEqual(draw)
    expect(screen.getByText('Question 3 of 5')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '2 right out of 2 answered' })).toBeInTheDocument()
  })

  it('a revisit after a fail goes to the retake screen without charging', () => {
    const storage = prepared()
    renderIn(<TestPlayer kind="level" id={L1} />, storage)
    for (let i = 0; i < 5; i++) answer(false)
    cleanup()
    renderIn(<TestPlayer kind="level" id={L1} />, storage)
    const before = fund(api.state)
    expect(screen.getByText(/Last try: 0 of 5/)).toBeInTheDocument()
    expect(screen.getByText(/costs \$1,000/)).toBeInTheDocument()
    expect(fund(api.state)).toBe(before)
  })

  it('after a pass, a failed practice attempt offers a free retake and charges nothing', () => {
    const storage = prepared()
    renderIn(<TestPlayer kind="level" id={L1} />, storage)
    for (let i = 0; i < 5; i++) answer(true)
    cleanup()
    renderIn(<TestPlayer kind="level" id={L1} />, storage)
    click('Start retake')
    for (let i = 0; i < 5; i++) answer(false)
    click('Retake with new questions')
    expect(screen.getByText(/a retake is free and pays nothing/)).toBeInTheDocument()
    expect(screen.queryByText(/costs \$/)).toBeNull()
    const before = fund(api.state)
    click('Start retake')
    expect(screen.getByText('Question 1 of 5')).toBeInTheDocument()
    expect(fund(api.state)).toBe(before)
  })

  it('nudges at 45 s with the lesson the question comes from', () => {
    renderIn(<TestPlayer kind="level" id={L1} />, prepared())
    const lesson = LESSONS.get(questionOf(attemptOf().draw[0].id).lesson)
    tick(44)
    expect(screen.queryByText(/Stuck\?/)).toBeNull()
    tick(1)
    const box = screen.getByText(/This question comes from/, { ignore: 'script, style, [data-announcer]' })
    expect(box).toHaveTextContent(/^Stuck\?/)
    expect(box).toHaveTextContent(lesson.title)
    expect(live()).toMatch(lesson.title)
  })

  it('the shop hint crosses out exactly two wrong options and is disabled after one use', () => {
    renderIn(<TestPlayer kind="level" id={L1} />, prepared({ extra: 100000, hints: 2 }))
    const q = questionOf(attemptOf().draw[0].id)
    click('Use hint (2 left)')
    const crossed = screen.getAllByRole('button', { name: /crossed out/ })
    expect(crossed).toHaveLength(2)
    for (const b of crossed) {
      expect(b).toBeDisabled()
      expect(b.textContent).not.toContain(q.options[q.answer])
    }
    expect(screen.getByRole('button', { name: 'Use hint (1 left)' })).toBeDisabled()
    expect(inventory(api.state).hints).toBe(1)
    expect(live()).toMatch(/crossed out/)
    click(q.options[q.answer])
    click('Next question')
    expect(screen.getByRole('button', { name: 'Use hint (1 left)' })).toBeDisabled()
    expect(screen.queryAllByRole('button', { name: /crossed out/ })).toHaveLength(0)
  })

  it('without hints the hint button is disabled', () => {
    renderIn(<TestPlayer kind="level" id={L1} />, prepared())
    expect(screen.getByRole('button', { name: 'Use hint (0 left)' })).toBeDisabled()
  })

  it('says what to do first while the test is locked', () => {
    renderIn(<TestPlayer kind="level" id="w1-ch2" />, prepared({ lessons: ['w1-ch2'] }))
    expect(screen.getByText(new RegExp(`Pass ${levelById(L1).title}`))).toBeInTheDocument()
    expect(screen.queryByText(/^Question/)).toBeNull()
  })

  it('the boss draws 10, needs 8, and its retake is free', () => {
    const ids = ['w1-ch1', 'w1-ch2', 'w1-ch3']
    const boss = bossByWorld(1).bank
    renderIn(<TestPlayer kind="boss" id={1} />, prepared({ lessons: ids, passed: ids }))
    expect(screen.getByText('Question 1 of 10')).toBeInTheDocument()
    expect(screen.getByText(/get 8 of 10 to pass/)).toBeInTheDocument()
    for (let i = 0; i < 10; i++) answer(i < 7, boss, 'boss', 1)
    expect(screen.getByRole('heading', { level: 1, name: '7 of 10' })).toBeInTheDocument()
    expect(screen.getByText(/You need 8 to pass/)).toBeInTheDocument()
    click('Retake with new questions')
    expect(screen.getByText(/Boss retakes are free/)).toBeInTheDocument()
    const before = fund(api.state)
    click('Start retake')
    expect(fund(api.state)).toBe(before)
    expect(screen.getByText('Question 1 of 10')).toBeInTheDocument()
  })

  it('a boss clear pays $75,000', () => {
    const ids = ['w1-ch1', 'w1-ch2', 'w1-ch3']
    const boss = bossByWorld(1).bank
    renderIn(<TestPlayer kind="boss" id={1} />, prepared({ lessons: ids, passed: ids }))
    const before = fund(api.state)
    for (let i = 0; i < 10; i++) answer(i < 8, boss, 'boss', 1)
    expect(screen.getByText('+$75,000')).toBeInTheDocument()
    expect(fund(api.state)).toBe(before + 75000)
    expect(screen.getByText(/World 2/)).toBeInTheDocument()
  })
})
