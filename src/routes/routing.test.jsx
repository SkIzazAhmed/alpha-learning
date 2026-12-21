import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { STORAGE_KEY } from '../progress/progress.js'

function memoryStorage(initial) {
  const m = new Map()
  if (initial) m.set(STORAGE_KEY, JSON.stringify(initial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

const saved = (over = {}) => ({
  version: 2,
  theme: 'market',
  awards: { start: 20 },
  answers: {},
  ...over,
})

function renderAt(path, storage) {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <App storage={storage} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  delete document.documentElement.dataset.look
})

describe('routes', () => {
  it('shows the picker at / when no look is saved', () => {
    renderAt('/', memoryStorage())
    expect(screen.getByRole('heading', { name: 'Pick a look' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Choose a look' })).toBeDisabled()
    expect(document.documentElement.dataset.look).toBeUndefined()
  })

  it('sends a first-visit station link through the picker and back to that station', async () => {
    const user = { click: async (el) => fireEvent.click(el) }
    renderAt('/station/turnover', memoryStorage())
    expect(screen.getByRole('heading', { name: 'Pick a look' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /Market page/ }))
    await user.click(screen.getByRole('button', { name: 'Use Market page' }))
    expect(await screen.findByRole('heading', { name: 'Turnover' })).toBeInTheDocument()
    expect(document.documentElement.dataset.look).toBe('market')
  })

  it('goes to home after picking when no station was requested', async () => {
    const user = { click: async (el) => fireEvent.click(el) }
    renderAt('/', memoryStorage())
    await user.click(screen.getByRole('radio', { name: /Lab notebook/ }))
    await user.click(screen.getByRole('button', { name: 'Use Lab notebook' }))
    expect(await screen.findByRole('heading', { name: 'Alpha Lab' })).toBeInTheDocument()
  })

  it('renders the saved look home', async () => {
    renderAt('/', memoryStorage(saved()))
    expect(await screen.findByRole('heading', { name: 'Alpha Lab' })).toBeInTheDocument()
    expect(document.documentElement.dataset.look).toBe('market')
  })

  it('sets the browser bar colour for each look', async () => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = '#12142b'
    document.head.appendChild(meta)
    const colours = { scope: '#12142b', notebook: '#ffffff', market: '#fde8da', stickers: '#d62839' }
    for (const [theme, colour] of Object.entries(colours)) {
      const { unmount } = renderAt('/', memoryStorage(saved({ theme })))
      expect(meta.content).toBe(colour)
      unmount()
    }
    meta.remove()
  })

  it('treats an unknown saved look as none', () => {
    renderAt('/', memoryStorage(saved({ theme: 'nope' })))
    expect(screen.getByRole('heading', { name: 'Pick a look' })).toBeInTheDocument()
  })

  it('shows a plain not-found screen for an unknown station', () => {
    renderAt('/station/foo', memoryStorage(saved()))
    expect(screen.getByRole('heading', { name: 'No station called foo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  })

  it('opens the picker from Settings with the current look preselected and keeps XP', async () => {
    const user = { click: async (el) => fireEvent.click(el) }
    const storage = memoryStorage(saved())
    renderAt('/settings', storage)
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByText('Your progress is saved in this browser only.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Change look' }))
    expect(screen.getByRole('radio', { name: /Market page/ })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('radio', { name: /Sticker album/ }))
    await user.click(screen.getByRole('button', { name: 'Use Sticker album' }))
    const stored = JSON.parse(storage.getItem(STORAGE_KEY))
    expect(stored.theme).toBe('stickers')
    expect(stored.awards.start).toBe(20)
  })

  it('only erases progress after Erase is pressed', async () => {
    const user = { click: async (el) => fireEvent.click(el) }
    const storage = memoryStorage(saved())
    renderAt('/settings', storage)
    await user.click(screen.getByRole('button', { name: 'Reset progress' }))
    expect(screen.getByText('Erase all your XP and answers?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(JSON.parse(storage.getItem(STORAGE_KEY)).awards.start).toBe(20)
    await user.click(screen.getByRole('button', { name: 'Reset progress' }))
    await user.click(screen.getByRole('button', { name: 'Erase' }))
    const after = JSON.parse(storage.getItem(STORAGE_KEY))
    expect(after.awards).toEqual({})
    expect(after.theme).toBe('market')
  })
})
