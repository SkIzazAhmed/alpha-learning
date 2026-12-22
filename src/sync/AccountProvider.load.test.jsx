import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createFakeRemote } from './fakeRemote.js'

const loadRemote = vi.fn()
vi.mock('./config.js', async (original) => ({ ...(await original()), loadRemote: (...args) => loadRemote(...args) }))

const { AccountProvider } = await import('./AccountProvider.jsx')

const realLocation = window.location
afterEach(() => {
  Object.defineProperty(window, 'location', { value: realLocation, configurable: true })
  loadRemote.mockReset()
})

const renderProvider = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AccountProvider config={{ mode: 'supabase', url: 'x', anonKey: 'y' }}>
        <p>app</p>
      </AccountProvider>
    </MemoryRouter>,
  )

describe('the backend fails to load', () => {
  it('offers a reload when trying again fails too', async () => {
    const reload = vi.fn()
    Object.defineProperty(window, 'location', { value: { ...realLocation, reload }, configurable: true })
    loadRemote.mockRejectedValue(new Error('chunk failed'))
    renderProvider()
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Reload' }))
    expect(reload).toHaveBeenCalledTimes(1)
    expect(screen.getByText("Couldn't start AlphaLearn. Check your connection and try again.")).toBeInTheDocument()
  })

  it('says so and loads again on Try again', async () => {
    loadRemote.mockRejectedValueOnce(new Error('chunk failed')).mockResolvedValueOnce(createFakeRemote())
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AccountProvider config={{ mode: 'supabase', url: 'x', anonKey: 'y' }}>
          <p>app</p>
        </AccountProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText("Couldn't start AlphaLearn. Check your connection and try again.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(loadRemote).toHaveBeenCalledTimes(2)
  })
})
