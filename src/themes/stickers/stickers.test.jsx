import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProgressProvider } from '@/progress/ProgressProvider.jsx'
import { STORAGE_KEY } from '@/progress/progress.js'
import { STATIONS, stationById } from '@/content/stations.js'
import stickers from './index.js'
import Home from './Home.jsx'
import StationShell from './StationShell.jsx'
import tokensCss from './tokens.css?raw'
import { expectScopedCss } from '../testUtils.js'

function memoryStorage(initial) {
  const m = new Map()
  if (initial) m.set(STORAGE_KEY, JSON.stringify(initial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

const saved = {
  version: 2,
  theme: 'stickers',
  awards: { start: 20, metrics: 20 },
  answers: { start: { 0: 1, 1: 1, 2: 0 }, metrics: { 0: 1, 1: 2, 2: 1 } },
}

function wrap(ui, state = saved) {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProgressProvider storage={memoryStorage(state)}>{ui}</ProgressProvider>
    </MemoryRouter>,
  )
}


// metrics and turnover q0: first answers wrong, then fixed on a retry.
const retried = {
  version: 2,
  theme: 'stickers',
  awards: { start: 20, metrics: 20, turnover: 20 },
  answers: { start: { 0: 1, 1: 1, 2: 0 }, metrics: { 0: 0, 1: 0, 2: 0 }, turnover: { 0: 0 } },
  solved: { metrics: { 0: true, 1: true, 2: true }, turnover: { 0: true } },
}

describe('Sticker album look', () => {
  it('Home shows six slots, two stuck in, and the main action points at the next station', () => {
    wrap(<Home />)
    expect(screen.getByRole('heading', { level: 1, name: 'Alpha Lab' })).toBeInTheDocument()
    expect(screen.getByText('Sticker album. 2 of 6 stuck in.')).toBeInTheDocument()
    expect(screen.getByText('100 XP')).toBeInTheDocument()
    expect(screen.getByTestId('xp-total')).toHaveTextContent('100')
    const album = screen.getByRole('list', { name: 'Sticker album' })
    const slots = within(album).getAllByRole('listitem')
    expect(slots).toHaveLength(STATIONS.length)
    for (const s of STATIONS) {
      expect(within(album).getByRole('link', { name: new RegExp(`^${s.name}`) })).toHaveAttribute('href', `/station/${s.id}`)
    }
    expect(within(album).getAllByText('Stuck in')).toHaveLength(2)
    expect(within(album).getAllByText('Next')).toHaveLength(1)
    expect(within(album).getAllByText('Not started')).toHaveLength(3)
    expect(within(album).getByRole('img', { name: '0 of 4 tasks done' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Earn the Turnover sticker' })).toHaveAttribute('href', '/station/turnover')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('Home counts task dots from the quiz length plus the challenge', () => {
    wrap(<Home />, { version: 2, theme: 'stickers', awards: {}, answers: {} })
    expect(screen.getByRole('link', { name: 'Earn the Start here sticker' })).toHaveAttribute('href', '/station/start')
    expect(screen.getByRole('img', { name: `0 of ${stationById('start').quiz.length + 1} tasks done` })).toBeInTheDocument()
  })

  it('Home offers a revisit once every sticker is stuck in', () => {
    const all = { version: 2, theme: 'stickers', awards: {}, answers: {} }
    for (const s of STATIONS) {
      all.awards[s.id] = 20
      all.answers[s.id] = Object.fromEntries(s.quiz.map((q, i) => [i, q.answer]))
    }
    wrap(<Home />, all)
    expect(screen.getByText('Sticker album. 6 of 6 stuck in.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Album complete. Revisit Start here' })).toHaveAttribute('href', '/station/start')
    expect(screen.queryByText('Next')).toBeNull()
  })

  it('StationShell shows children, back link, heading, line and a done checklist', () => {
    wrap(
      <StationShell station={stationById('metrics')} prev={stationById('start')} next={stationById('turnover')}>
        <p>lesson body</p>
      </StationShell>,
    )
    expect(screen.getByText('lesson body')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Album' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { level: 1, name: 'Metrics' })).toBeInTheDocument()
    expect(screen.getByText('Sticker 1. Book ch. 30, p. 187.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Metrics sticker, stuck in' })).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Tasks' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(within(list).getByText('Beat the challenge').closest('li')).toHaveAttribute('data-done', 'true')
    expect(within(list).getByText('Pass the quiz (3 of 3)').closest('li')).toHaveAttribute('data-done', 'true')
    expect(screen.getByRole('link', { name: 'Previous: Start here' })).toHaveAttribute('href', '/station/start')
    expect(screen.getByRole('link', { name: 'Next: Turnover' })).toHaveAttribute('href', '/station/turnover')
  })

  it('StationShell shows an empty sticker slot and open tasks for an unfinished station', () => {
    wrap(
      <StationShell station={stationById('turnover')} prev={null} next={null}>
        <p>x</p>
      </StationShell>,
    )
    expect(screen.getByRole('img', { name: 'Turnover sticker, empty slot' })).toBeInTheDocument()
    expect(screen.getByText('Sticker 2. Book ch. 9, p. 51.')).toBeInTheDocument()
    expect(screen.getByText('Beat the challenge').closest('li')).toHaveAttribute('data-done', 'false')
    expect(screen.getByText('Pass the quiz (0 of 3)').closest('li')).toHaveAttribute('data-done', 'false')
    expect(screen.queryByRole('link', { name: /^Previous/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Next/ })).toBeNull()
  })

  it('counts a question fixed on a retry on Home and in the station checklist', () => {
    const { unmount } = wrap(<Home />, retried)
    expect(screen.getByText('Sticker album. 2 of 6 stuck in.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '2 of 4 tasks done' })).toBeInTheDocument()
    unmount()
    wrap(<StationShell station={stationById('metrics')} prev={null} next={null}><p>x</p></StationShell>, retried)
    expect(screen.getByRole('img', { name: 'Metrics sticker, stuck in' })).toBeInTheDocument()
    expect(screen.getByText('Pass the quiz (3 of 3)').closest('li')).toHaveAttribute('data-done', 'true')
  })

  it('PickerTile renders and loadFonts is a function', () => {
    const { PickerTile, loadFonts } = stickers
    const { container } = render(<PickerTile selected />)
    expect(container.querySelector('svg')).not.toBeNull()
    expect(typeof loadFonts).toBe('function')
  })

  it('the Previous link turns ink-coloured on hover for contrast', () => {
    const block = tokensCss.match(/\.sk-prev:hover\s*\{([^}]*)\}/)[1]
    expect(block).toMatch(/color:\s*var\(--ink\)/)
  })

  it('every selector in tokens.css is scoped to the look', () => {
    expectScopedCss(tokensCss, 'stickers')
  })
})
