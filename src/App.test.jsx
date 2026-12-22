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
  it('starts the browser bar in the notebook colour', () => {
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html')
    expect(doc.querySelector('meta[name="theme-color"]').getAttribute('content')).toBe('#ffffff')
  })

  it('has a description and Open Graph tags for link previews', () => {
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html')
    const content = (sel) => doc.querySelector(sel)?.getAttribute('content')
    expect(content('meta[name="description"]')).toMatch(/\w+/)
    expect(content('meta[property="og:title"]')).toBe('AlphaLearn')
    expect(content('meta[property="og:description"]')).toMatch(/\w+/)
    expect(content('meta[property="og:type"]')).toBe('website')
  })

  it('boot script applies a saved AlphaLearn look and ignores anything else', () => {
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html')
    const boot = [...doc.querySelectorAll('script:not([src])')].map((s) => s.textContent).join('\n')
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)
    const lookAfter = (saved) => {
      delete document.documentElement.dataset.look
      localStorage.setItem('alphaLearn.v1', saved)
      new Function(boot)()
      return document.documentElement.dataset.look
    }
    try {
      expect(lookAfter(JSON.stringify({ version: 1, theme: 'market' }))).toBe('market')
      expect(meta.getAttribute('content')).toBe('#fde8da')
      expect(lookAfter(JSON.stringify({ version: 2, theme: 'scope' }))).toBeUndefined()
      expect(lookAfter(JSON.stringify({ version: 1, theme: 'disco' }))).toBeUndefined()
      expect(lookAfter('not json')).toBeUndefined()
    } finally {
      localStorage.clear()
      meta.remove()
      delete document.documentElement.dataset.look
    }
  })
})

describe('App', () => {
  it('opens home in the notebook look when nothing is saved', async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App storage={memoryStorage()} />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'AlphaLearn' })).toBeInTheDocument()
    expect(document.documentElement.dataset.look).toBe('notebook')
  })
})
