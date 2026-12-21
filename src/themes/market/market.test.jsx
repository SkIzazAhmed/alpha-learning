import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProgressProvider } from '@/progress/ProgressProvider.jsx'
import { STORAGE_KEY } from '@/progress/progress.js'
import { STATIONS, TOTAL_XP, stationById } from '@/content/stations.js'
import market from './index.js'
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
  theme: 'market',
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
  theme: 'market',
  awards: { start: 20, metrics: 20, turnover: 20 },
  answers: { start: { 0: 1, 1: 1, 2: 0 }, metrics: { 0: 0, 1: 0, 2: 0 }, turnover: { 0: 0 } },
  solved: { metrics: { 0: true, 1: true, 2: true }, turnover: { 0: true } },
}

describe('Market page look', () => {
  it('Home lists all six stations, marks two closed and points the main action at the next one', () => {
    wrap(<Home />)
    const table = screen.getByRole('table')
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(STATIONS.length)
    for (const s of STATIONS) expect(within(table).getByText(s.name)).toBeInTheDocument()
    expect(within(table).getAllByText(/Closed/)).toHaveLength(2)
    expect(within(table).getAllByText('Trading')).toHaveLength(1)
    expect(within(table).getAllByText('Not started')).toHaveLength(3)
    expect(within(table).getAllByText('50/50')).toHaveLength(2)
    expect(screen.getByText('100')).toBeInTheDocument()
    expect(screen.getByText(`of ${TOTAL_XP}`)).toBeInTheDocument()
    expect(screen.getByTestId('xp-total')).toHaveTextContent('100')
    expect(screen.getByText('2 of 6 closed')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /candlestick/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start Turnover' })).toHaveAttribute('href', '/station/turnover')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('Home says Resume when the next station has XP, Start otherwise', () => {
    const partial = { ...saved, awards: { ...saved.awards, turnover: 20 } }
    const { unmount } = wrap(<Home />, partial)
    expect(screen.getByRole('link', { name: 'Resume Turnover' })).toHaveAttribute('href', '/station/turnover')
    expect(screen.getByText('20/50')).toBeInTheDocument()
    unmount()
    wrap(<Home />, { version: 2, theme: 'market', awards: {}, answers: {} })
    expect(screen.getByRole('link', { name: 'Start Start here' })).toHaveAttribute('href', '/station/start')
  })

  it('StationShell shows children, back link, earned XP and neighbours', () => {
    wrap(
      <StationShell station={stationById('metrics')} prev={stationById('start')} next={stationById('turnover')}>
        <p>lesson body</p>
      </StationShell>,
    )
    expect(screen.getByText('lesson body')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Your progress' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { level: 1, name: 'Metrics' })).toBeInTheDocument()
    expect(screen.getByText('Book chapter 30, page 187. 50 of 50 XP earned.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Previous: Start here' })).toHaveAttribute('href', '/station/start')
    expect(screen.getByRole('link', { name: 'Next: Turnover' })).toHaveAttribute('href', '/station/turnover')
  })

  it('StationShell omits missing neighbours', () => {
    wrap(<StationShell station={stationById('start')} prev={null} next={null}><p>x</p></StationShell>)
    expect(screen.queryByRole('link', { name: /^Previous/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Next/ })).toBeNull()
  })

  it('Home offers a review once the market is closed', () => {
    const all = { version: 2, theme: 'market', awards: {}, answers: {} }
    for (const s of STATIONS) {
      all.awards[s.id] = 20
      all.answers[s.id] = Object.fromEntries(s.quiz.map((q, i) => [i, q.answer]))
    }
    wrap(<Home />, all)
    expect(screen.getByRole('link', { name: 'Market closed. Review Start here' })).toHaveAttribute('href', '/station/start')
    expect(screen.getByText('6 of 6 closed')).toBeInTheDocument()
    expect(screen.queryByText('Trading')).toBeNull()
  })

  it('PickerTile renders and loadFonts is a function', () => {
    const { PickerTile, loadFonts } = market
    const { container } = render(<PickerTile selected />)
    expect(container.querySelector('svg')).not.toBeNull()
    expect(typeof loadFonts).toBe('function')
  })

  it('Home closes a station fixed on retries but pays only first-answer XP', () => {
    wrap(<Home />, retried)
    const table = screen.getByRole('table')
    expect(within(table).getAllByText(/Closed/)).toHaveLength(2)
    const metricsRow = within(table).getByText('Metrics').closest('tr')
    expect(within(metricsRow).getByText('20/50')).toBeInTheDocument()
    expect(within(table).getAllByText('20/50')).toHaveLength(2)
    expect(screen.getByText('2 of 6 closed')).toBeInTheDocument()
  })

  it('every selector in tokens.css is scoped to the look', () => {
    expectScopedCss(tokensCss, 'market')
  })
})
