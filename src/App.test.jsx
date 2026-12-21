import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import App from './App'
import indexHtml from '../index.html?raw'

const memoryStorage = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

describe('index.html', () => {
  it('has a description and Open Graph tags for link previews', () => {
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html')
    const content = (sel) => doc.querySelector(sel)?.getAttribute('content')
    expect(content('meta[name="description"]')).toMatch(/\w+/)
    expect(content('meta[property="og:title"]')).toBe('AlphaLearn')
    expect(content('meta[property="og:description"]')).toMatch(/\w+/)
    expect(content('meta[property="og:type"]')).toBe('website')
  })
})

describe('App', () => {
  it('asks for a look when none is saved', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App storage={memoryStorage()} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Pick a look' })).toBeInTheDocument()
  })
})
