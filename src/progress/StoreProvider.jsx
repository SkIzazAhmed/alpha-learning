import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import { createStore } from './store.js'

const StoreContext = createContext(null)

// Holds one progress store; settles running costs on mount and whenever the page is shown again.
export function StoreProvider({ storage, now, children }) {
  const store = useMemo(() => createStore(storage, { now }), [storage, now])
  const state = useSyncExternalStore(store.subscribe, store.get)

  useEffect(() => {
    store.settle()
    const onVisible = () => {
      if (document.visibilityState === 'visible') store.settle()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [store])

  const value = useMemo(() => ({ state, store }), [state, store])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

// { state, store }: state is the current saved state; store holds the actions (store.buy, ...).
export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
