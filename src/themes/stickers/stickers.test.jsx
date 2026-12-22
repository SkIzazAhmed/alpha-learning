import { Suspense } from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { StoreProvider } from '@/progress/StoreProvider.jsx'
import { createStore, STORAGE_KEY } from '@/progress/store.js'
import { levelById, worldById, WORLDS } from '@/content/worlds/index.js'
import look from './index.js'
import Shell from './Shell.jsx'
import tokensCss from './tokens.css?raw'
import { describeLook } from '../lookSpec.jsx'

describeLook('Sticker album look', 'stickers', { look, Shell, tokensCss })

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
const stickers = () => within(screen.getByRole('list', { name: 'World 1 stickers' })).getAllByRole('listitem')

describe('sticker album Home', () => {
  it('has the fund, streak and goal on the cover, with Continue above the pages', async () => {
    show(<look.Home />)
    const worlds = await screen.findByRole('list', { name: 'Worlds' })
    expect(screen.getByRole('link', { name: /Fund \$10,000/ })).toHaveAttribute('href', '/shop')
    expect(screen.getByText('Streak: 0 days')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Today’s goal: 0 of 2 lessons done' })).toHaveTextContent('0/2')
    const cta = screen.getByRole('link', { name: /^Continue:/ })
    expect(cta.compareDocumentPosition(worlds) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Shop: streak freezes, hints, looks' })).toHaveAttribute('href', '/shop')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    expect(screen.getByText(/Nothing here is a prize/)).toBeInTheDocument()
  })

  it('has a page per world: World 1 open, four blank and coming soon', async () => {
    show(<look.Home />)
    const worlds = await screen.findByRole('list', { name: 'Worlds' })
    expect(within(worlds).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(
      WORLDS.map((w) => `World ${w.id}World ${w.id}: ${w.name}`), // the number shown, then the spoken title
    )
    expect(within(worlds).getAllByText('Coming soon')).toHaveLength(4)
    expect(within(worlds).getByRole('link', { name: 'World 1: Getting started' })).toHaveAttribute('href', '/world/1')
    expect(within(worlds).queryByRole('link', { name: /World 2/ })).toBeNull()
  })

  it('gives World 1 a sticker slot per level and a locked gold boss sticker', async () => {
    show(<look.Home />)
    await screen.findByRole('list', { name: 'World 1 stickers' })
    const slots = stickers()
    expect(slots).toHaveLength(4)
    expect(slots[0]).toHaveTextContent('Chapter 1')
    expect(slots[0]).toHaveTextContent('0 of 4 lessons done')
    expect(slots[0].querySelector('a')).toHaveClass('is-progress')
    expect(slots[1].querySelector('a')).toHaveClass('is-locked')
    expect(slots[1]).toHaveTextContent('Notes open')
    expect(slots[3]).toHaveTextContent('Boss sticker')
    expect(slots[3]).toHaveTextContent('Pass every level test in World 1 first (0 of 3 passed).')
    expect(slots[3].querySelector('a')).toBeNull()
  })

  it('sticks in a passed level’s sticker', async () => {
    show(<look.Home />, { lessons: lessonsOf('w1-ch1'), tests: { 'w1-ch1': passed } })
    await screen.findByRole('list', { name: 'World 1 stickers' })
    expect(stickers()[0].querySelector('a')).toHaveClass('is-earned')
    expect(stickers()[0]).toHaveTextContent('Earned')
    expect(stickers()[1].querySelector('a')).toHaveClass('is-progress')
    expect(screen.getByText('1 of 3 level stickers')).toBeInTheDocument()
  })
})

describe('sticker album WorldView', () => {
  it('lists World 1’s three levels with lock notes, and the locked boss', async () => {
    show(<look.WorldView world={worldById(1)} />)
    await screen.findByRole('list', { name: 'World 1 stickers' })
    const links = stickers().slice(0, 3).map((li) => li.querySelector('a'))
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/level/w1-ch1', '/level/w1-ch2', '/level/w1-ch3'])
    expect(links[1]).toHaveTextContent('Notes open · earning opens after Introduction to alpha design')
    expect(screen.getByText('10 mixed questions, 8 right to clear · pays $75,000')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Boss/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Worlds' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { level: 1, name: 'Getting started' })).toBeInTheDocument()
  })

  it('links the open gold sticker, and marks it once cleared', async () => {
    const tests = { 'w1-ch1': passed, 'w1-ch2': passed, 'w1-ch3': passed }
    const { unmount } = show(<look.WorldView world={worldById(1)} />, { tests })
    const boss = await screen.findByRole('link', { name: /Boss sticker/ })
    expect(boss).toHaveAttribute('href', '/world/1/boss')
    expect(boss).toHaveTextContent('Open now')
    unmount()
    show(<look.WorldView world={worldById(1)} />, { tests, bosses: { 1: passed } })
    expect(await screen.findByRole('link', { name: /Boss sticker/ })).toHaveTextContent('Cleared')
  })

  it('leaves an unavailable world’s page blank', async () => {
    show(<look.WorldView world={worldById(2)} />)
    expect(await screen.findByText('Coming soon')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: /stickers/ })).toBeNull()
    expect(screen.queryByText(/Boss/)).toBeNull()
  })
})
