import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { STORAGE_KEY, createStore } from '@/progress/store.js'
import { createFakeRemote } from './fakeRemote.js'

const user = { id: 'u1', name: 'Asha Rao', email: 'asha@example.com' }
const accountKey = `${STORAGE_KEY}:${user.id}`

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    has: (k) => m.has(k),
  }
}

// A saved state with one lesson done.
function played(lesson) {
  const s = memoryStorage()
  const store = createStore(s)
  store.completeLesson(lesson)
  return store.get()
}

function renderAt(path, { storage = memoryStorage(), remote } = {}) {
  const view = render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App storage={storage} remote={remote} />
    </MemoryRouter>,
  )
  return { ...view, storage, remote }
}

beforeEach(() => {
  delete document.documentElement.dataset.look
})

describe('no backend configured', () => {
  it('opens home with no sign-in, and Settings has no account section', async () => {
    renderAt('/settings')
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByText('Progress is saved in this browser only.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Account' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull()
  })
})

describe('signed out', () => {
  it('shows the sign-in screen, and while the session is unknown, the loading line', async () => {
    let answer
    const remote = { ...createFakeRemote(), getUser: () => new Promise((r) => (answer = r)) }
    renderAt('/', { remote })
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    await act(async () => answer(null))
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
  })
})

describe('signed in', () => {
  it('opens home and keeps progress under the account key', async () => {
    const remote = createFakeRemote({ user })
    const { storage } = renderAt('/', { remote })
    expect(await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })).toBeInTheDocument()
    await waitFor(() => expect(remote._rows.u1).toBeTruthy())
    expect(storage.has(STORAGE_KEY)).toBe(false)
  })

  it('Settings shows the name, sync status and Sign out, and no Admin link for players', async () => {
    const remote = createFakeRemote({ user })
    const spy = vi.spyOn(remote, 'isAdmin')
    renderAt('/settings', { remote })
    const account = await screen.findByRole('region', { name: 'Account' })
    expect(within(account).getByText('Asha Rao')).toBeInTheDocument()
    await waitFor(() => expect(remote._rows.u1).toBeTruthy())
    expect(await within(account).findByText('Saved')).toBeInTheDocument()
    expect(within(account).getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1))
    expect(within(account).queryByRole('link', { name: 'Admin' })).toBeNull()
  })

  it('shows an Admin link for admins', async () => {
    renderAt('/settings', { remote: createFakeRemote({ user, admins: ['ASHA@example.com'] }) })
    expect(await screen.findByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin')
  })

  it('treats a failed admin check as not an admin', async () => {
    const remote = createFakeRemote({ user, admins: [user.email] })
    remote.isAdmin = () => Promise.reject(new Error('down'))
    renderAt('/settings', { remote })
    await screen.findByRole('region', { name: 'Account' })
    await act(async () => {})
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull()
  })

  it('shows Saving… while a change waits, then Saved', async () => {
    const remote = createFakeRemote({ user })
    const { storage } = renderAt('/settings', { remote })
    await waitFor(() => expect(remote._rows.u1).toBeTruthy())
    fireEvent.click(await screen.findByRole('switch', { name: 'Sound' }))
    expect(await screen.findByText('Saving…')).toBeInTheDocument()
    expect(JSON.parse(storage.getItem(accountKey)).sound).toBe(true)
    expect(storage.has(STORAGE_KEY)).toBe(false)
    await waitFor(() => expect(remote._rows.u1.state.sound).toBe(true), { timeout: 4000 })
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it("shows the offline status when the account can't be reached", async () => {
    const remote = createFakeRemote({ user })
    renderAt('/settings', { remote })
    await waitFor(() => expect(remote._rows.u1).toBeTruthy())
    remote._setOffline(true)
    act(() => window.dispatchEvent(new Event('focus')))
    expect(await screen.findByText("Offline: will save when you're back online")).toBeInTheDocument()
  })

  it('Settings progress line and reset warning speak of the account', async () => {
    renderAt('/settings', { remote: createFakeRemote({ user }) })
    expect(await screen.findByText('Progress is saved to your account.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }))
    expect(
      screen.getByText(
        'Your fund goes back to the start and every lesson, call and test is cleared on every device signed in to this account. Your looks and settings stay. This cannot be undone.',
      ),
    ).toBeInTheDocument()
  })
})

describe('sign out', () => {
  it('online: saves, signs out and removes the account key', async () => {
    const remote = createFakeRemote({ user })
    const { storage } = renderAt('/settings', { remote })
    await waitFor(() => expect(remote._rows.u1).toBeTruthy())
    fireEvent.click(await screen.findByRole('switch', { name: 'Sound' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(remote._rows.u1.state.sound).toBe(true)
    expect(await remote.getUser()).toBeNull()
    expect(storage.has(accountKey)).toBe(false)
    expect(storage.has(`alphaLearn.sync:${user.id}`)).toBe(false)
  })

  it('offline with an unsaved change: warns; Stay keeps the session, Sign out anyway ends it', async () => {
    const remote = createFakeRemote({ user })
    const { storage } = renderAt('/settings', { remote })
    await waitFor(() => expect(remote._rows.u1).toBeTruthy())
    remote._setOffline(true)
    fireEvent.click(await screen.findByRole('switch', { name: 'Sound' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText("Some progress hasn't been saved yet. Signing out now loses it.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stay signed in' }))
    await waitFor(() => expect(screen.queryByText(/Signing out now loses it/)).toBeNull())
    expect(screen.getByRole('region', { name: 'Account' })).toBeInTheDocument()
    expect(storage.has(accountKey)).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    const anyway = await screen.findByRole('button', { name: 'Sign out anyway' })
    remote._setOffline(false) // the real remote signs this device out offline too
    fireEvent.click(anyway)
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(storage.has(accountKey)).toBe(false)
    expect(await remote.getUser()).toBeNull()
    expect(remote._rows.u1.state.sound).toBe(false)
  })
})

describe('guest progress on this device and in the account', () => {
  function setup() {
    const storage = memoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify(played('w1-ch1-l1')))
    const remote = createFakeRemote({ user, rows: { u1: { state: played('w1-ch1-l2'), version: 1 } } })
    return renderAt('/', { storage, remote })
  }

  it('asks which to keep; keeping the account drops the device copy', async () => {
    const { storage } = setup()
    expect(await screen.findByText('You have progress on this device and in your account')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Use this device's progress" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: "Keep your account's progress" }))
    await waitFor(() => expect(screen.queryByText('You have progress on this device and in your account')).toBeNull())
    await waitFor(() => expect(storage.has(STORAGE_KEY)).toBe(false))
    const saved = JSON.parse(storage.getItem(accountKey))
    expect(saved.lessons['w1-ch1-l2']).toBe(true)
    expect(saved.lessons['w1-ch1-l1']).toBeUndefined()
  })

  it("using this device's progress makes it the account's", async () => {
    const { storage, remote } = setup()
    fireEvent.click(await screen.findByRole('button', { name: "Use this device's progress" }))
    await waitFor(() => expect(remote._rows.u1.state.lessons['w1-ch1-l1']).toBe(true), { timeout: 4000 })
    expect(remote._rows.u1.state.lessons['w1-ch1-l2']).toBeUndefined()
    expect(storage.has(STORAGE_KEY)).toBe(false)
  })
})

describe('StrictMode', () => {
  it("survives the double effect: one engine runs and the guest choice still resolves", async () => {
    const storage = memoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify(played('w1-ch1-l1')))
    const remote = createFakeRemote({ user, rows: { u1: { state: played('w1-ch1-l2'), version: 1 } } })
    const pulls = vi.spyOn(remote, 'pull')
    render(
      <StrictMode>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <App storage={storage} remote={remote} />
        </MemoryRouter>
      </StrictMode>,
    )
    fireEvent.click(await screen.findByRole('button', { name: "Use this device's progress" }))
    await waitFor(() => expect(remote._rows.u1.state.lessons['w1-ch1-l1']).toBe(true), { timeout: 4000 })
    expect(screen.queryByText('You have progress on this device and in your account')).toBeNull()
    expect(pulls.mock.calls.length).toBeLessThanOrEqual(3)
  })
})

// A fake whose session changes can be pushed from outside, as another tab or an expired
// refresh would.
function switchable(remote) {
  const listeners = new Set()
  return {
    ...remote,
    onUserChange(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    emit: (next) => listeners.forEach((fn) => fn(next)),
  }
}

describe('the session ends or changes outside Settings', () => {
  it("signed out elsewhere: this account's progress leaves the browser", async () => {
    const remote = switchable(createFakeRemote({ user }))
    const { storage } = renderAt('/settings', { remote })
    await waitFor(() => expect(remote._rows.u1).toBeTruthy())
    fireEvent.click(await screen.findByRole('switch', { name: 'Sound' }))
    storage.setItem(`alphaLearn.sync:${user.id}`, '[]')
    expect(storage.has(accountKey)).toBe(true)
    await act(async () => remote.emit(null))
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(storage.has(accountKey)).toBe(false)
    expect(storage.has(`alphaLearn.sync:${user.id}`)).toBe(false)
  })

  it("another player signs in: the first one's progress leaves the browser, with no Admin flash", async () => {
    const other = { id: 'u2', name: 'Ravi Kumar', email: 'ravi@example.com' }
    const remote = switchable(createFakeRemote({ user, admins: [user.email] }))
    const { storage } = renderAt('/settings', { remote })
    expect(await screen.findByRole('link', { name: 'Admin' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch', { name: 'Sound' }))
    expect(storage.has(accountKey)).toBe(true)

    remote.isAdmin = () => new Promise(() => {}) // the new player's check never answers
    const added = []
    const watch = new MutationObserver((records) => records.forEach((r) => added.push(...r.addedNodes)))
    watch.observe(document.body, { childList: true, subtree: true })
    await act(async () => remote.emit(other))
    expect(await screen.findByText('Ravi Kumar')).toBeInTheDocument()
    added.push(...watch.takeRecords().flatMap((r) => [...r.addedNodes]))
    watch.disconnect()
    const flashed = added.some((n) => n.nodeType === 1 && (n.matches('a[href="/admin"]') || n.querySelector('a[href="/admin"]')))
    expect(flashed).toBe(false)
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull()
    expect(storage.has(accountKey)).toBe(false)
  })
})

describe('guest choice dialog', () => {
  it('has no close button and starts on keeping the account', async () => {
    const storage = memoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify(played('w1-ch1-l1')))
    const remote = createFakeRemote({ user, rows: { u1: { state: played('w1-ch1-l2'), version: 1 } } })
    renderAt('/', { storage, remote })
    const keep = await screen.findByRole('button', { name: "Keep your account's progress" })
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    await waitFor(() => expect(keep).toHaveFocus())
  })
})

describe('a session that was already gone when the app opened', () => {
  function leftBehind() {
    const storage = memoryStorage()
    storage.setItem('alphaLearn.lastAccount', 'u1')
    storage.setItem(accountKey, JSON.stringify(played('w1-ch1-l1')))
    storage.setItem(`alphaLearn.sync:${user.id}`, '[]')
    return storage
  }

  it('remembers who signed in last', async () => {
    const { storage } = renderAt('/', { remote: createFakeRemote({ user }) })
    await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })
    await waitFor(() => expect(storage.getItem('alphaLearn.lastAccount')).toBe('u1'))
  })

  it("signed out for sure: the last account's progress leaves the browser", async () => {
    const storage = leftBehind()
    renderAt('/', { storage, remote: createFakeRemote() })
    await screen.findByRole('button', { name: 'Continue with Google' })
    expect(storage.has(accountKey)).toBe(false)
    expect(storage.has(`alphaLearn.sync:${user.id}`)).toBe(false)
    expect(storage.has('alphaLearn.lastAccount')).toBe(false)
  })

  it('signed out for sure, told by a session event before getUser answers: wiped too', async () => {
    const storage = leftBehind()
    const fake = createFakeRemote()
    let answer
    const remote = switchable({ ...fake, getUser: () => new Promise((r) => (answer = r)) })
    renderAt('/', { storage, remote })
    // auth-js sends SIGNED_OUT for a dead refresh token before the session read resolves.
    await act(async () => remote.emit(null))
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(storage.has(accountKey)).toBe(false)
    expect(storage.has(`alphaLearn.sync:${user.id}`)).toBe(false)
    expect(storage.has('alphaLearn.lastAccount')).toBe(false)
    await act(async () => answer(null))
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
  })

  it("the session can't be checked (offline): everything stays", async () => {
    const storage = leftBehind()
    const remote = createFakeRemote()
    remote._setOffline(true)
    renderAt('/', { storage, remote })
    await screen.findByRole('button', { name: 'Continue with Google' })
    expect(storage.has(accountKey)).toBe(true)
    expect(storage.has(`alphaLearn.sync:${user.id}`)).toBe(true)
    expect(storage.getItem('alphaLearn.lastAccount')).toBe('u1')
  })

  it('signing out in Settings forgets the last account too', async () => {
    const remote = createFakeRemote({ user })
    const { storage } = renderAt('/settings', { remote })
    await waitFor(() => expect(storage.getItem('alphaLearn.lastAccount')).toBe('u1'))
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    await screen.findByRole('button', { name: 'Continue with Google' })
    expect(storage.has('alphaLearn.lastAccount')).toBe(false)
  })
})
