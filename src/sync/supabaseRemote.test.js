import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseRemote } from './supabaseRemote.js'

const authUser = { id: 'u1', email: 'asha@example.com', user_metadata: { full_name: 'Asha Rao' } }
const mapped = { id: 'u1', name: 'Asha Rao', email: 'asha@example.com' }
const ok = (data) => ({ data, error: null })
const networkError = () => ({ data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 })
const retryable = () => Object.assign(new Error('Failed to fetch'), { name: 'AuthRetryableFetchError' })

// A hand-made stand-in for the parts of supabase-js the adapter uses.
function mockClient({ session = { user: authUser } } = {}) {
  const query = {
    select: vi.fn(() => query),
    update: vi.fn(() => query),
    eq: vi.fn(() => query),
    upsert: vi.fn(async () => ok(null)),
    maybeSingle: vi.fn(async () => ok(null)),
    then: (resolve, reject) => Promise.resolve(query.result).then(resolve, reject),
    result: ok(null),
  }
  const unsubscribe = vi.fn()
  const client = {
    query,
    unsubscribe,
    emit: null,
    from: vi.fn(() => query),
    rpc: vi.fn(async () => ok(null)),
    auth: {
      getSession: vi.fn(async () => ok({ session })),
      signInWithOAuth: vi.fn(async () => ok({})),
      signOut: vi.fn(async () => ({ error: null })),
      onAuthStateChange: vi.fn((fn) => {
        client.emit = fn
        return { data: { subscription: { unsubscribe } } }
      }),
    },
  }
  return client
}

beforeEach(() => localStorage.clear())

describe('session', () => {
  it('maps the signed-in user, falling back through the names', async () => {
    expect(await createSupabaseRemote(mockClient()).getUser()).toEqual(mapped)
    const named = mockClient({ session: { user: { ...authUser, user_metadata: { name: 'Asha' } } } })
    expect((await createSupabaseRemote(named).getUser()).name).toBe('Asha')
    const bare = mockClient({ session: { user: { id: 'u1', email: 'asha@example.com' } } })
    expect((await createSupabaseRemote(bare).getUser()).name).toBe('asha@example.com')
    expect(await createSupabaseRemote(mockClient({ session: null })).getUser()).toBeNull()
  })

  it('keeps the player signed in when the session cannot be refreshed offline', async () => {
    const client = mockClient()
    await createSupabaseRemote(client).getUser()
    client.auth.getSession.mockResolvedValue({ data: { session: null }, error: retryable() })
    const remote = createSupabaseRemote(client)
    expect(await remote.getUser()).toEqual(mapped)
    await expect(remote.pull()).rejects.toMatchObject({ offline: true })
  })

  it("still returns a live session's user when remembering it fails", async () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {
        throw new Error('SecurityError')
      },
    }
    const remote = createSupabaseRemote(mockClient(), { storage: broken })
    expect(await remote.getUser()).toEqual(mapped)
    expect(await createSupabaseRemote(mockClient({ session: null }), { storage: broken }).getUser()).toBeNull()
  })

  it('rejects as offline when nobody was known to be signed in', async () => {
    const client = mockClient()
    client.auth.getSession.mockResolvedValue({ data: { session: null }, error: retryable() })
    await expect(createSupabaseRemote(client).getUser()).rejects.toMatchObject({ offline: true })
  })

  it('signs in with Google and comes back to this site', async () => {
    const client = mockClient()
    await createSupabaseRemote(client).signIn()
    expect(client.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
  })

  it('signs this device out, even offline, and forgets the player', async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    await remote.getUser()
    client.auth.signOut.mockResolvedValue({ error: retryable() })
    await remote.signOut()
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(localStorage.length).toBe(0)
  })

  it('tells subscribers when the player changes, and only then', () => {
    const client = mockClient()
    const seen = vi.fn()
    const off = createSupabaseRemote(client).onUserChange(seen)
    client.emit('INITIAL_SESSION', null)
    expect(seen).not.toHaveBeenCalled()
    client.emit('SIGNED_IN', { user: authUser })
    client.emit('TOKEN_REFRESHED', { user: authUser })
    client.emit('SIGNED_OUT', null)
    expect(seen.mock.calls).toEqual([[mapped], [null]])
    expect(localStorage.length).toBe(0)
    off()
    expect(client.unsubscribe).toHaveBeenCalled()
  })
})

describe('data', () => {
  it('reads the progress row of this account only', async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    expect(await remote.pull()).toBeNull()
    client.query.maybeSingle.mockResolvedValue(ok({ state: { a: 1 }, version: 3 }))
    expect(await remote.pull()).toEqual({ state: { a: 1 }, version: 3 })
    expect(client.from).toHaveBeenCalledWith('progress')
    expect(client.query.select).toHaveBeenCalledWith('state, version')
    expect(client.query.eq).toHaveBeenCalledWith('user_id', 'u1')
  })

  it('pushes through push_progress and maps null to a conflict', async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    const args = { state: { a: 1 }, summary: { fund: 2 }, expected: 3 }
    client.rpc.mockResolvedValueOnce(ok(4))
    expect(await remote.push(args)).toEqual({ ok: true, version: 4 })
    expect(client.rpc).toHaveBeenCalledWith('push_progress', { p_state: { a: 1 }, p_summary: { fund: 2 }, p_expected: 3 })
    expect(await remote.push(args)).toEqual({ ok: false, conflict: true })
  })

  it("refuses a pull or push named for another account than the session's", async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    await expect(remote.pull({ userId: 'u2' })).rejects.toThrow(/another account/)
    await expect(remote.push({ state: {}, summary: {}, expected: 0, userId: 'u2' })).rejects.toThrow(/another account/)
    expect(client.from).not.toHaveBeenCalled()
    expect(client.rpc).not.toHaveBeenCalled()
    expect(await remote.pull({ userId: 'u1' })).toBeNull()
  })

  it('refuses to log days or mark seen for another account than the session\'s', async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    await expect(remote.logDays({ days: ['2026-12-01'], userId: 'u2' })).rejects.toThrow(/another account/)
    await expect(remote.touch({ userId: 'u2' })).rejects.toThrow(/another account/)
    expect(client.from).not.toHaveBeenCalled()
  })

  it('logs days once each, ignoring ones already there', async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    await remote.logDays({ days: [], userId: 'u1' })
    expect(client.from).not.toHaveBeenCalled()
    await remote.logDays({ days: ['2026-12-01'], userId: 'u1' })
    expect(client.from).toHaveBeenCalledWith('activity')
    expect(client.query.upsert).toHaveBeenCalledWith(
      [{ user_id: 'u1', day: '2026-12-01' }],
      { onConflict: 'user_id,day', ignoreDuplicates: true },
    )
  })

  it('marks the player as seen', async () => {
    const client = mockClient()
    await createSupabaseRemote(client).touch({ userId: 'u1' })
    expect(client.from).toHaveBeenCalledWith('profiles')
    expect(client.query.update).toHaveBeenCalledWith({ last_seen_at: expect.any(String) })
    expect(client.query.eq).toHaveBeenCalledWith('user_id', 'u1')
  })

  it('asks the database about admins', async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    client.rpc.mockResolvedValueOnce(ok(true))
    expect(await remote.isAdmin()).toBe(true)
    expect(client.rpc).toHaveBeenLastCalledWith('is_admin')
    client.rpc.mockResolvedValueOnce(ok([{ user_id: 'u1' }]))
    expect(await remote.adminPlayers()).toEqual([{ user_id: 'u1' }])
    expect(client.rpc).toHaveBeenLastCalledWith('admin_players')
    expect(await remote.adminActivity('2026-11-23')).toEqual([])
    expect(client.rpc).toHaveBeenLastCalledWith('admin_activity', { p_from: '2026-11-23' })
  })
})

describe('errors', () => {
  it('marks network failures as offline, returned or thrown', async () => {
    const client = mockClient()
    const remote = createSupabaseRemote(client)
    client.rpc.mockResolvedValueOnce(networkError())
    await expect(remote.adminPlayers()).rejects.toMatchObject({ offline: true })
    client.rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(remote.adminPlayers()).rejects.toMatchObject({ offline: true })
    client.query.maybeSingle.mockResolvedValueOnce(networkError())
    await expect(remote.pull()).rejects.toMatchObject({ offline: true })
  })

  it('passes other errors on as ordinary ones', async () => {
    const client = mockClient()
    client.rpc.mockResolvedValue({ data: null, error: { message: 'not an admin' }, status: 400 })
    const error = await createSupabaseRemote(client).adminPlayers().catch((e) => e)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('not an admin')
    expect(error.offline).toBeUndefined()
  })
})
