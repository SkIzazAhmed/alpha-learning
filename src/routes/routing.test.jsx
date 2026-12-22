import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { createStore, STORAGE_KEY } from '../progress/store.js'
import { levelById } from '../content/worlds/index.js'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

// A saved game with extra money in the fund (and optionally other fields).
function withFund(extra, over = {}) {
  const storage = memoryStorage()
  const blank = createStore(storage).get()
  const ledger = extra ? [{ id: 'extra', kind: 'seed', amount: extra, seq: 0 }] : []
  storage.setItem(STORAGE_KEY, JSON.stringify({ ...blank, ledger, ...over }))
  return storage
}

const saved = (storage) => JSON.parse(storage.getItem(STORAGE_KEY))

function renderAt(path, storage = memoryStorage()) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App storage={storage} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  delete document.documentElement.dataset.look
})

describe('routes', () => {
  it('/admin goes to the home page when accounts are off, like any unknown path', async () => {
    renderAt('/admin')
    expect(await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Admin' })).toBeNull()
  })

  it('/ shows the home page in the notebook look with the fund, World 1 and coming-soon worlds', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })).toBeInTheDocument()
    expect(document.documentElement.dataset.look).toBe('notebook')
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByRole('link', { name: /Fund \$10,000/ })).toHaveAttribute('href', '/shop')
    expect(screen.getByRole('link', { name: /World 1.*Getting started/ })).toHaveAttribute('href', '/world/1')
    const worlds = screen.getByRole('list', { name: 'Worlds' })
    expect(within(worlds).getAllByText('Coming soon')).toHaveLength(4)
    expect(within(worlds).getAllByRole('link')).toHaveLength(1)
    expect(screen.getByText('Nothing here is a prize: copying answers only skips the learning.')).toBeInTheDocument()
  })

  it('/ shows settle notices and lets them be dismissed', async () => {
    const storage = withFund(0, { notices: [{ id: 'settle:2026-12-20', text: 'Running costs: 1 day missed, −$200.' }] })
    renderAt('/', storage)
    expect(await screen.findByText('Running costs: 1 day missed, −$200.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText('Running costs: 1 day missed, −$200.')).toBeNull()
    expect(saved(storage).notices[0].dismissed).toBe(true)
  })

  it('/world/1 lists its levels and the locked boss; /world/2 is coming soon with no boss link', async () => {
    const { unmount } = renderAt('/world/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Getting started' })).toBeInTheDocument()
    // Later levels name it too ("earning opens after …"), so take the first.
    expect(screen.getAllByRole('link', { name: /Introduction to alpha design/ })[0]).toHaveAttribute('href', '/level/w1-ch1')
    expect(screen.getByText(/Pass every level test in World 1 first/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Boss/ })).toBeNull()
    unmount()
    renderAt('/world/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Design and evaluation' })).toBeInTheDocument()
    expect(screen.getByText('Coming soon')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Boss/ })).toBeNull()
  })

  it('/level/w1-ch1 shows the chapter, book reference, lessons and why calls and the test are shut', async () => {
    renderAt('/level/w1-ch1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Introduction to alpha design' })).toBeInTheDocument()
    expect(screen.getByText('Finding Alphas, chapter 1, page 3')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /What an alpha is/ })).toHaveAttribute('href', '/lesson/w1-ch1-l1')
    expect(screen.getAllByText(/Finish this level’s lessons first \(0 of 4 done\)/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: /Trade call/ })).toBeNull()
    expect(screen.queryByText(/earning opens after/)).toBeNull()
  })

  it('/level/w1-ch2 shows the lock reason before ch1’s test is passed', async () => {
    renderAt('/level/w1-ch2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Alpha genesis: an alpha’s life cycle' })).toBeInTheDocument()
    expect(screen.getByText('Finding Alphas, chapter 2, page 7')).toBeInTheDocument()
    expect(screen.getByText('Notes open · earning opens after Introduction to alpha design')).toBeInTheDocument()
    expect(screen.getAllByText('Pass Introduction to alpha design’s level test first.').length).toBeGreaterThan(0)
  })

  it('/level/w1-ch2 marks lessons read before it could earn as "Done · replay to earn"', async () => {
    const storage = memoryStorage()
    const s = createStore(storage)
    for (const id of ['w1-ch2', 'w1-ch1']) for (const lesson of levelById(id).lessons) s.completeLesson(lesson.id)
    const bank = levelById('w1-ch1').bank
    const a = s.startTest('level', 'w1-ch1')
    for (const d of a.draw) s.answerTest('level', 'w1-ch1', d.id, bank.find((q) => q.id === d.id).answer)
    s.finishTest('level', 'w1-ch1')
    renderAt('/level/w1-ch2', storage)
    await screen.findByRole('heading', { level: 1, name: levelById('w1-ch2').title })
    const lessons = within(screen.getByRole('region', { name: 'Lessons' }))
    expect(lessons.getAllByText(/^Done · replay to earn \$[\d,]+$/)).toHaveLength(levelById('w1-ch2').lessons.length)
    expect(lessons.queryByText(/^Done$/)).toBeNull()
  })

  it('/lesson/:id opens the lesson player inside one main landmark with one fund counter', async () => {
    renderAt('/lesson/w1-ch1-l1')
    expect(await screen.findByRole('heading', { name: 'What an alpha is' })).toBeInTheDocument()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: /Fund/ })).toHaveLength(1)
  })

  it('/level/:id/call/:n and /level/:id/test render their players', async () => {
    const { unmount } = renderAt('/level/w1-ch1/call/1')
    expect(await screen.findByText(/Finish this level’s lessons first/)).toBeInTheDocument()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: /Fund/ })).toHaveLength(1)
    unmount()
    renderAt('/level/w1-ch1/test')
    expect(await screen.findByText(/Finish this level’s lessons first/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Fund/ })).toHaveLength(1)
  })

  it('/world/1/boss renders the boss player with its lock reason', async () => {
    renderAt('/world/1/boss')
    expect(await screen.findByText(/Pass every level test in World 1 first/)).toBeInTheDocument()
    expect(screen.getAllByRole('main')).toHaveLength(1)
  })

  it('/shop and /settings render', async () => {
    const { unmount } = renderAt('/shop')
    expect(await screen.findByRole('heading', { level: 1, name: 'Shop' })).toBeInTheDocument()
    unmount()
    renderAt('/settings')
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByText('Progress is saved in this browser only.')).toBeInTheDocument()
  })

  it('sends unknown paths and ids home', async () => {
    for (const path of ['/nope', '/station/metrics', '/pick-a-look', '/level/nope', '/lesson/nope', '/world/9', '/level/w1-ch1/call/9', '/world/2/boss']) {
      const { unmount } = renderAt(path)
      expect(await screen.findByRole('heading', { level: 1, name: path === '/world/2/boss' ? 'Design and evaluation' : 'AlphaLearn' })).toBeInTheDocument()
      unmount()
    }
  })

  it('buying a look and choosing it in Settings switches data-look', async () => {
    const storage = withFund(100000)
    const { unmount } = renderAt('/shop', storage)
    await screen.findByRole('heading', { level: 1, name: 'Shop' })
    fireEvent.click(screen.getByRole('button', { name: 'Buy Look: Market page for $100,000' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buy Look: Market page for $100,000?' })
    expect(within(dialog).getByText(/cannot be undone/)).toBeInTheDocument()
    expect(saved(storage).looks.market).toBeUndefined()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Buy' }))
    expect(saved(storage).looks.market).toBe(true)
    expect(screen.getByRole('button', { name: 'Use Look: Market page' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Buy Look: Signal scope for $100,000' })).toBeDisabled()
    unmount()
    renderAt('/settings', storage)
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    const looks = screen.getByRole('radiogroup', { name: 'Looks' })
    expect(within(looks).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Lab notebook', 'Market page'])
    fireEvent.click(within(looks).getByRole('radio', { name: 'Market page' }))
    expect(document.documentElement.dataset.look).toBe('market')
    expect(saved(storage).theme).toBe('market')
  })

  it('buying a look asks first, and Cancel spends nothing', async () => {
    const storage = withFund(100000)
    renderAt('/shop', storage)
    await screen.findByRole('heading', { level: 1, name: 'Shop' })
    fireEvent.click(screen.getByRole('button', { name: 'Buy Look: Signal scope for $100,000' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buy Look: Signal scope for $100,000?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(saved(storage).looks.scope).toBeUndefined()
    expect(saved(storage).ledger.filter((e) => e.kind === 'buy')).toEqual([])
  })

  it('an owned look can be put to use from the shop', async () => {
    const storage = withFund(0, { looks: { notebook: true, scope: true } })
    renderAt('/shop', storage)
    await screen.findByRole('heading', { level: 1, name: 'Shop' })
    fireEvent.click(screen.getByRole('button', { name: 'Use Look: Signal scope' }))
    expect(document.documentElement.dataset.look).toBe('scope')
    expect(await screen.findByRole('button', { name: 'Look: Signal scope in use' })).toBeDisabled()
  })

  it('the shop sells freezes up to two and refuses what the fund cannot pay', async () => {
    const storage = withFund(40000)
    renderAt('/shop', storage)
    await screen.findByRole('heading', { level: 1, name: 'Shop' })
    const freeze = () => screen.getByRole('button', { name: /^Buy Streak freeze/ })
    fireEvent.click(freeze())
    fireEvent.click(freeze())
    expect(screen.getByText(/Streak freeze \(you have 2\)/)).toBeInTheDocument()
    expect(freeze()).toBeDisabled()
    // $50,000 − $40,000 = $10,000 left: a $15,000 hint is out of reach.
    expect(screen.getByRole('button', { name: /^Buy Test hint/ })).toBeDisabled()
  })

  it('Settings sound toggle persists', async () => {
    const storage = withFund(0)
    const { unmount } = renderAt('/settings', storage)
    const toggle = await screen.findByRole('switch', { name: 'Sound' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(toggle)
    expect(saved(storage).sound).toBe(true)
    unmount()
    renderAt('/settings', storage)
    expect(await screen.findByRole('switch', { name: 'Sound' })).toHaveAttribute('aria-checked', 'true')
  })

  it('Settings reset asks first and keeps looks', async () => {
    const storage = withFund(5000, { looks: { notebook: true, market: true }, theme: 'market', lessons: { 'w1-ch1-l1': true } })
    renderAt('/settings', storage)
    fireEvent.click(await screen.findByRole('button', { name: 'Reset progress' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(saved(storage).lessons['w1-ch1-l1']).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }))
    fireEvent.click(screen.getByRole('button', { name: 'Erase' }))
    const after = saved(storage)
    expect(after.lessons).toEqual({})
    expect(after.ledger).toEqual([])
    expect(after.theme).toBe('market')
    expect(after.looks.market).toBe(true)
  })

  it('sets the browser bar colour for each look', async () => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
    const colours = { scope: '#12142b', notebook: '#ffffff', market: '#fde8da', stickers: '#d62839' }
    for (const [theme, colour] of Object.entries(colours)) {
      const looks = { notebook: true, [theme]: true }
      const { unmount } = renderAt('/', withFund(0, { theme, looks }))
      await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })
      expect(meta.content).toBe(colour)
      expect(document.documentElement.dataset.look).toBe(theme)
      unmount()
    }
    meta.remove()
  })
})
