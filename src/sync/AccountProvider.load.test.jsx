import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createFakeRemote } from './fakeRemote.js'

const loadRemote = vi.fn()
vi.mock('./config.js', async (original) => ({ ...(await original()), loadRemote: (...args) => loadRemote(...args) }))

const { AccountProvider } = await import('./AccountProvider.jsx')

describe('the backend fails to load', () => {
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
