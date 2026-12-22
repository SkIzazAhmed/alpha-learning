import { Suspense } from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { StoreProvider } from '@/progress/StoreProvider.jsx'
import { createStore, STORAGE_KEY } from '@/progress/store.js'
import { levelById, worldById } from '@/content/worlds/index.js'
import look from './index.js'
import Shell from './Shell.jsx'
import tokensCss from './tokens.css?raw'
import { describeLook } from '../lookSpec.jsx'

describeLook('Market page look', 'market', { look, Shell, tokensCss })

function memoryStorage(over) {
  const m = new Map()
  const storage = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
  if (over) storage.setItem(STORAGE_KEY, JSON.stringify({ ...createStore(storage).get(), ...over }))
  return storage
}

const show = (ui, over) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider storage={memoryStorage(over)}>
        <Suspense fallback={null}>{ui}</Suspense>
      </StoreProvider>
    </MemoryRouter>,
  )

const lessonsOf = (...ids) =>
  Object.fromEntries(ids.flatMap((id) => levelById(id).lessons.map((lesson) => [lesson.id, true])))

const passed = { attempts: {}, passed: true, best: 5 }
const candles = () =>
  within(screen.getByRole('list', { name: 'World 1 chart' })).getAllByRole('listitem').map((li) => li.textContent)

describe('market Home', () => {
  it('quotes the fund, streak and goal, with Continue above the chart and listings', async () => {
    show(<look.Home />)
    const worlds = await screen.findByRole('list', { name: 'Worlds' })
    expect(screen.getByRole('link', { name: /Fund \$10,000/ })).toHaveAttribute('href', '/shop')
    expect(screen.getByText('Streak: 0 days')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Today’s goal: 0 of 2 lessons done' })).toHaveTextContent('0/2')
    const cta = screen.getByRole('link', { name: /^Continue:/ })
    const chart = screen.getByRole('list', { name: 'World 1 chart' })
    expect(cta.compareDocumentPosition(chart) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(candles().map((t) => t.slice(0, 4))).toEqual(['Ch 1', 'Ch 2', 'Ch 3'])
    expect(candles()[0]).toContain('Trading')
    expect(candles()[1]).toContain('Flat')
    expect(screen.getByRole('link', { name: 'Shop: streak freezes, hints, looks' })).toHaveAttribute('href', '/shop')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    expect(screen.getByText(/Nothing here is a prize/)).toBeInTheDocument()
  })

  it('lists five worlds by ticker, four not yet listed', async () => {
    show(<look.Home />)
    const worlds = await screen.findByRole('list', { name: 'Worlds' })
    expect(within(worlds).getAllByRole('listitem')).toHaveLength(5)
    expect(within(worlds).getAllByText('Coming soon')).toHaveLength(4)
    expect(within(worlds).getAllByText('Not yet listed')).toHaveLength(4)
    expect(within(worlds).getAllByRole('link')).toHaveLength(1)
    expect(within(worlds).getByRole('link', { name: /World 1.*Getting started/ })).toHaveAttribute('href', '/world/1')
    expect(within(worlds).getAllByText(/^W[1-5]$/).map((el) => el.textContent)).toEqual(['W1', 'W2', 'W3', 'W4', 'W5'])
  })

  it('headlines the boss with its lock reason', async () => {
    show(<look.Home />)
    expect(await screen.findByRole('heading', { name: 'Boss round: Getting started' })).toBeInTheDocument()
    expect(screen.getByText('Pass every level test in World 1 first (0 of 3 passed).')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Boss round: Getting/ })).toBeNull()
  })

  it('raises the candle of a passed level and opens the next', async () => {
    show(<look.Home />, { lessons: lessonsOf('w1-ch1'), tests: { 'w1-ch1': passed } })
    await screen.findByRole('list', { name: 'World 1 chart' })
    expect(candles()[0]).toContain('Passed')
    expect(candles()[1]).toContain('Trading')
    expect(candles()[2]).toContain('Flat')
  })
})

describe('market WorldView', () => {
  it('lists World 1’s three levels and the locked boss', async () => {
    show(<look.WorldView world={worldById(1)} />)
    const levels = await screen.findByRole('list', { name: 'Levels' })
    const rows = within(levels).getAllByRole('link')
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(['/level/w1-ch1', '/level/w1-ch2', '/level/w1-ch3'])
    expect(rows[0]).toHaveTextContent('0 of 4 lessons done')
    expect(rows[0]).toHaveTextContent('sim')
    expect(rows[1]).toHaveTextContent('Notes open · earning opens after Introduction to alpha design')
    expect(screen.getByText('10 mixed questions, 8 right to clear · pays $75,000')).toBeInTheDocument()
    expect(screen.getByText('Pass every level test in World 1 first (0 of 3 passed).')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Boss/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Worlds' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: /Fund/ })).toBeInTheDocument()
  })

  it('shows a passed test and links the open boss', async () => {
    show(<look.WorldView world={worldById(1)} />, {
      lessons: lessonsOf('w1-ch1'),
      tests: { 'w1-ch1': passed, 'w1-ch2': passed, 'w1-ch3': passed },
    })
    const rows = within(await screen.findByRole('list', { name: 'Levels' })).getAllByRole('link')
    expect(rows[0]).toHaveTextContent('4 of 4 lessons done')
    expect(rows[0]).toHaveTextContent('Passed')
    expect(screen.getByRole('link', { name: /Boss round: Getting started/ })).toHaveAttribute('href', '/world/1/boss')
  })

  it('says an unavailable world is not yet listed, with no boss', async () => {
    show(<look.WorldView world={worldById(2)} />)
    expect(await screen.findByText('Coming soon')).toBeInTheDocument()
    expect(screen.getByText('Not yet listed')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Levels' })).toBeNull()
    expect(screen.queryByText(/Boss/)).toBeNull()
  })
})
