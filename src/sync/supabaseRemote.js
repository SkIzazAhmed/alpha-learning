// The remote over a Supabase client: Google sign-in, one progress row per account, and the
// admin functions of the database.

// The last signed-in player, so the game still opens offline after the access token has run out.
const USER_KEY = 'alphaLearn.account'
const NETWORK = /failed to fetch|fetch failed|networkerror|load failed|network request failed/i

const isOffline = (error, status) =>
  status === 0 || error?.name === 'AuthRetryableFetchError' || NETWORK.test(error?.message ?? '')

function toError(error, status) {
  const out = new Error(error?.message ?? 'Request failed', { cause: error })
  if (isOffline(error, status)) out.offline = true
  return out
}

// supabase-js mostly returns errors and sometimes throws them; either way, reject with one shape.
async function request(run) {
  let result
  try {
    result = await run()
  } catch (error) {
    throw toError(error)
  }
  if (result.error) throw toError(result.error, result.status)
  return result.data
}

const toUser = ({ id, email, user_metadata: meta }) => ({ id, name: meta?.full_name || meta?.name || email, email })

export function createSupabaseRemote(client, { storage = window.localStorage } = {}) {
  // Best effort: a storage error never turns a live session into "signed out".
  const remember = (authUser) => {
    const user = authUser ? toUser(authUser) : null
    try {
      if (user) storage.setItem(USER_KEY, JSON.stringify(user))
      else storage.removeItem(USER_KEY)
    } catch {
      // only the offline fallback is lost
    }
    return user
  }

  const session = async () => (await request(() => client.auth.getSession())).session

  // Fails rather than letting a request go out without the account's token.
  const userId = async () => {
    const current = await session()
    if (!current) throw new Error('Not signed in')
    return current.user.id
  }

  // A step named for one account never runs under another's session (a switch mid-push).
  const mine = async (expected) => {
    const id = await userId()
    if (expected !== undefined && expected !== id) throw new Error('Signed in to another account')
    return id
  }

  const rpc = (...args) => request(() => client.rpc(...args))

  return {
    async getUser() {
      try {
        return remember((await session())?.user)
      } catch (error) {
        if (!error.offline) return remember(null)
        const known = JSON.parse(storage.getItem(USER_KEY) ?? 'null')
        if (known) return known
        throw error
      }
    },

    onUserChange(fn) {
      let lastId
      const { data } = client.auth.onAuthStateChange((event, current) => {
        // The first state comes from getUser, which can also answer offline.
        if (event === 'INITIAL_SESSION') return
        const user = remember(current?.user)
        const id = user?.id ?? null
        if (id === lastId) return
        lastId = id
        fn(user)
      })
      return () => data.subscription.unsubscribe()
    },

    async signIn() {
      await request(() =>
        client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } }),
      )
    },

    async signOut() {
      try {
        // `local` drops this device's session before calling the server, so it works offline.
        await request(() => client.auth.signOut({ scope: 'local' }))
      } catch (error) {
        if (!error.offline) throw error
      }
      remember(null)
    },

    async pull({ userId: expected } = {}) {
      const id = await mine(expected)
      return request(() => client.from('progress').select('state, version').eq('user_id', id).maybeSingle())
    },

    async push({ state, summary, expected, userId: owner }) {
      await mine(owner)
      const version = await rpc('push_progress', { p_state: state, p_summary: summary, p_expected: expected })
      return version === null ? { ok: false, conflict: true } : { ok: true, version }
    },

    async logDays({ days, userId: owner }) {
      if (days.length === 0) return
      const id = await mine(owner)
      const rows = days.map((day) => ({ user_id: id, day }))
      await request(() =>
        client.from('activity').upsert(rows, { onConflict: 'user_id,day', ignoreDuplicates: true }),
      )
    },

    async touch({ userId: owner } = {}) {
      const id = await mine(owner)
      await request(() =>
        client.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('user_id', id),
      )
    },

    async isAdmin() {
      return (await rpc('is_admin')) === true
    },

    async adminPlayers() {
      return (await rpc('admin_players')) ?? []
    },

    // from: the admin's own first day of the window, 'YYYY-MM-DD'.
    async adminActivity(from) {
      return (await rpc('admin_activity', { p_from: from })) ?? []
    },
  }
}
