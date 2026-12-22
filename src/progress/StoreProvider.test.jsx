import { describe, it, expect } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { StoreProvider, useStore } from './StoreProvider.jsx'
import { STORAGE_KEY, createStore, fund } from './store.js'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

let api
function Probe() {
  api = useStore()
  return <p data-testid="fund">{fund(api.state)}</p>
}

describe('StoreProvider', () => {
  it('re-renders consumers after an action', () => {
    render(<StoreProvider storage={memoryStorage()}><Probe /></StoreProvider>)
    expect(screen.getByTestId('fund').textContent).toBe('10000')
    act(() => api.store.completeLesson('w1-ch1-l2'))
    expect(screen.getByTestId('fund').textContent).toBe('11000')
  })

  it('settles on mount and when the page becomes visible again', () => {
    let t = new Date(2026, 11, 1, 10).getTime()
    const now = () => t
    const storage = memoryStorage()
    createStore(storage, { now }).completeLesson('w1-ch1-l2')
    t += 2 * 86400000
    render(<StoreProvider storage={storage} now={now}><Probe /></StoreProvider>)
    expect(api.state.ledger.map((e) => e.id)).toContain('run:2026-12-02')
    t += 86400000
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(api.state.ledger.map((e) => e.id)).toContain('run:2026-12-03')
    expect(JSON.parse(storage.getItem(STORAGE_KEY)).version).toBe(1)
  })

  it('useStore throws outside the provider', () => {
    const quiet = console.error
    console.error = () => {}
    try {
      expect(() => render(<Probe />)).toThrow(/StoreProvider/)
    } finally {
      console.error = quiet
    }
  })
})

describe('StoreProvider for an account', () => {
  it('saves under the given key and leaves settling to the sync engine', () => {
    let t = new Date(2026, 11, 1, 10).getTime()
    const now = () => t
    const storage = memoryStorage()
    const key = `${STORAGE_KEY}:u1`
    createStore(storage, { now, key }).completeLesson('w1-ch1-l2')
    t += 2 * 86400000
    render(<StoreProvider storage={storage} now={now} storageKey={key} settleOnMount={false}><Probe /></StoreProvider>)
    expect(api.store.key).toBe(key)
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(api.state.ledger.map((e) => e.id)).not.toContain('run:2026-12-02')
    expect(storage.getItem(STORAGE_KEY)).toBeNull()
  })
})
