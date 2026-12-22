import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/App'
import { LEVELS } from '@/content/worlds/index.js'
import { createFakeRemote } from '@/sync/fakeRemote.js'

const me = { id: 'boss', name: 'Ada Admin', email: 'ada@example.com' }
const [L1, L2, L3] = LEVELS
const TODAY = new Date(2026, 11, 22, 12, 0)

const summary = (over) => ({ fund: 10000, streak: 0, levelsPassed: [], furthest: null, lastPlayed: null, playedDays: [], ...over })

const PLAYERS = [
  {
    user_id: 'p1',
    name: 'Bela Sen',
    email: 'bela@example.com',
    last_seen_at: new Date(2026, 11, 10, 9).toISOString(),
    summary: summary({ fund: 12500, streak: 6, levelsPassed: [L1.id, L2.id, 'boss:1'], furthest: L2.id, lastPlayed: '2026-12-10' }),
  },
  {
    user_id: 'p2',
    name: 'Chirag Das',
    email: 'cd@college.test',
    last_seen_at: new Date(2026, 11, 1, 9).toISOString(),
    summary: summary({ fund: 9000, streak: 3, levelsPassed: [L1.id], furthest: L1.id, lastPlayed: '2026-12-21' }),
  },
  { user_id: 'p3', name: 'Dev Roy', email: 'dev@example.com', last_seen_at: null, summary: null },
]

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

function fake({ admins = [me.email], players = PLAYERS, activity = [] } = {}) {
  const remote = createFakeRemote({ user: me, admins })
  remote.adminPlayers = vi.fn(async () => players)
  remote.adminActivity = vi.fn(async () => activity)
  return remote
}

function renderAdmin(remote) {
  return render(
    <MemoryRouter initialEntries={['/admin']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App storage={memoryStorage()} remote={remote} />
    </MemoryRouter>,
  )
}

const playersTable = () => screen.findByRole('table', { name: 'Players' })
const bodyRows = (table) => within(table).getAllByRole('row').slice(1)
const cells = (row) => [...row.querySelectorAll('th, td')].map((c) => c.textContent)
const names = (table) => bodyRows(table).map((row) => cells(row)[0])
const shortDate = (date) => date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(TODAY)
})
afterEach(() => vi.useRealTimers())

describe('admin page access', () => {
  it('tells a player who is not an admin, and asks for no data', async () => {
    const remote = fake({ admins: [] })
    renderAdmin(remote)
    expect(await screen.findByText('This page is for admins.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(remote.adminPlayers).not.toHaveBeenCalled()
    expect(remote.adminActivity).not.toHaveBeenCalled()
  })

  it('goes to the home page when accounts are off, as before accounts', async () => {
    renderAdmin(null)
    expect(await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Admin' })).toBeNull()
    expect(screen.queryByText('This page is for admins.')).toBeNull()
  })

  it('links back to Settings', async () => {
    renderAdmin(fake())
    expect(await screen.findByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('does not turn an admin away while the admin check is still running', async () => {
    const remote = fake()
    remote.isAdmin = () => new Promise(() => {})
    renderAdmin(remote)
    expect(await screen.findByRole('heading', { level: 1, name: 'Admin' })).toBeInTheDocument()
    expect(screen.queryByText('This page is for admins.')).toBeNull()
  })

  it.each([
    ['could not reach the server', Object.assign(new Error('Offline'), { offline: true })],
    ['failed on the server', new Error('boom')],
  ])('offers to try again when the admin check %s', async (_, error) => {
    const remote = fake()
    const check = remote.isAdmin
    remote.isAdmin = vi.fn(check).mockRejectedValueOnce(error)
    renderAdmin(remote)
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load players. Check your connection and try again.")
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await playersTable()).toBeInTheDocument()
  })
})

describe('players table', () => {
  it('lists each player, most recently active first', async () => {
    renderAdmin(fake())
    const table = await playersTable()
    expect(within(table).getAllByRole('columnheader').map((h) => h.querySelector('button').textContent)).toEqual([
      'Name', 'Email', 'Furthest level', 'Levels passed', 'Fund', 'Streak', 'Last active',
    ])
    expect(within(table).getByRole('columnheader', { name: 'Last active' })).toHaveAttribute('aria-sort', 'descending')
    expect(bodyRows(table).map(cells)).toEqual([
      // lastPlayed is later than last_seen_at; played yesterday, so the streak stands
      ['Chirag Das', 'cd@college.test', L1.title, '1', '$9,000', '3', shortDate(new Date(2026, 11, 21))],
      // boss:1 is not counted as a level; not played since before yesterday, so no streak
      ['Bela Sen', 'bela@example.com', L2.title, '2', '$12,500', '0', shortDate(new Date(2026, 11, 10))],
      ['Dev Roy', 'dev@example.com', 'Not started', '0', '—', '0', 'Never'],
    ])
  })

  it('sorts by the column header clicked, and flips on a second click', async () => {
    renderAdmin(fake())
    const table = await playersTable()
    fireEvent.click(within(table).getByRole('button', { name: 'Name' }))
    expect(names(table)).toEqual(['Bela Sen', 'Chirag Das', 'Dev Roy'])
    expect(within(table).getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
    expect(within(table).getByRole('columnheader', { name: 'Last active' })).not.toHaveAttribute('aria-sort')
    fireEvent.click(within(table).getByRole('button', { name: 'Name' }))
    expect(names(table)).toEqual(['Dev Roy', 'Chirag Das', 'Bela Sen'])
    fireEvent.click(within(table).getByRole('button', { name: 'Fund' }))
    expect(names(table)).toEqual(['Bela Sen', 'Chirag Das', 'Dev Roy'])
  })

  it('filters by name or email, ignoring case', async () => {
    renderAdmin(fake())
    const table = await playersTable()
    const search = screen.getByRole('searchbox', { name: 'Search players' })
    fireEvent.change(search, { target: { value: 'bELA' } })
    expect(names(table)).toEqual(['Bela Sen'])
    fireEvent.change(search, { target: { value: 'COLLEGE' } })
    expect(names(table)).toEqual(['Chirag Das'])
    fireEvent.change(search, { target: { value: 'nobody' } })
    expect(screen.getByText('No players match.')).toBeInTheDocument()
  })

  it('copes with a malformed summary written by a client', async () => {
    const players = [
      {
        user_id: 'x',
        name: 'Odd One',
        email: 'odd@example.com',
        last_seen_at: null,
        summary: { fund: '999', streak: 'lots', levelsPassed: `${L1.id},${L2.id}`, furthest: 7, lastPlayed: 20261221 },
      },
      {
        user_id: 'y',
        name: 'Worse One',
        email: 'worse@example.com',
        last_seen_at: null,
        summary: { fund: null, streak: 2, levelsPassed: { length: 3 }, lastPlayed: 'yesterday' },
      },
    ]
    renderAdmin(fake({ players }))
    const table = await playersTable()
    expect(bodyRows(table).map(cells)).toEqual([
      ['Odd One', 'odd@example.com', 'Not started', '0', '—', '0', 'Never'],
      ['Worse One', 'worse@example.com', 'Not started', '0', '—', '0', 'Never'],
    ])
    const stops = screen.getByRole('table', { name: 'Where people stop: players who passed each level' })
    expect(bodyRows(stops).map((row) => cells(row)[1])).toEqual(['0', '0', '0'])
  })

  it('reads the rows the remote holds', async () => {
    const remote = createFakeRemote({
      user: me,
      admins: [me.email],
      rows: { p1: { version: 1, name: 'Bela Sen', email: 'bela@example.com', summary: PLAYERS[0].summary } },
    })
    renderAdmin(remote)
    expect(names(await playersTable())).toContain('Bela Sen')
  })
})

describe('page wrapping', () => {
  // App's route already wraps the lazy page in Page, which also covers the look's Shell.
  it('does not wrap itself in a second <Page>', async () => {
    const source = (await import('./Admin.jsx?raw')).default
    expect(source).not.toMatch(/<Page>|from '\.\/Page\.jsx'/)
  })
})

describe('charts', () => {
  it('shows 30 days of activity ending today, with 0 for days without rows', async () => {
    const remote = fake({ activity: [{ day: '2026-12-22', players: 4 }, { day: '2026-12-01', players: 2 }] })
    renderAdmin(remote)
    const rows = bodyRows(await screen.findByRole('table', { name: 'Players active each day, last 30 days' })).map(cells)
    // From the admin's own day 29 days ago, not the database's.
    expect(remote.adminActivity).toHaveBeenCalledWith('2026-11-23')
    expect(rows).toHaveLength(30)
    expect(rows[0]).toEqual(['2026-11-23', '0'])
    expect(rows[8]).toEqual(['2026-12-01', '2'])
    expect(rows[29]).toEqual(['2026-12-22', '4'])
    expect(rows.filter(([, n]) => n === '0')).toHaveLength(28)
    expect(screen.getByRole('img', { name: 'Players active each day, last 30 days' }).querySelectorAll('.recharts-bar-rectangle path')).toHaveLength(2)
  })

  it('counts, for each level in order, the players who passed it', async () => {
    renderAdmin(fake())
    const table = await screen.findByRole('table', { name: 'Where people stop: players who passed each level' })
    expect(bodyRows(table).map(cells)).toEqual([
      [L1.title, '2'],
      [L2.title, '1'],
      [L3.title, '0'],
    ])
  })
})

describe('narrow screens', () => {
  // A table ignores sr-only's 1px width, so the hiding goes on a box around it.
  it('hides the chart tables with a wrapper, so they cannot widen the page', async () => {
    renderAdmin(fake())
    for (const name of ['Players active each day, last 30 days', 'Where people stop: players who passed each level']) {
      const table = await screen.findByRole('table', { name })
      expect(table).not.toHaveClass('sr-only')
      expect(table.parentElement).toHaveClass('sr-only')
    }
  })
})

describe('when loading fails', () => {
  it('says so and loads again on Try again', async () => {
    const remote = fake()
    remote.adminPlayers.mockRejectedValueOnce(Object.assign(new Error('Offline'), { offline: true }))
    renderAdmin(remote)
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load players. Check your connection and try again.")
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(names(await playersTable())).toHaveLength(3)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
