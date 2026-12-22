import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { STORAGE_KEY } from '../progress/store.js'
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
function renderAt(path, storage = memoryStorage()) {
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
    expect(titleFor('/')).toBe('AlphaLearn')
    expect(titleFor('/shop')).toBe('Shop · AlphaLearn')
    expect(titleFor('/settings')).toBe('Settings · AlphaLearn')
    expect(titleFor('/admin')).toBe('Admin · AlphaLearn')
    expect(titleFor('/world/1')).toBe('World 1: Getting started · AlphaLearn')
    expect(titleFor('/world/1/boss')).toBe('Boss round · World 1 · AlphaLearn')
    expect(titleFor('/level/w1-ch1')).toBe('Chapter 1: Introduction to alpha design · AlphaLearn')
    expect(titleFor('/level/w1-ch1/test')).toBe('Level test · Chapter 1 · AlphaLearn')
    expect(titleFor('/level/w1-ch1/call/2')).toBe('Trade call 2 · Chapter 1 · AlphaLearn')
    expect(titleFor('/lesson/w1-ch1-l1')).toBe('What an alpha is · AlphaLearn')
    expect(titleFor('/level/nope')).toBe('AlphaLearn')
    expect(titleFor('/lesson/nope')).toBe('AlphaLearn')
    expect(titleFor('/world/9')).toBe('AlphaLearn')
  })
})

describe('route changes', () => {
  it('sets the title on first load without moving focus or scroll', async () => {
    renderAt('/level/w1-ch1')
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Introduction to alpha design' })
    expect(document.title).toBe('Chapter 1: Introduction to alpha design · AlphaLearn')
    expect(h1).not.toHaveFocus()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('does not steal focus when the first load redirects home', async () => {
    renderAt('/nope')
    const h1 = await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })
    expect(document.title).toBe('AlphaLearn')
    expect(h1).not.toHaveFocus()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('scrolls to the top, focuses the new heading and retitles after a link', async () => {
    renderAt('/world/1')
    await screen.findByRole('heading', { level: 1, name: 'Getting started' })
    fireEvent.click(screen.getAllByRole('link', { name: /Introduction to alpha design/ })[0])
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Introduction to alpha design' })
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    await waitFor(() => expect(h1).toHaveFocus())
    expect(h1).toHaveAttribute('tabindex', '-1')
    expect(document.title).toBe('Chapter 1: Introduction to alpha design · AlphaLearn')
  })

  it('focuses a lazily loaded heading once it appears', async () => {
    renderAt('/settings')
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    fireEvent.click(screen.getByRole('link', { name: 'Home' }))
    const h1 = await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })
    await waitFor(() => expect(h1).toHaveFocus())
    expect(document.title).toBe('AlphaLearn')
  })
})

describe('malformed addresses', () => {
  it('titleFor does not throw on a bad % escape', () => {
    expect(() => titleFor('/lesson/%E0')).not.toThrow()
    expect(titleFor('/lesson/%E0')).toBe('AlphaLearn')
    expect(titleFor('/world/%')).toBe('AlphaLearn')
  })

  it('a typed address with a bad % escape still shows the app', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderAt('/lesson/%E0')
    expect(await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })).toBeInTheDocument()
  })
})
