import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { STORAGE_KEY } from '../progress/progress.js'
import { titleFor } from './RouteChange.jsx'

function memoryStorage(initial) {
  const m = new Map()
  if (initial) m.set(STORAGE_KEY, JSON.stringify(initial))
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}
const saved = { version: 2, theme: 'notebook', awards: {}, answers: {}, solved: {} }

function renderAt(path, storage = memoryStorage(saved)) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App storage={storage} />
    </MemoryRouter>,
  )
}

let scrollTo
beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  document.title = ''
})
afterEach(() => vi.restoreAllMocks())

describe('titleFor', () => {
  it('names each page', () => {
    expect(titleFor('/')).toBe('Alpha Lab')
    expect(titleFor('/pick-a-look')).toBe('Pick a look · Alpha Lab')
    expect(titleFor('/settings')).toBe('Settings · Alpha Lab')
    expect(titleFor('/station/turnover')).toBe('Turnover · Alpha Lab')
    expect(titleFor('/station/nope')).toBe('Alpha Lab')
  })
})

describe('route changes', () => {
  it('sets the title on first load without moving focus or scroll', async () => {
    renderAt('/station/metrics')
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Metrics' })
    expect(document.title).toBe('Metrics · Alpha Lab')
    expect(h1).not.toHaveFocus()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('does not steal focus when the first load redirects to the picker', () => {
    renderAt('/', memoryStorage())
    const h1 = screen.getByRole('heading', { level: 1, name: 'Pick a look' })
    expect(document.title).toBe('Pick a look · Alpha Lab')
    expect(h1).not.toHaveFocus()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('scrolls to the top, focuses the new heading and retitles after a link', async () => {
    renderAt('/station/start')
    await screen.findByRole('heading', { level: 1, name: 'Start here' })
    fireEvent.click(screen.getByRole('link', { name: 'Next: Metrics' }))
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Metrics' })
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    await waitFor(() => expect(h1).toHaveFocus())
    expect(h1).toHaveAttribute('tabindex', '-1')
    expect(document.title).toBe('Metrics · Alpha Lab')
  })

  it('focuses a lazily loaded heading once it appears', async () => {
    renderAt('/settings')
    fireEvent.click(screen.getByRole('link', { name: 'Home' }))
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Alpha Lab' })
    await waitFor(() => expect(h1).toHaveFocus())
    expect(document.title).toBe('Alpha Lab')
  })
})
