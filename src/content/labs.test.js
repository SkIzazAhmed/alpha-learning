import { createHash } from 'node:crypto'
import { describe, it, expect } from 'vitest'
import { FITNESS_PRESETS, BUILD_PARTS, THRESHOLDS_NOTE, assemble } from '@/content/labs.js'

const PERSONAL_ID_DIGESTS = [
  '7ba8e58935e1b3b2abf0c11851b0f370213bd5a42a3bb797b3e720bd0c4c8ca9',
  '20317056b5008db5e17ec7232941e21699ea829a62889e2e47e215fa3ff3a209',
]
const sha256 = (s) => createHash('sha256').update(s).digest('hex')
// Every 8-character [A-Za-z0-9] window inside every alphanumeric run.
function findBlocked(text, digests) {
  const hits = []
  for (const run of text.match(/[A-Za-z0-9]{8,}/g) ?? []) {
    for (let i = 0; i + 8 <= run.length; i++) {
      const token = run.slice(i, i + 8)
      if (digests.includes(sha256(token))) hits.push(token)
    }
  }
  return hits
}

describe('lab data', () => {
  it('has the three fitness presets', () => {
    expect(FITNESS_PRESETS).toEqual([
      { label: 'Failing alpha (challenge)', sharpe: 1.8, returns: 5, turnover: 40, challenge: true },
      { label: 'A strong regular alpha', sharpe: 2.4, returns: 12, turnover: 15 },
      { label: 'A low-fitness Power Pool-style alpha', sharpe: 1.6, returns: 6.5, turnover: 28 },
    ])
  })
  it("quotes today's BRAIN thresholds once and says the book's 2015 numbers differ", () => {
    for (const bit of ['Delay 1', 'Sharpe ≥ 1.25', 'fitness ≥ 1.0', 'turnover 1–70%', 'correlation below 0.7', '2015', 'WebSim', 'differ']) {
      expect(THRESHOLDS_NOTE).toContain(bit)
    }
  })
  it('contains no personal alpha IDs', () => {
    // The IDs are stored only as SHA-256 digests so the repo never holds them.
    const text = JSON.stringify({ FITNESS_PRESETS, BUILD_PARTS, THRESHOLDS_NOTE })
    expect(findBlocked(text, PERSONAL_ID_DIGESTS)).toEqual([])
  })
  it('the ID guard finds a blocked 8-character token', () => {
    const digest = sha256('abcd1234')
    expect(findBlocked('see xabcd1234y here', [digest])).toEqual(['abcd1234'])
    expect(findBlocked('see abcd123 here', [digest])).toEqual([])
  })
})

describe('assemble', () => {
  const full = { field: 'iv_skew', timeSeries: 'ts_rank60', crossSection: 'rank', neutralize: 'industry' }
  it('builds the full expression', () => {
    expect(assemble(full)).toBe(
      'group_neutralize(rank(ts_rank(implied_volatility_call_180 - implied_volatility_put_180, 60)), industry)',
    )
  })
  it('skips the wrapper for market', () => {
    expect(assemble({ ...full, neutralize: 'market' })).toBe(
      'rank(ts_rank(implied_volatility_call_180 - implied_volatility_put_180, 60))',
    )
  })
  it('uses other parts', () => {
    expect(assemble({ field: 'reversal', timeSeries: 'ts_delta5', crossSection: 'zscore', neutralize: 'subindustry' })).toBe(
      'group_neutralize(zscore(ts_delta(-returns, 5)), subindustry)',
    )
  })
  it('returns null until all four are chosen', () => {
    expect(assemble({})).toBeNull()
    expect(assemble({ ...full, neutralize: undefined })).toBeNull()
    expect(assemble({ ...full, field: 'bogus' })).toBeNull()
  })
  it('has the expected parts', () => {
    expect(BUILD_PARTS.field.map((p) => p.id)).toEqual(['iv_skew', 'revisions', 'reversal'])
    expect(BUILD_PARTS.timeSeries.map((p) => p.id)).toEqual(['ts_rank60', 'ts_mean20', 'ts_delta5'])
    expect(BUILD_PARTS.crossSection.map((p) => p.id)).toEqual(['rank', 'zscore'])
    expect(BUILD_PARTS.neutralize.map((p) => p.id)).toEqual(['industry', 'subindustry', 'market'])
    for (const list of Object.values(BUILD_PARTS)) for (const p of list) expect(p.explain.length).toBeGreaterThan(0)
  })
})
