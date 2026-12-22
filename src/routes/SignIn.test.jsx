import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { STORAGE_KEY } from '@/progress/store.js'
import { createFakeRemote } from '@/sync/fakeRemote.js'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

const renderApp = (remote, storage = memoryStorage()) =>
  render(
    <MemoryRouter initialEntries={['/shop']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App storage={storage} remote={remote} />
    </MemoryRouter>,
  )

beforeEach(() => {
  delete document.documentElement.dataset.look
})

describe('sign-in screen', () => {
  it('shows the button and the privacy line in the notebook look, on any page', async () => {
    renderApp(createFakeRemote())
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(screen.getByText('Admins of this game can see your name, email and progress.')).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(document.documentElement.dataset.look).toBe('notebook')
    expect(screen.queryByRole('heading', { name: 'Shop' })).toBeNull()
  })

  it("uses this device's saved look", async () => {
    const storage = memoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, theme: 'market', looks: { notebook: true, market: true } }))
    renderApp(createFakeRemote(), storage)
    await screen.findByRole('button', { name: 'Continue with Google' })
    expect(document.documentElement.dataset.look).toBe('market')
  })

  it('signs in when the button is pressed', async () => {
    const remote = createFakeRemote({ user: null })
    const spy = vi.spyOn(remote, 'signIn')
    renderApp(remote)
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('heading', { level: 1, name: 'Shop' })).toBeInTheDocument()
  })

  it('says so when sign-in cannot start', async () => {
    const remote = createFakeRemote()
    remote._setOffline(true)
    renderApp(remote)
    // Offline, getUser itself fails: the sign-in screen still shows.
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
