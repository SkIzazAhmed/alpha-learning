import { describe, it, expect } from 'vitest'
import { SPEEDS, buildCurves, curveStats, bestDecay } from '@/sim/turnover'

describe('turnover simulation', () => {
  const curves = buildCurves('medium')

  it('lists three data speeds', () => {
    expect(SPEEDS.map((s) => s.id)).toEqual(['fast', 'medium', 'slow'])
  })

  it('builds 20 decay curves with plain arrays', () => {
    expect(curves).toHaveLength(20)
    expect(curves[0].decay).toBe(1)
    expect(curves[19].decay).toBe(20)
    expect(Array.isArray(curves[0].pnl)).toBe(true)
    expect(Array.isArray(curves[0].traded)).toBe(true)
    expect(curves[0].pnl).toHaveLength(735)
    expect(curves[0].traded).toHaveLength(735)
  })

  it('is deterministic', () => {
    expect(buildCurves('medium')[7].pnl[100]).toBe(curves[7].pnl[100])
  })

  it('decay cuts trading', () => {
    expect(curves[0].turnover).toBeGreaterThan(curves[19].turnover)
  })

  it('costs lower the net Sharpe', () => {
    expect(curveStats(curves[0], 5).net).toBeLessThan(curveStats(curves[0], 0).net)
    expect(curveStats(curves[0], 0).net).toBeCloseTo(curveStats(curves[0], 0).gross, 10)
  })

  it('has a real sweet spot', () => {
    const best = bestDecay(curves, 5)
    expect(best).toBeGreaterThan(1)
    expect(best).toBeLessThan(20)
    expect(curveStats(curves[best - 1], 25).net).toBeLessThan(curveStats(curves[best - 1], 5).net)
  })

  it('needs more decay as data gets slower or costs rise', () => {
    for (const { id } of SPEEDS) {
      const c = buildCurves(id)
      expect(bestDecay(c, 5)).toBeGreaterThan(1)
      expect(bestDecay(c, 5)).toBeGreaterThan(bestDecay(c, 0))
      expect(bestDecay(c, 25)).toBeGreaterThanOrEqual(bestDecay(c, 5))
    }
  })
})
