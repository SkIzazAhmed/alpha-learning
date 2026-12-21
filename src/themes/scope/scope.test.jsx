import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProgressProvider } from '@/progress/ProgressProvider.jsx'
import { STORAGE_KEY } from '@/progress/progress.js'
import { STATIONS, TOTAL_XP, stationById } from '@/content/stations.js'
import scope from './index.js'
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
  theme: 'scope',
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
  theme: 'scope',
  awards: { start: 20, metrics: 20, turnover: 20 },
  answers: { start: { 0: 1, 1: 1, 2: 0 }, metrics: { 0: 0, 1: 0, 2: 0 }, turnover: { 0: 0 } },
  solved: { metrics: { 0: true, 1: true, 2: true }, turnover: { 0: true } },
}

describe('Signal scope look', () => {
  it('Home lists all six stations, marks two done and points the main action at the next one', () => {
    wrap(<Home />)
    for (const s of STATIONS) expect(screen.getByText(s.name)).toBeInTheDocument()
    expect(screen.getAllByText('Locked in')).toHaveLength(2)
    expect(screen.getAllByText('Not started')).toHaveLength(3)
    expect(screen.getByText(`100 of ${TOTAL_XP} XP`)).toBeInTheDocument()
    expect(screen.getByTestId('xp-total')).toHaveTextContent('100')
    const main = screen.getByRole('link', { name: 'Tune channel 2: Turnover' })
    expect(main).toHaveAttribute('href', '/station/turnover')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    expect(screen.getByRole('img', { name: /six channels/i })).toBeInTheDocument()
  })

  it('StationShell shows children, the back link and neighbours', () => {
    const st = stationById('turnover')
    wrap(
      <StationShell station={st} prev={stationById('metrics')} next={stationById('overfitting')}>
        <p>lesson body</p>
      </StationShell>,
    )
    expect(screen.getByText('lesson body')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All channels' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { level: 1, name: 'Turnover' })).toBeInTheDocument()
    expect(screen.getByText('Channel 2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Previous: Metrics' })).toHaveAttribute('href', '/station/metrics')
    expect(screen.getByRole('link', { name: 'Next: Overfitting' })).toHaveAttribute('href', '/station/overfitting')
  })

  it('StationShell omits missing neighbours', () => {
    wrap(<StationShell station={stationById('start')} prev={null} next={null}><p>x</p></StationShell>)
    expect(screen.queryByRole('link', { name: /^Previous/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Next/ })).toBeNull()
  })

  it('PickerTile renders and loadFonts is a function', () => {
    const { PickerTile, loadFonts } = scope
    const { container } = render(<PickerTile selected />)
    expect(container.querySelector('svg')).not.toBeNull()
    expect(typeof loadFonts).toBe('function')
  })

  it('Home counts a question fixed on a retry as done', () => {
    wrap(<Home />, retried)
    expect(screen.getAllByText('Locked in')).toHaveLength(2)
    expect(screen.getByText('Tuning, 2 of 4')).toBeInTheDocument()
  })

  it('every selector in tokens.css is scoped to the look', () => {
    expectScopedCss(tokensCss, 'scope')
  })

  it('expectScopedCss catches an unscoped rule', () => {
    expect(() => expectScopedCss(".station-quiz { color: red }", 'scope')).toThrow()
  })

  it('Home offers a replay once every station is done', () => {
    const all = { version: 2, theme: 'scope', awards: {}, answers: {} }
    for (const s of STATIONS) {
      all.awards[s.id] = 20
      all.answers[s.id] = Object.fromEntries(s.quiz.map((q, i) => [i, q.answer]))
    }
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ProgressProvider storage={memoryStorage(all)}><Home /></ProgressProvider>
      </MemoryRouter>,
    )
    const main = screen.getByRole('link', { name: 'All six channels locked in. Replay Start here' })
    expect(main).toHaveAttribute('href', '/station/start')
  })
})
