import '@testing-library/jest-dom/vitest'

// jsdom lacks ResizeObserver, which Radix Slider needs.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Vitest globals are off, so RTL's automatic cleanup never registers.
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
afterEach(cleanup)

// jsdom has no scrolling.
window.scrollTo = () => {}
