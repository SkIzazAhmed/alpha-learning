import { createContext, useContext, useMemo, useSyncExternalStore } from 'react'
import { createProgress } from './progress.js'

const ProgressContext = createContext(null)

export function ProgressProvider({ storage, children }) {
  const store = useMemo(() => createProgress(storage), [storage])
  const state = useSyncExternalStore(store.subscribe, store.get)
  const value = useMemo(
    () => ({
      state,
      award: store.award,
      answer: store.answer,
      setTheme: store.setTheme,
      reset: store.reset,
    }),
    [state, store],
  )
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

export function useProgress() {
  const ctx = useContext(ProgressContext)
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider')
  return ctx
}
