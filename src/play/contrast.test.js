import { describe, it, expect } from 'vitest'
import notebook from '@/themes/notebook/tokens.css?raw'
import scope from '@/themes/scope/tokens.css?raw'
import market from '@/themes/market/tokens.css?raw'
import stickers from '@/themes/stickers/tokens.css?raw'

// The colour pairs the test and trade-call players draw, checked in every look:
// Profit/Loss text on their fills, and good/bad ink on the page background.
const LOOKS = { notebook, scope, market, stickers }

function tokens(css, look) {
  const block = css.slice(css.indexOf(`html[data-look='${look}'] {`))
  const body = block.slice(0, block.indexOf('\n}'))
  return Object.fromEntries([...body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]))
}

function rgb(value) {
  if (value.startsWith('#')) return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
  const [h, s, l] = value.split(/\s+/).map(parseFloat) // shadcn HSL triple "h s% l%"
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = (n) => {
    const k = (n + h / 30) % 12
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [f(0), f(8), f(4)]
}

const luminance = (c) => {
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('player colours pass 4.5:1 in every look', () => {
  for (const [look, css] of Object.entries(LOOKS)) {
    it(look, () => {
      const t = tokens(css, look)
      const pairs = [
        ['--on-good', '--good'],
        ['--on-bad', '--bad'],
        ['--good-ink', '--background'],
        ['--bad-ink', '--background'],
      ]
      for (const [fg, bg] of pairs) {
        expect(t[fg], `${look} ${fg}`).toBeDefined()
        expect(contrast(t[fg], t[bg]), `${look} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})
