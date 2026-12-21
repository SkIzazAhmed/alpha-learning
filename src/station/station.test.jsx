import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { ProgressProvider, useProgress } from '../progress/ProgressProvider.jsx'
import { STORAGE_KEY, xpOf } from '../progress/progress.js'
import { STATIONS, stationById } from '../content/stations.js'
import StationPage, { LABS } from './StationPage.jsx'

function memoryStorage(initial) {
  const m = new Map()
  if (initial) m.set(STORAGE_KEY, JSON.stringify(initial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}
const saved = (over = {}) => ({ version: 2, theme: 'market', awards: {}, answers: {}, ...over })

let latest
function Probe() {
  latest = useProgress().state
  return null
}
function renderPage(station, { storage = memoryStorage(saved()), labs } = {}) {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProgressProvider storage={storage}>
        <Probe />
        <StationPage station={station} labs={labs} />
      </ProgressProvider>
    </MemoryRouter>,
  )
}
const q0 = (s) => s.quiz[0]
const wrongIndex = (q) => q.options.findIndex((_, i) => i !== q.answer)
const optBtn = (q, i) => within(screen.getAllByRole('group')[0]).getByRole('button', { name: q.options[i] })

describe('StationPage', () => {
  it('keeps an empty live region before any pick and focuses the result after a right pick', () => {
    const st = stationById('turnover')
    renderPage(st)
    const status = within(screen.getAllByRole('group')[0]).getByRole('status')
    expect(status).toHaveTextContent('')
    const q = q0(st)
    fireEvent.click(optBtn(q, wrongIndex(q)))
    expect(status).toHaveTextContent('Not quite.')
    expect(status).not.toHaveFocus()
    fireEvent.click(optBtn(q, q.answer))
    expect(status).toHaveTextContent('Right.')
    expect(status).toHaveFocus()
  })

  const station = stationById('turnover')

  it('shows idea, placeholder lab, challenge, quiz heading and book pointer', () => {
    renderPage(station, { labs: { turnover: () => <p>Simulator coming soon.</p> } })
    expect(screen.getByText(station.idea)).toBeInTheDocument()
    expect(screen.getByText('Simulator coming soon.')).toBeInTheDocument()
    expect(screen.getByText(station.challenge.text)).toBeInTheDocument()
    expect(screen.getByText('+20 XP')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Check yourself' })).toBeInTheDocument()
    expect(
      screen.getByText(`Read chapter ${station.book.chapter}, page ${station.book.page} of Finding Alphas.`),
    ).toBeInTheDocument()
  })

  it('has a lab for every station id', () => {
    expect(Object.keys(LABS).sort()).toEqual(STATIONS.map((s) => s.id).sort())
  })

  it('awards the challenge once and never twice on replay', () => {
    function Lab({ onChallengeWon }) {
      return <button onClick={onChallengeWon}>win</button>
    }
    renderPage(station, { labs: { turnover: Lab } })
    expect(screen.queryByText('Challenge done')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'win' }))
    expect(xpOf(latest)).toBe(20)
    expect(screen.getByText('Challenge done')).toBeInTheDocument()
    expect(screen.queryByText('+20 XP')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'win' }))
    expect(xpOf(latest)).toBe(20)
  })

  it('a right first answer adds 10 XP once and locks the question', () => {
    renderPage(station)
    const q = q0(station)
    fireEvent.click(optBtn(q, q.answer))
    expect(xpOf(latest)).toBe(10)
    expect(screen.getByText('Right.')).toBeInTheDocument()
    expect(screen.getByText(q.why)).toBeInTheDocument()
    expect(optBtn(q, q.answer)).toBeDisabled()
    expect(optBtn(q, wrongIndex(q))).toBeDisabled()
    fireEvent.click(optBtn(q, wrongIndex(q)))
    expect(xpOf(latest)).toBe(10)
  })

  it('a wrong first answer explains, allows a retry, and the right retry adds no XP', () => {
    renderPage(station)
    const q = q0(station)
    fireEvent.click(optBtn(q, wrongIndex(q)))
    expect(screen.getByText('Not quite.')).toBeInTheDocument()
    expect(screen.getByText(q.why)).toBeInTheDocument()
    expect(xpOf(latest)).toBe(0)
    expect(optBtn(q, q.answer)).not.toBeDisabled()
    fireEvent.click(optBtn(q, q.answer))
    expect(screen.getByText('Right.')).toBeInTheDocument()
    expect(xpOf(latest)).toBe(0)
    expect(latest.answers.turnover[0]).toBe(wrongIndex(q))
    expect(optBtn(q, q.answer)).toBeDisabled()
  })

  it('restores saved right and wrong answers on load', () => {
    const q = q0(station)
    const q1 = station.quiz[1]
    const storage = memoryStorage(
      saved({ answers: { turnover: { 0: q.answer, 1: q1.options.findIndex((_, i) => i !== q1.answer) } } }),
    )
    renderPage(station, { storage })
    const groups = screen.getAllByRole('group')
    expect(within(groups[0]).getByText('Right.')).toBeInTheDocument()
    expect(within(groups[0]).getAllByRole('button').every((b) => b.disabled)).toBe(true)
    expect(within(groups[1]).getByText('Not quite.')).toBeInTheDocument()
    expect(within(groups[1]).getByText(q1.why)).toBeInTheDocument()
    expect(within(groups[1]).getAllByRole('button').some((b) => b.disabled)).toBe(false)
  })

  it('remembers a question fixed on a retry after reload, without XP', () => {
    const storage = memoryStorage(saved())
    renderPage(station, { storage })
    const q = q0(station)
    fireEvent.click(optBtn(q, wrongIndex(q)))
    fireEvent.click(optBtn(q, q.answer))
    cleanup()
    renderPage(station, { storage })
    const group = screen.getAllByRole('group')[0]
    expect(within(group).getByText('Right.')).toBeInTheDocument()
    expect(optBtn(q, q.answer)).toHaveAttribute('aria-pressed', 'true')
    expect(optBtn(q, wrongIndex(q))).toHaveAttribute('aria-pressed', 'false')
    expect(within(group).getAllByRole('button').every((b) => b.disabled)).toBe(true)
    expect(xpOf(latest)).toBe(0)
  })

  it('announces Challenge done in a status region that is always there', () => {
    function Lab({ onChallengeWon }) {
      return <button onClick={onChallengeWon}>win</button>
    }
    renderPage(station, { labs: { turnover: Lab } })
    const challenge = screen.getByRole('region', { name: 'Challenge' })
    const status = within(challenge).getByRole('status')
    expect(status).toHaveTextContent('+20 XP')
    fireEvent.click(screen.getByRole('button', { name: 'win' }))
    expect(within(challenge).getByRole('status')).toBe(status)
    expect(status).toHaveTextContent('Challenge done')
  })

  it('puts the lab under an h2 so headings never skip a level', () => {
    renderPage(station, { labs: { turnover: () => <h3>Part one</h3> } })
    expect(screen.getByRole('heading', { level: 2, name: 'Try it' })).toBeInTheDocument()
    const levels = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]))
    expect(levels[0]).toBe(2)
    levels.forEach((l, i) => i > 0 && expect(l).toBeLessThanOrEqual(levels[i - 1] + 1))
  })

  it('shows Challenge done on load when already awarded', () => {
    renderPage(station, { storage: memoryStorage(saved({ awards: { turnover: 20 } })) })
    expect(screen.getByText('Challenge done')).toBeInTheDocument()
  })
})

describe('station prev/next links', () => {
  // Looks' layouts load lazily, so wait for the shell's heading.
  async function at(id) {
    render(
      <MemoryRouter
        initialEntries={['/station/' + id]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App storage={memoryStorage(saved())} />
      </MemoryRouter>,
    )
    await screen.findByRole('heading', { level: 1, name: stationById(id).name })
  }
  it('middle station links both ways', async () => {
    await at('turnover')
    expect(screen.getByRole('link', { name: 'Previous: ' + STATIONS[1].name })).toHaveAttribute('href', '/station/' + STATIONS[1].id)
    expect(screen.getByRole('link', { name: 'Next: ' + STATIONS[3].name })).toHaveAttribute('href', '/station/' + STATIONS[3].id)
  })
  it('first has no previous, last has no next', async () => {
    await at('start')
    expect(screen.queryByRole('link', { name: /^Previous:/ })).toBeNull()
    expect(screen.getByRole('link', { name: /^Next:/ })).toBeInTheDocument()
  })
  it('last has no next', async () => {
    await at('diversity')
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull()
    expect(screen.getByRole('link', { name: /^Previous:/ })).toBeInTheDocument()
  })
  it('does not carry quiz feedback over when switching stations', async () => {
    await at('turnover')
    const q = q0(stationById('turnover'))
    fireEvent.click(optBtn(q, wrongIndex(q)))
    expect(screen.getByText('Not quite.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Next: ' + STATIONS[3].name }))
    expect(await screen.findByRole('heading', { name: STATIONS[3].name })).toBeInTheDocument()
    expect(screen.queryByText('Not quite.')).toBeNull()
    expect(screen.queryByText('Right.')).toBeNull()
  })
  it('renders the station page content inside the shell', async () => {
    await at('metrics')
    expect(screen.getByRole('heading', { name: 'Check yourself' })).toBeInTheDocument()
  })
})
