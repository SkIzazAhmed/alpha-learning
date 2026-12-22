import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeRemote } from './fakeRemote.js'

const user = { id: 'u1', name: 'Asha', email: 'asha@example.com' }
const save = (remote, expected, state = { n: expected }) => remote.push({ state, summary: { fund: 1 }, expected })

beforeEach(() => localStorage.clear())

describe('session', () => {
  it('starts signed in as the given user, else signed out', async () => {
    expect(await createFakeRemote({ user }).getUser()).toEqual(user)
    expect(await createFakeRemote().getUser()).toBeNull()
  })

  it('signs a demo player in and out, telling subscribers until they leave', async () => {
    const remote = createFakeRemote()
    const seen = vi.fn()
    const off = remote.onUserChange(seen)
    await remote.signIn()
    const demo = { id: 'demo-user', name: 'Demo Player', email: 'demo@example.com' }
    expect(seen).toHaveBeenLastCalledWith(demo)
    expect(await remote.getUser()).toEqual(demo)
    await remote.signOut()
    expect(seen).toHaveBeenLastCalledWith(null)
    off()
    await remote.signIn()
    expect(seen).toHaveBeenCalledTimes(2)
  })
})

describe('pull and push', () => {
  it('has no row at first and creates version 1 from expected 0', async () => {
    const remote = createFakeRemote({ user })
    expect(await remote.pull()).toBeNull()
    expect(await save(remote, 0)).toEqual({ ok: true, version: 1 })
    expect(await remote.pull()).toEqual({ state: { n: 0 }, version: 1 })
    expect(remote._rows.u1.summary).toEqual({ fund: 1 })
  })

  it('bumps a matching version and reports a stale or unknown one as a conflict', async () => {
    const remote = createFakeRemote({ user })
    expect(await save(remote, 3)).toEqual({ ok: false, conflict: true })
    await save(remote, 0)
    expect(await save(remote, 1)).toEqual({ ok: true, version: 2 })
    expect(await save(remote, 1)).toEqual({ ok: false, conflict: true })
    expect(await save(remote, 0)).toEqual({ ok: false, conflict: true })
    expect((await remote.pull()).state).toEqual({ n: 1 })
  })

  it('keeps its own copy of what it is given and what it returns', async () => {
    const remote = createFakeRemote({ user })
    const state = { list: [1] }
    await save(remote, 0, state)
    state.list.push(2)
    const pulled = await remote.pull()
    pulled.state.list.push(3)
    expect((await remote.pull()).state).toEqual({ list: [1] })
  })

  it('can act as another device writing', async () => {
    const remote = createFakeRemote({ user, rows: { u1: { state: { n: 1 }, version: 4 } } })
    remote._writeBehind({ n: 2 })
    expect(await remote.pull()).toEqual({ state: { n: 2 }, version: 5 })
    expect(await save(remote, 4)).toEqual({ ok: false, conflict: true })
  })

  it('refuses to read or write when signed out', async () => {
    await expect(createFakeRemote().pull()).rejects.toThrow('Not signed in')
    await expect(save(createFakeRemote(), 0)).rejects.toThrow('Not signed in')
  })
})

it('rejects every call as offline until back online', async () => {
  const remote = createFakeRemote({ user, admins: [user.email] })
  remote._setOffline(true)
  const calls = [
    () => remote.getUser(), () => remote.signIn(), () => remote.signOut(), () => remote.pull(),
    () => save(remote, 0), () => remote.logDays({ days: ['2026-12-01'], userId: 'u1' }), () => remote.touch({ userId: 'u1' }),
    () => remote.isAdmin(), () => remote.adminPlayers(), () => remote.adminActivity('2026-11-23'),
  ]
  for (const call of calls) await expect(call()).rejects.toMatchObject({ offline: true })
  remote._setOffline(false)
  expect(await remote.getUser()).toEqual(user)
})

it('stores each logged day once', async () => {
  const remote = createFakeRemote({ user })
  await remote.logDays({ days: ['2026-12-01', '2026-12-02'], userId: 'u1' })
  await remote.logDays({ days: ['2026-12-02', '2026-12-02'], userId: 'u1' })
  expect(remote._activity).toEqual([
    { user_id: 'u1', day: '2026-12-01' },
    { user_id: 'u1', day: '2026-12-02' },
  ])
})

it('refuses to log days or mark seen for another account than the session\'s', async () => {
  const remote = createFakeRemote({ user })
  await expect(remote.logDays({ days: ['2026-12-01'], userId: 'u2' })).rejects.toThrow(/another account/)
  await expect(remote.touch({ userId: 'u2' })).rejects.toThrow(/another account/)
  expect(remote._activity).toEqual([])
})

describe('admin', () => {
  it('rejects a player who is not an admin', async () => {
    const remote = createFakeRemote({ user, admins: ['boss@example.com'] })
    expect(await remote.isAdmin()).toBe(false)
    await expect(remote.adminPlayers()).rejects.toThrow('not an admin')
    await expect(remote.adminActivity('2026-11-23')).rejects.toThrow('not an admin')
  })

  it('lists every player, with when they were last seen', async () => {
    const rows = { u2: { name: 'Ben', email: 'ben@example.com', state: {}, summary: { fund: 5 }, version: 1 } }
    const remote = createFakeRemote({ user, admins: ['ASHA@example.com'], rows })
    await remote.touch({ userId: 'u1' })
    expect(await remote.isAdmin()).toBe(true)
    expect(await remote.adminPlayers()).toEqual([
      { user_id: 'u2', name: 'Ben', email: 'ben@example.com', last_seen_at: null, summary: { fund: 5 } },
      { user_id: 'u1', name: 'Asha', email: 'asha@example.com', last_seen_at: expect.any(String), summary: null },
    ])
  })

  it('counts players per day from the day asked for', async () => {
    const remote = createFakeRemote({ user, admins: [user.email] })
    remote._activity.push({ user_id: 'u2', day: '2026-12-22' }, { user_id: 'u2', day: '2026-12-20' })
    await remote.logDays({ days: ['2026-12-22', '2026-12-19'], userId: 'u1' })
    expect(await remote.adminActivity('2026-12-20')).toEqual([
      { day: '2026-12-20', players: 1 },
      { day: '2026-12-22', players: 2 },
    ])
  })

  it('rejects a start day that is not a date', async () => {
    const remote = createFakeRemote({ user, admins: [user.email] })
    for (const bad of [30, '2026-12', '2026-13-01', '2026-02-30', 'x']) {
      await expect(remote.adminActivity(bad)).rejects.toThrow(/start day/)
    }
  })
})

it('keeps rows and the session in storage when given one', async () => {
  const first = createFakeRemote({ storage: localStorage })
  await first.signIn()
  await save(first, 0)
  await first.signOut()
  const second = createFakeRemote({ storage: localStorage })
  expect(await second.getUser()).toBeNull()
  await second.signIn()
  expect(await second.pull()).toEqual({ state: { n: 0 }, version: 1 })
  expect((await createFakeRemote({ storage: localStorage }).getUser()).id).toBe('demo-user')
  expect(localStorage.getItem('alphaLearn.fakeRemote')).not.toBeNull()
})

describe('account guard', () => {
  it("refuses a pull or push named for another account than the session's", async () => {
    const remote = createFakeRemote({ user })
    await expect(remote.pull({ userId: 'u2' })).rejects.toThrow(/another account/)
    await expect(remote.push({ state: {}, summary: {}, expected: 0, userId: 'u2' })).rejects.toThrow(/another account/)
    expect(remote._rows.u1).toBeUndefined()
    expect(await remote.pull({ userId: 'u1' })).toBeNull()
    expect(await remote.push({ state: {}, summary: {}, expected: 0, userId: 'u1' })).toEqual({ ok: true, version: 1 })
  })
})
