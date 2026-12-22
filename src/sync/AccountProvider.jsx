import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Loading from '@/components/Loading.jsx'
import { Button } from '@/components/ui/button'
import { StoreProvider, useStore } from '@/progress/StoreProvider.jsx'
import { STORAGE_KEY } from '@/progress/store.js'
import { ThemeProvider } from '@/themes/ThemeProvider.jsx'
import SignIn from '@/routes/SignIn.jsx'
import { loadRemote, syncConfig } from './config.js'
import { createSync } from './engine.js'
import GuestChoice from './GuestChoice.jsx'

// With no backend configured, accounts are off and the app is R1.
const OFF = {
  mode: 'off',
  user: null,
  loading: false,
  status: 'saved',
  isAdmin: false,
  adminCheck: 'done',
  recheckAdmin: () => {},
  remote: null,
  signIn: async () => {},
  signOut: async () => 'done',
}

const AccountContext = createContext(OFF)

// { mode: 'off' | 'on', user, loading, signIn, signOut(force?) -> 'done' | 'unsaved', status, isAdmin,
//   adminCheck: 'pending' | 'offline' | 'done', recheckAdmin, remote }
export const useAccount = () => useContext(AccountContext)

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

// The store and the sync engine must share one storage, so it is chosen here.
function browserStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  } catch {
    // access itself can throw (Safari private mode, blocked cookies)
  }
  return memoryStorage()
}

// The last account signed in on this browser, so its progress can still be cleared if its
// session is found gone when the app next opens.
const LAST_ACCOUNT = 'alphaLearn.lastAccount'

const forget = (storage, key) => {
  try {
    storage.removeItem(key)
  } catch {
    // nothing to clean up
  }
}

const readKey = (storage, key) => {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

// Removes an account's progress from this browser.
function wipe(storage, id) {
  forget(storage, `${STORAGE_KEY}:${id}`)
  forget(storage, `alphaLearn.sync:${id}`)
  if (readKey(storage, LAST_ACCOUNT) === id) forget(storage, LAST_ACCOUNT)
}

// Wraps the app: R1's store when accounts are off; otherwise the sign-in screen until a player
// signs in, then their own store, kept in step with their account.
export function AccountProvider({ remote, config, storage, now, children }) {
  // Whether accounts are on is known at once from the build's settings; only the remote loads.
  const [off] = useState(() => remote === null || (remote === undefined && (config ?? syncConfig()).mode === 'off'))
  if (off) {
    return (
      <StoreProvider storage={storage} now={now}>
        {children}
      </StoreProvider>
    )
  }
  return (
    <Accounts given={remote} config={config} storage={storage} now={now}>
      {children}
    </Accounts>
  )
}

function Accounts({ given, config, storage: givenStorage, now, children }) {
  const [storage] = useState(() => givenStorage ?? browserStorage())
  const [remote, setRemote] = useState(given ?? null)
  const [user, setUser] = useState(undefined) // undefined until the session is known
  // The admin answer belongs to the account it was asked for, so it never carries over a switch.
  const [admin, setAdmin] = useState({ id: null, yes: false, offline: false })
  const [adminAttempt, setAdminAttempt] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0) // loads tried again after a failure

  useEffect(() => {
    if (given) return undefined
    let live = true
    loadRemote(config ?? syncConfig()).then(
      (loaded) => {
        if (!live) return
        if (loaded) setRemote(loaded)
        else setLoadFailed(true)
      },
      () => live && setLoadFailed(true),
    )
    return () => {
      live = false
    }
  }, [given, config, attempt])

  useEffect(() => {
    if (!remote) return undefined
    let live = true
    let changed = false
    // Any definite "signed out", from the session read or a session event, in either order,
    // clears the last account's progress: its session died, possibly while the app was closed.
    // A failed read (offline) is not definite and clears nothing.
    const signedOut = () => {
      const last = readKey(storage, LAST_ACCOUNT)
      if (last) wipe(storage, last)
    }
    const off = remote.onUserChange((next) => {
      changed = true
      if (!next) signedOut()
      if (live) setUser(next ?? null)
    })
    remote.getUser().then(
      (found) => {
        if (!found) signedOut()
        if (live && !changed) setUser(found ?? null)
      },
      () => live && !changed && setUser(null),
    )
    return () => {
      live = false
      off()
    }
  }, [remote, storage])

  const userId = user?.id ?? null
  const isAdmin = !!userId && admin.id === userId && admin.yes
  const adminCheck = admin.id !== userId ? 'pending' : admin.offline ? 'offline' : 'done'

  // However the session ended or changed (another tab, an expired refresh, a different player),
  // the previous account's progress leaves this browser. This runs after the old account's
  // store and engine have unmounted, so nothing writes the keys back.
  const previous = useRef(null)
  useEffect(() => {
    const before = previous.current
    previous.current = userId
    if (before && before !== userId) wipe(storage, before)
    if (userId) {
      try {
        storage.setItem(LAST_ACCOUNT, userId)
      } catch {
        // only a later clean-up is lost
      }
    }
  }, [userId, storage])

  useEffect(() => {
    if (!remote || !userId) return undefined
    let live = true
    remote.isAdmin().then(
      (yes) => live && setAdmin({ id: userId, yes: yes === true, offline: false }),
      (error) => live && setAdmin({ id: userId, yes: false, offline: !!error?.offline }),
    )
    return () => {
      live = false
    }
  }, [remote, userId, adminAttempt])

  const recheckAdmin = useCallback(() => {
    setAdmin({ id: null, yes: false, offline: false })
    setAdminAttempt((n) => n + 1)
  }, [])

  const signIn = useCallback(() => remote.signIn(), [remote])
  const signedOut = useCallback(() => setUser(null), [])

  if (loadFailed && !remote) {
    return (
      <AccountContext.Provider value={{ ...OFF, mode: 'on' }}>
        <LoadFailed
          retried={attempt > 0}
          onRetry={() => {
            setLoadFailed(false)
            setAttempt((n) => n + 1)
          }}
        />
      </AccountContext.Provider>
    )
  }

  if (!remote || user === undefined) {
    return (
      <AccountContext.Provider value={{ ...OFF, mode: 'on', loading: true }}>
        <Loading />
      </AccountContext.Provider>
    )
  }

  if (!user) {
    // The sign-in screen wears this device's saved look, read but never settled or saved.
    return (
      <AccountContext.Provider value={{ ...OFF, mode: 'on', signIn }}>
        <StoreProvider storage={storage} now={now} settleOnMount={false}>
          <ThemeProvider>
            <SignIn />
          </ThemeProvider>
        </StoreProvider>
      </AccountContext.Provider>
    )
  }

  return (
    <StoreProvider key={user.id} storage={storage} now={now} storageKey={`${STORAGE_KEY}:${user.id}`} settleOnMount={false}>
      <SignedIn remote={remote} user={user} storage={storage} isAdmin={isAdmin} adminCheck={adminCheck} recheckAdmin={recheckAdmin} signIn={signIn} onSignedOut={signedOut}>
        {children}
      </SignedIn>
    </StoreProvider>
  )
}

// After a retry has failed too, a reload: some browsers cache a failed dynamic import.
function LoadFailed({ retried, onRetry }) {
  return (
    <main className="flex flex-col items-start gap-3 p-6">
      <p role="alert" className="text-base">
        Couldn't start AlphaLearn. Check your connection and try again.
      </p>
      {retried ? (
        <Button className="min-h-11" onClick={() => window.location.reload()}>
          Reload
        </Button>
      ) : (
        <Button className="min-h-11" onClick={onRetry}>
          Try again
        </Button>
      )}
    </main>
  )
}

function SignedIn({ remote, user, storage, isAdmin, adminCheck, recheckAdmin, signIn, onSignedOut, children }) {
  const { store } = useStore()
  const syncRef = useRef(null)
  const [status, setStatus] = useState('saved')
  const [choice, setChoice] = useState(null)
  const userRef = useRef(user)
  userRef.current = user

  // A fresh engine per effect run: a stopped engine stays stopped, so StrictMode's second run
  // gets its own.
  useEffect(() => {
    const sync = createSync({ store, remote, storage, user: userRef.current })
    syncRef.current = sync
    sync.onStatus(setStatus)
    sync.onGuestChoice(setChoice)
    setStatus(sync.status())
    setChoice(sync.guestChoice())
    sync.start().catch(() => {})
    return () => {
      sync.stop()
      if (syncRef.current === sync) syncRef.current = null
      setChoice(null)
    }
  }, [store, remote, storage])

  const signOut = useCallback(
    async (force = false) => {
      const sync = syncRef.current
      if (sync && !force) {
        const saved = await sync.flush()
        if (!saved && sync.status() !== 'saved') return 'unsaved'
      }
      sync?.stop()
      try {
        await remote.signOut()
      } catch {
        // signed out on this device regardless; the account keeps what it last saved
      }
      forget(storage, store.key)
      wipe(storage, user.id)
      onSignedOut()
      return 'done'
    },
    [remote, storage, store, user.id, onSignedOut],
  )

  const value = useMemo(
    () => ({ mode: 'on', user, loading: false, signIn, signOut, status, isAdmin, adminCheck, recheckAdmin, remote }),
    [user, signIn, signOut, status, isAdmin, adminCheck, recheckAdmin, remote],
  )

  return (
    <AccountContext.Provider value={value}>
      {children}
      <GuestChoice
        choice={choice}
        onAnswer={(which) => {
          choice?.resolve(which)
          setChoice(null)
        }}
      />
    </AccountContext.Provider>
  )
}
