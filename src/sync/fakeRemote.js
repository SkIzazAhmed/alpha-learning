// An in-memory stand-in for the Supabase remote, for tests and the end-to-end build. It follows
// the database's rules: versioned pushes, one activity row per player and day, admins by email.
const KEY = 'alphaLearn.fakeRemote'
const DEMO_USER = { id: 'demo-user', name: 'Demo Player', email: 'demo@example.com' }
// A real calendar day 'YYYY-MM-DD', as the database's own check reads it.
function isDay(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

const copy = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)))

// With `storage`, rows and the session outlast a reload.
export function createFakeRemote({ user = null, admins = [], rows = {}, storage } = {}) {
  const saved = JSON.parse(storage?.getItem(KEY) ?? 'null')
  const db = saved ?? { user: copy(user), rows: copy(rows), activity: [], profiles: {} }
  const listeners = new Set()
  let offline = false

  const persist = () => storage?.setItem(KEY, JSON.stringify(db))

  // What the database does when an account is first created.
  const addProfile = ({ id, name, email }) => {
    db.profiles[id] ??= { name, email, last_seen_at: null }
  }
  if (db.user) addProfile(db.user)

  const call = async (fn) => {
    if (offline) throw Object.assign(new Error('Offline'), { offline: true })
    const result = fn()
    persist()
    return copy(result)
  }
  const me = () => {
    if (!db.user) throw new Error('Not signed in')
    return db.user.id
  }
  const mine = (expected) => {
    const id = me()
    if (expected !== undefined && expected !== id) throw new Error('Signed in to another account')
    return id
  }
  const isAdmin = () => admins.some((email) => email.toLowerCase() === db.user?.email.toLowerCase())
  const asAdmin = (fn) =>
    call(() => {
      if (!isAdmin()) throw new Error('not an admin')
      return fn()
    })

  const setUser = (next) => {
    db.user = next
    persist()
    for (const fn of listeners) fn(copy(next))
  }

  const write = (id, fields) => {
    const version = (db.rows[id]?.version ?? 0) + 1
    db.rows[id] = { ...db.rows[id], ...copy(fields), version, updated_at: new Date().toISOString() }
    return version
  }

  return {
    getUser: () => call(() => db.user),
    onUserChange(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    signIn: () =>
      call(() => {
        const next = copy(user ?? DEMO_USER)
        addProfile(next)
        setUser(next)
      }),
    signOut: () => call(() => setUser(null)),
    pull: ({ userId } = {}) =>
      call(() => {
        const row = db.rows[mine(userId)]
        return row ? { state: row.state, version: row.version } : null
      }),
    push: ({ state, summary, expected, userId }) =>
      call(() => {
        const id = mine(userId)
        if ((db.rows[id]?.version ?? 0) !== expected) return { ok: false, conflict: true }
        return { ok: true, version: write(id, { state, summary }) }
      }),
    logDays: ({ days, userId }) =>
      call(() => {
        const id = mine(userId)
        for (const day of days) {
          if (!db.activity.some((a) => a.user_id === id && a.day === day)) db.activity.push({ user_id: id, day })
        }
      }),
    touch: ({ userId } = {}) =>
      call(() => {
        db.profiles[mine(userId)].last_seen_at = new Date().toISOString()
      }),
    isAdmin: () => call(isAdmin),
    adminPlayers: () =>
      asAdmin(() => {
        const ids = new Set([...Object.keys(db.rows), ...Object.keys(db.profiles)])
        return [...ids].map((id) => {
          const who = { ...db.rows[id], ...db.profiles[id] }
          return {
            user_id: id,
            name: who.name ?? null,
            email: who.email ?? null,
            last_seen_at: who.last_seen_at ?? null,
            summary: who.summary ?? null,
          }
        })
      }),
    // Days from `from` ('YYYY-MM-DD', the admin's own first day of the window) on.
    adminActivity: (from) =>
      asAdmin(() => {
        if (!isDay(from)) throw new Error('invalid start day')
        const counts = {}
        for (const { day } of db.activity) if (day >= from) counts[day] = (counts[day] ?? 0) + 1
        return Object.keys(counts)
          .sort()
          .map((day) => ({ day, players: counts[day] }))
      }),

    _rows: db.rows,
    _activity: db.activity,
    _setOffline(value) {
      offline = value
    },
    // Another device writes: the stored version moves on under this one.
    _writeBehind(state) {
      write(db.user?.id ?? Object.keys(db.rows)[0], { state })
      persist()
    },
  }
}
