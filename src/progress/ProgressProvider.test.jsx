import { describe, it, expect } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { ProgressProvider, useProgress } from './ProgressProvider.jsx'
import { xpOf } from './progress.js'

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
  api = useProgress()
  return <p data-testid="xp">{xpOf(api.state)}</p>
}

describe('ProgressProvider', () => {
  it('re-renders consumers after award', () => {
    render(<ProgressProvider storage={memoryStorage()}><Probe /></ProgressProvider>)
    expect(screen.getByTestId('xp').textContent).toBe('0')
    act(() => api.award('start', 20))
    expect(screen.getByTestId('xp').textContent).toBe('20')
  })
})
