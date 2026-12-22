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
import { expectScopedCss } from '../testUtils.js'

describeLook('Signal scope look', 'scope', { look, Shell, tokensCss })

describe('expectScopedCss', () => {
  it('catches an unscoped rule', () => {
    expect(() => expectScopedCss('.nb-play { color: red }', 'scope')).toThrow()
  })
})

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

describe('scope Home', () => {
  it('shows the fund, streak and goal readouts and five channels with four coming soon', async () => {
    show(<look.Home />)
    const worlds = await screen.findByRole('list', { name: 'Worlds' })
    expect(screen.getByRole('link', { name: /Fund \$10,000/ })).toHaveAttribute('href', '/shop')
    expect(screen.getByText('Streak: 0 days')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Today’s goal: 0 of 2 lessons done' })).toHaveTextContent('0/2')
    expect(within(worlds).getAllByRole('listitem')).toHaveLength(5)
    expect(within(worlds).getAllByText('Coming soon')).toHaveLength(4)
    expect(within(worlds).getAllByRole('link')).toHaveLength(1)
    expect(within(worlds).getByRole('link', { name: /World 1.*Getting started/ })).toHaveTextContent('Live')
    expect(screen.getByRole('link', { name: 'Shop: streak freezes, hints, looks' })).toHaveAttribute('href', '/shop')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    const cta = screen.getByRole('link', { name: /^Continue:/ })
    expect(cta.compareDocumentPosition(worlds) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(worlds).getAllByText(/^W[1-5]$/).map((el) => el.textContent)).toEqual(['W1', 'W2', 'W3', 'W4', 'W5'])
    expect(within(worlds).queryByText(/^CH /)).toBeNull()
    expect(screen.getByText(/Nothing here is a prize/)).toBeInTheDocument()
  })

  it('marks a world whose boss is beaten as locked in', async () => {
    show(<look.Home />, { bosses: { 1: { attempts: {}, passed: true, best: 9 } } })
    const link = await screen.findByRole('link', { name: /World 1.*Getting started/ })
    expect(link).toHaveTextContent('boss beaten')
    expect(link).toHaveTextContent('Locked in')
    expect(link).not.toHaveTextContent('Live')
  })
})

describe('scope WorldView', () => {
  it('lists World 1’s three levels and the boss trigger with its lock reason', async () => {
    show(<look.WorldView world={worldById(1)} />)
    const levels = await screen.findByRole('list', { name: 'Levels' })
    const rows = within(levels).getAllByRole('link')
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(['/level/w1-ch1', '/level/w1-ch2', '/level/w1-ch3'])
    expect(rows[0]).toHaveTextContent('0 of 4 lessons done')
    expect(rows[0]).toHaveTextContent('sim')
    expect(rows[1]).toHaveTextContent('Notes open · earning opens after Introduction to alpha design')
    expect(screen.getByText('Boss: Getting started')).toBeInTheDocument()
    expect(screen.getByText('10 mixed questions, 8 right to clear · pays $75,000')).toBeInTheDocument()
    expect(screen.getByText('Pass every level test in World 1 first (0 of 3 passed).')).toBeInTheDocument()
    expect(screen.getByText('Not armed')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Boss/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Worlds' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: /Fund/ })).toBeInTheDocument()
  })

  it('shows lesson progress, a passed test and the armed boss', async () => {
    const passed = { attempts: {}, passed: true, best: 5 }
    show(<look.WorldView world={worldById(1)} />, {
      lessons: lessonsOf('w1-ch1'),
      tests: { 'w1-ch1': passed, 'w1-ch2': passed, 'w1-ch3': passed },
    })
    const rows = within(await screen.findByRole('list', { name: 'Levels' })).getAllByRole('link')
    expect(rows[0]).toHaveTextContent('4 of 4 lessons done')
    expect(rows[0]).toHaveTextContent('passed')
    const boss = screen.getByRole('link', { name: /Boss: Getting started/ })
    expect(boss).toHaveAttribute('href', '/world/1/boss')
    expect(boss).toHaveTextContent('Armed')
  })

  it('says an unavailable world is coming soon, with no boss', async () => {
    show(<look.WorldView world={worldById(2)} />)
    expect(await screen.findByText('Coming soon')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Levels' })).toBeNull()
    expect(screen.queryByText(/Boss/)).toBeNull()
  })
})
