import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProgressProvider } from '@/progress/ProgressProvider.jsx'
import { STORAGE_KEY } from '@/progress/progress.js'
import { STATIONS, TOTAL_XP, stationById } from '@/content/stations.js'
import notebook from './index.js'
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
  theme: 'notebook',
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
  theme: 'notebook',
  awards: { start: 20, metrics: 20, turnover: 20 },
  answers: { start: { 0: 1, 1: 1, 2: 0 }, metrics: { 0: 0, 1: 0, 2: 0 }, turnover: { 0: 0 } },
  solved: { metrics: { 0: true, 1: true, 2: true }, turnover: { 0: true } },
}

describe('Lab notebook look', () => {
  it('Home lists all six stations, marks two done and points the main action at the next one', () => {
    const { container } = wrap(<Home />)
    expect(screen.getByText('Start here')).toBeInTheDocument()
    expect(screen.getByText('Exp. 1: Metrics')).toBeInTheDocument()
    expect(screen.getByText('Exp. 2: Turnover')).toBeInTheDocument()
    expect(screen.getByText('Exp. 5: Diversity')).toBeInTheDocument()
    expect(container.querySelectorAll('.nb-row.is-done')).toHaveLength(2)
    expect(screen.getByText('p. 3')).toBeInTheDocument()
    expect(screen.getByText('p. 187')).toBeInTheDocument()
    expect(screen.getByText(`100 of ${TOTAL_XP} XP`)).toBeInTheDocument()
    expect(screen.getByTestId('xp-total')).toHaveTextContent('100')
    expect(screen.getByText(/pick up here/i)).toBeInTheDocument()
    const main = screen.getByRole('link', { name: 'Open experiment 2' })
    expect(main).toHaveAttribute('href', '/station/turnover')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    const list = screen.getByRole('list', { name: /contents/i })
    expect(within(list).getAllByRole('link')).toHaveLength(STATIONS.length)
  })

  it('Home says "Open Start here" for a fresh notebook', () => {
    wrap(<Home />, { version: 2, theme: 'notebook', awards: {}, answers: {} })
    expect(screen.getByRole('link', { name: 'Open Start here' })).toHaveAttribute('href', '/station/start')
  })

  it('StationShell shows children, the back link and neighbours', () => {
    wrap(
      <StationShell station={stationById('turnover')} prev={stationById('metrics')} next={stationById('overfitting')}>
        <p>lesson body</p>
      </StationShell>,
    )
    expect(screen.getByText('lesson body')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Contents' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { level: 1, name: 'Turnover' })).toBeInTheDocument()
    expect(screen.getByText('Experiment 2, book p. 51')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Previous: Metrics' })).toHaveAttribute('href', '/station/metrics')
    expect(screen.getByRole('link', { name: 'Next: Overfitting' })).toHaveAttribute('href', '/station/overfitting')
  })

  it('StationShell handles Start here and omits missing neighbours', () => {
    wrap(<StationShell station={stationById('start')} prev={null} next={null}><p>x</p></StationShell>)
    expect(screen.getByText('Start here, book p. 3')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Previous/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Next/ })).toBeNull()
  })

  it('PickerTile renders and loadFonts is a function', () => {
    const { PickerTile, loadFonts } = notebook
    const { container } = render(<PickerTile selected />)
    expect(container.querySelector('svg')).not.toBeNull()
    expect(typeof loadFonts).toBe('function')
  })

  it('Home counts a question fixed on a retry as done, and tasks out of quiz length + 1', () => {
    const { container } = wrap(<Home />, retried)
    expect(container.querySelectorAll('.nb-row.is-done')).toHaveLength(2)
    expect(screen.getByText('pick up here, 2 of 4 tasks done')).toBeInTheDocument()
    expect(screen.getByTestId('xp-total')).toHaveTextContent('90')
  })

  it('every selector in tokens.css is scoped to the look', () => {
    expectScopedCss(tokensCss, 'notebook')
  })

  it('Home offers a reread once every station is done', () => {
    const all = { version: 2, theme: 'notebook', awards: {}, answers: {} }
    for (const s of STATIONS) {
      all.awards[s.id] = 20
      all.answers[s.id] = Object.fromEntries(s.quiz.map((q, i) => [i, q.answer]))
    }
    wrap(<Home />, all)
    expect(screen.getByRole('link', { name: 'Notebook complete. Reread Start here' })).toHaveAttribute('href', '/station/start')
    expect(screen.queryByText(/pick up here/i)).toBeNull()
  })
})
