import { useState } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { StoreProvider, useStore } from '@/progress/StoreProvider.jsx'
import { createStore, fund } from '@/progress/store.js'
import { makeCall } from '@/game/calls.js'
import { levelById } from '@/content/worlds/index.js'
import { LABS as CONTENT_LABS } from '@/content/validate.js'
import { LABS, LAB_LOADERS } from '@/labs/index.js'
import LessonPlayer from './LessonPlayer.jsx'
import FundCounter from './FundCounter.jsx'
import { playBlip } from './sound.js'

vi.mock('./sound.js', () => ({ playBlip: vi.fn() }))

afterEach(() => {
  vi.mocked(playBlip).mockClear()
  delete window.matchMedia
})

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

let api
function Probe() {
  api = useStore()
  return null
}
function renderIn(ui, storage = memoryStorage(), now = undefined) {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider storage={storage} now={now}>
        <Probe />
        {ui}
      </StoreProvider>
    </MemoryRouter>,
  )
  return storage
}

const MCQ = { type: 'mcq', q: 'Which one is right?', options: ['Wrong A', 'Right one', 'Wrong B'], answer: 1, explain: 'Because it is right.' }
const ORDER = { type: 'order', prompt: 'Order the steps.', steps: ['First step', 'Second step', 'Third step'], explain: 'That is the order.' }
const MATCH = {
  type: 'match',
  prompt: 'Match them.',
  pairs: [['Term one', 'Meaning one'], ['Term two', 'Meaning two'], ['Term three', 'Meaning three']],
  explain: 'Those belong together.',
}
// A real lesson id (the store pays by content), with activities of our own.
const fixture = (activities, id = 'w1-ch1-l1') => ({
  id,
  title: 'A test lesson',
  notes: ['First note.', 'Second note.'],
  example: 'An example.',
  remember: 'Remember this line.',
  activities,
})

const click = (name) => fireEvent.click(screen.getByRole('button', { name }))
const start = () => click('Got it, quiz me')
const optionNames = (names) => screen.getAllByRole('button').map((b) => b.textContent.replace(/^[✓✕]/, '')).filter((t) => names.includes(t))
const ledger = () => api.state.ledger.map((e) => [e.id, e.amount])

function solveMcq() {
  click('Right one')
}
function solveOrder() {
  ORDER.steps.forEach(click)
}
function solveMatch() {
  for (const [term, meaning] of MATCH.pairs) {
    click(term)
    click(meaning)
  }
}

describe('LessonPlayer', () => {
  it('shows notes, example and the line to remember before any activity', () => {
    renderIn(<LessonPlayer lesson={fixture([MCQ])} />)
    for (const text of ['A test lesson', 'First note.', 'Second note.', 'An example.', 'Remember this line.']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(screen.queryByText(MCQ.q)).toBeNull()
    start()
    expect(screen.getByRole('heading', { name: MCQ.q })).toHaveFocus()
  })

  it('completes an MCQ, an order puzzle and a match puzzle by clicks and pays $2,500', () => {
    renderIn(<LessonPlayer lesson={fixture([MCQ, ORDER, MATCH])} closeTo="/world" nextTo="/next" />)
    start()
    solveMcq()
    click('Continue')
    solveOrder()
    click('Continue')
    solveMatch()
    expect(screen.getByText(MATCH.explain)).toBeInTheDocument()
    expect(fund(api.state)).toBe(10000)
    click('Finish lesson')

    expect(screen.getByRole('heading', { name: 'Lesson done' })).toBeInTheDocument()
    expect(screen.getByText('+$2,500')).toBeInTheDocument()
    expect(ledger()).toEqual([['lesson:w1-ch1-l1', 1000], ['puzzle:w1-ch1-l1', 1500]])
    // The store records only the activities the real lesson has (two).
    expect(api.state.activities['w1-ch1-l1']).toEqual({ 0: true, 1: true })
    expect(screen.getByRole('link', { name: /fund/i })).toHaveTextContent('$12,500')
    expect(screen.getByText('Streak').parentElement).toHaveTextContent('1')
    expect(screen.getByText('1 of 2 lessons today. Fund now $12,500.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Next lesson' })).toHaveAttribute('href', '/next')
    expect(screen.getByRole('link', { name: 'Back to the map' })).toHaveAttribute('href', '/world')
  })

  it('the done screen counts today’s goal by the store’s clock, not the device date', () => {
    renderIn(<LessonPlayer lesson={fixture([MCQ])} />, memoryStorage(), () => new Date(2020, 0, 15, 10).getTime())
    start()
    solveMcq()
    click('Finish lesson')
    expect(screen.getByText(/^1 of 2 lessons today./)).toBeInTheDocument()
  })

  it('a wrong pick shows the explanation, changes nothing in the ledger, and can be retried', () => {
    renderIn(<LessonPlayer lesson={fixture([MCQ])} />)
    start()
    click('Wrong A')
    expect(screen.getByRole('status')).toHaveTextContent('Not quite.')
    expect(screen.getByRole('status')).toHaveTextContent(MCQ.explain)
    expect(screen.queryByRole('button', { name: 'Finish lesson' })).toBeNull()
    expect(api.state.ledger).toEqual([])
    solveMcq()
    expect(screen.getByRole('status')).toHaveTextContent('Right.')
    click('Wrong B')
    expect(screen.getByRole('status')).toHaveTextContent('Right.')
    expect(screen.getByRole('button', { name: 'Finish lesson' })).toBeInTheDocument()
  })

  it('shuffles MCQ options the same way every time for one activity', () => {
    const names = ['o0', 'o1', 'o2', 'o3', 'o4']
    const mcq = { ...MCQ, options: names, answer: 0 }
    const seen = []
    for (let run = 0; run < 2; run++) {
      renderIn(<LessonPlayer lesson={fixture([mcq])} />)
      start()
      seen.push(optionNames(names))
      click(seen[run].find((n) => n !== 'o0'))
      expect(optionNames(names)).toEqual(seen[run])
      cleanup()
    }
    expect(seen[0]).toEqual(seen[1])
    expect([...seen[0]].sort()).toEqual(names)
    expect(seen[0]).not.toEqual(names)
  })

  it('takes order steps only in order and can start over', () => {
    renderIn(<LessonPlayer lesson={fixture([ORDER])} />)
    start()
    expect(optionNames(ORDER.steps)).not.toEqual(ORDER.steps)
    click('Second step')
    expect(screen.getByRole('status')).toHaveTextContent('Something has to happen before that one.')
    expect(screen.queryByRole('list', { name: 'Your order' })).toBeNull()
    click('First step')
    expect(screen.getByRole('list', { name: 'Your order' })).toHaveTextContent('First step')
    expect(screen.queryByRole('button', { name: 'First step' })).toBeNull()
    click('Start over')
    expect(screen.queryByRole('list', { name: 'Your order' })).toBeNull()
    solveOrder()
    expect(screen.getByRole('status')).toHaveTextContent(ORDER.explain)
  })

  it('pairs a term with its meaning and refuses a wrong pair', () => {
    renderIn(<LessonPlayer lesson={fixture([MATCH])} />)
    start()
    click('Meaning one')
    expect(screen.getByRole('status')).toHaveTextContent('Tap a term first.')
    click('Term one')
    expect(screen.getByRole('button', { name: 'Term one' })).toHaveAttribute('aria-pressed', 'true')
    click('Meaning two')
    expect(screen.getByRole('status')).toHaveTextContent('Those two don’t go together.')
    expect(screen.getByRole('button', { name: 'Term one' })).toHaveAttribute('aria-pressed', 'false')
    solveMatch()
    expect(screen.getByRole('button', { name: 'Finish lesson' })).toBeInTheDocument()
  })

  it('completes a sim task when its lab reports the challenge won', async () => {
    function Lab({ onChallengeWon }) {
      return <button type="button" onClick={onChallengeWon}>win</button>
    }
    const sim = { type: 'sim', lab: 'build-alpha', task: 'Build something' }
    renderIn(<LessonPlayer lesson={fixture([sim], 'w1-ch1-l2')} labs={{ 'build-alpha': Lab }} />)
    start()
    expect(screen.getByRole('heading', { name: 'Build something' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Finish lesson' })).toBeNull()
    click('win')
    click('win')
    click('Finish lesson')
    expect(api.state.activities['w1-ch1-l2']).toEqual({ 0: true })
    expect(screen.getByText('+$1,000')).toBeInTheDocument()
  })

  it('loads the real lab for a sim task and finishes when its challenge is won', async () => {
    const sim = { type: 'sim', lab: 'build-alpha', task: 'Build something' }
    renderIn(<LessonPlayer lesson={fixture([sim], 'w1-ch1-l2')} />)
    start()
    for (const name of ['Short-term reversal', 'Change over 5 days', 'Rank across stocks', 'Industry']) {
      fireEvent.click(await screen.findByRole('radio', { name }))
    }
    expect(await screen.findByRole('button', { name: 'Finish lesson' })).toBeInTheDocument()
  })

  it('a lesson that cannot earn yet completes, pays $0 and says when earning opens', () => {
    const lesson = levelById('w1-ch2').lessons[0]
    renderIn(<LessonPlayer lesson={fixture([MCQ], lesson.id)} />)
    start()
    solveMcq()
    click('Finish lesson')
    expect(api.state.lessons[lesson.id]).toBe(true)
    expect(api.state.ledger).toEqual([])
    expect(screen.getByText('$0')).toBeInTheDocument()
    expect(screen.getByText(/Earning opens after Introduction to alpha design/)).toBeInTheDocument()
  })

  it('a replay of a paid lesson pays nothing again and says so', () => {
    const storage = memoryStorage()
    for (let run = 0; run < 2; run++) {
      renderIn(<LessonPlayer lesson={fixture([MCQ])} />, storage)
      start()
      solveMcq()
      click('Finish lesson')
      if (run === 0) cleanup()
    }
    expect(fund(api.state)).toBe(12500)
    expect(screen.getByText('$0')).toBeInTheDocument()
    expect(screen.getByText('Already paid for this lesson.')).toBeInTheDocument()
  })

  it('starts afresh when given another lesson', () => {
    function Two() {
      const [first, second] = levelById('w1-ch1').lessons
      return <Switcher first={fixture([MCQ], first.id)} second={{ ...fixture([MCQ], second.id), title: 'The other lesson' }} />
    }
    function Switcher({ first, second }) {
      const [lesson, setLesson] = useState(first)
      return (
        <>
          <button type="button" onClick={() => setLesson(second)}>switch</button>
          <LessonPlayer lesson={lesson} />
        </>
      )
    }
    renderIn(<Two />)
    start()
    click('switch')
    expect(screen.getByText('The other lesson')).toBeInTheDocument()
    expect(screen.queryByText(MCQ.q)).toBeNull()
  })
})

describe('FundCounter', () => {
  const bills = () => document.querySelector('.fund-bills')
  const earn = () => act(() => api.store.completeLesson('w1-ch1-l2'))

  it('shows $10,000 on a fresh state, links to the shop and is a polite live region', () => {
    renderIn(<FundCounter />)
    const link = screen.getByRole('link', { name: /fund/i })
    expect(link).toHaveAttribute('href', '/shop')
    expect(link).toHaveTextContent('$10,000')
    expect(link.querySelector('[aria-live="polite"]')).toHaveTextContent('Fund $10,000')
    expect(bills()).toBeNull()
  })

  it('animates an increase and stays silent while sound is off', () => {
    vi.useFakeTimers()
    try {
      renderIn(<FundCounter />)
      earn()
      expect(screen.getByRole('link')).toHaveTextContent('$11,000')
      expect(bills()).not.toBeNull()
      act(() => vi.advanceTimersByTime(2000))
      expect(bills()).toBeNull()
      expect(playBlip).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('plays one blip per increase when sound is on', () => {
    renderIn(<FundCounter />)
    act(() => api.store.setSound(true))
    expect(playBlip).not.toHaveBeenCalled()
    earn()
    expect(playBlip).toHaveBeenCalledTimes(1)
  })

  it('neither animates nor plays a blip when the fund goes down', () => {
    // All of level 1's lessons done, so its trade calls are open and a wrong one costs money.
    const storage = memoryStorage()
    const seeded = createStore(storage)
    const level = levelById('w1-ch1')
    level.lessons.forEach((lesson) => seeded.completeLesson(lesson.id))
    seeded.setSound(true)

    renderIn(<FundCounter />, storage)
    const before = fund(api.state)
    act(() => {
      const { seed } = api.store.viewCall(level.id, 1)
      api.store.answerCall(level.id, 1, !makeCall(level.calls[0], seed).profit)
    })

    expect(fund(api.state)).toBe(before - 2500)
    expect(screen.getByRole('link')).toHaveTextContent(`$${(before - 2500).toLocaleString('en-US')}`)
    expect(bills()).toBeNull()
    expect(playBlip).not.toHaveBeenCalled()
  })

  it('skips the animation under reduced motion', () => {
    window.matchMedia = (query) => ({ matches: query.includes('reduce') })
    renderIn(<FundCounter />)
    earn()
    expect(screen.getByRole('link')).toHaveTextContent('$11,000')
    expect(bills()).toBeNull()
  })
})

describe('labs', () => {
  it('has a lab for every name content may use', () => {
    expect(Object.keys(LAB_LOADERS).sort()).toEqual([...CONTENT_LABS].sort())
    expect(Object.keys(LABS).sort()).toEqual([...CONTENT_LABS].sort())
  })
})
