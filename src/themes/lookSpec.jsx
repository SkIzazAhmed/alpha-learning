import { Suspense } from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { StoreProvider } from '@/progress/StoreProvider.jsx'
import { worldById } from '@/content/worlds/index.js'
import { expectScopedCss } from './testUtils.js'

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

const wrap = (ui) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider storage={memoryStorage()}>{ui}</StoreProvider>
    </MemoryRouter>,
  )

// What every look must provide: its exports, a Shell that follows the contract, a
// picker tile, fonts on demand, and CSS scoped to the look.
export function describeLook(name, id, { look, Shell, tokensCss }) {
  describe(name, () => {
    it('exports Home, WorldView, Shell, PickerTile and loadFonts', async () => {
      expect(Object.keys(look).sort()).toEqual(['Home', 'PickerTile', 'Shell', 'WorldView', 'loadFonts'])
      expect(typeof look.loadFonts).toBe('function')
      const { unmount } = wrap(
        <Suspense fallback={null}>
          <look.Shell title="Loaded shell"><p>x</p></look.Shell>
        </Suspense>,
      )
      expect(await screen.findByRole('heading', { level: 1, name: 'Loaded shell' })).toBeInTheDocument()
      unmount()
    })

    it('Home and WorldView load the shared basic screens', async () => {
      const { unmount } = wrap(<Suspense fallback={null}><look.Home /></Suspense>)
      expect(await screen.findByRole('list', { name: 'Worlds' })).toBeInTheDocument()
      unmount()
      wrap(<Suspense fallback={null}><look.WorldView world={worldById(2)} /></Suspense>)
      expect(await screen.findByText('Coming soon')).toBeInTheDocument()
    })

    it('Shell with a title gives one main landmark, the back link, the fund and the heading', () => {
      wrap(
        <Shell title="Shop" back={{ to: '/world/1', label: 'World 1' }}>
          <p>page body</p>
        </Shell>,
      )
      expect(screen.getAllByRole('main')).toHaveLength(1)
      expect(screen.getByRole('link', { name: 'World 1' })).toHaveAttribute('href', '/world/1')
      expect(screen.getByRole('link', { name: /Fund \$10,000/ })).toHaveAttribute('href', '/shop')
      expect(screen.getByRole('heading', { level: 1, name: 'Shop' })).toBeInTheDocument()
      expect(screen.getByText('page body')).toBeInTheDocument()
    })

    it('Shell with a title and no back link leaves the link out', () => {
      wrap(<Shell title="AlphaLearn"><p>x</p></Shell>)
      expect(screen.getAllByRole('link')).toHaveLength(1) // the fund only
    })

    it('Shell without a title is only the main landmark, for a player page', () => {
      wrap(<Shell><p>player</p></Shell>)
      expect(screen.getByRole('main')).toHaveTextContent(/^player$/)
      expect(screen.queryByRole('link')).toBeNull()
      expect(screen.queryByRole('heading')).toBeNull()
    })

    it('PickerTile renders', () => {
      const { container } = render(<look.PickerTile selected />)
      expect(container.querySelector('svg')).not.toBeNull()
    })

    it('every selector in tokens.css is scoped to the look', () => {
      expectScopedCss(tokensCss, id)
    })
  })
}
