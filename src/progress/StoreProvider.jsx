import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import { createStore } from './store.js'

const StoreContext = createContext(null)

// Holds one progress store, saved under storageKey (the R1 key by default). It settles running
// costs on mount and whenever the page is shown again, unless settleOnMount is false: signed in,
// the sync engine settles once it knows the account's played days.
export function StoreProvider({ storage, now, storageKey, settleOnMount = true, children }) {
  const store = useMemo(
    () => createStore(storage, storageKey ? { now, key: storageKey } : { now }),
    [storage, now, storageKey],
  )
  const state = useSyncExternalStore(store.subscribe, store.get)

  useEffect(() => {
    if (!settleOnMount) return undefined
    store.settle()
    const onVisible = () => {
      if (document.visibilityState === 'visible') store.settle()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [store, settleOnMount])

  const value = useMemo(() => ({ state, store }), [state, store])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

// { state, store }: state is the current saved state; store holds the actions (store.buy, ...).
export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
