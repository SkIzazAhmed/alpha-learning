import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// A seventh station, as the README's "Add a station" steps would add it,
// with no sticker, channel colour or short label of its own.
vi.mock('@/content/stations.js', async (importOriginal) => {
  const real = await importOriginal()
  const extra = {
    id: 'extra',
    name: 'Extra station',
    book: { chapter: 99, page: 999 },
    idea: 'An extra idea.',
    challenge: { text: 'Do the extra thing.', xp: 20 },
    quiz: [0, 1, 2].map((i) => ({ q: `Question ${i}?`, options: ['Yes', 'No'], answer: 0, why: 'Because.' })),
  }
  const STATIONS = [...real.STATIONS, extra]
  return {
    ...real,
    STATIONS,
    TOTAL_XP: STATIONS.reduce((xp, s) => xp + s.challenge.xp + 10 * s.quiz.length, 0),
    stationById: (id) => STATIONS.find((s) => s.id === id),
  }
})

const { ProgressProvider } = await import('@/progress/ProgressProvider.jsx')
const { STATIONS, stationById } = await import('@/content/stations.js')
const { xpOf } = await import('@/progress/progress.js')
const looks = {
  scope: await import('./scope/Home.jsx'),
  notebook: await import('./notebook/Home.jsx'),
  market: await import('./market/Home.jsx'),
  stickers: await import('./stickers/Home.jsx'),
}
const shells = {
  scope: await import('./scope/StationShell.jsx'),
  notebook: await import('./notebook/StationShell.jsx'),
  market: await import('./market/StationShell.jsx'),
  stickers: await import('./stickers/StationShell.jsx'),
}

// Everything finished except the extra station, which is next.
function state(all = false) {
  const s = { version: 2, theme: 'scope', awards: {}, answers: {}, solved: {} }
  for (const st of all ? STATIONS : STATIONS.slice(0, -1)) {
    s.awards[st.id] = 20
    s.answers[st.id] = Object.fromEntries(st.quiz.map((q, i) => [i, q.answer]))
  }
  return s
}
function storage(all) {
  const m = new Map([['alphaLearn.v1', JSON.stringify(state(all))]])
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}
function wrap(ui, all = false) {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProgressProvider storage={storage(all)}>{ui}</ProgressProvider>
    </MemoryRouter>,
  )
}

describe('a seventh station', () => {
  it('has seven stations and a derived total', async () => {
    const { TOTAL_XP } = await import('@/content/stations.js')
    expect(STATIONS).toHaveLength(7)
    expect(TOTAL_XP).toBe(350)
    expect(xpOf(state())).toBe(300)
  })

  it.each(Object.keys(looks))('%s Home renders it as next', (look) => {
    const Home = looks[look].default
    wrap(<Home />)
    expect(screen.getAllByRole('link', { name: /Extra station/ }).length).toBeGreaterThan(0)
  })

  it.each(Object.keys(looks))('%s Home renders it once finished', (look) => {
    const Home = looks[look].default
    wrap(<Home />, true)
    expect(screen.getAllByRole('link', { name: /Extra station|Start here/ }).length).toBeGreaterThan(0)
  })

  it.each(Object.keys(shells))('%s StationShell renders it', (look) => {
    const Shell = shells[look].default
    wrap(
      <Shell station={stationById('extra')} prev={stationById('diversity')} next={null}>
        <p>body</p>
      </Shell>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Extra station' })).toBeInTheDocument()
  })

  it('scope sizes its screen to the number of channels', () => {
    const Home = looks.scope.default
    const { container } = wrap(<Home />)
    const svg = container.querySelector('.scope-screen svg')
    const h = Number(svg.getAttribute('viewBox').split(' ')[3])
    expect(h).toBeGreaterThan(300)
    expect(screen.getByRole('img', { name: /seven channels/i })).toBeInTheDocument()
  })

  it('market fits every candle inside the plot', () => {
    const Home = looks.market.default
    const { container } = wrap(<Home />)
    const rects = [...container.querySelectorAll('.mk-chart rect')]
    for (const r of rects) {
      expect(Number(r.getAttribute('x')) + Number(r.getAttribute('width'))).toBeLessThanOrEqual(312)
    }
  })
})
