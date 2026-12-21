import { describe, it, expect } from 'vitest'
import { fitness, checks } from './fitness.js'

describe('fitness', () => {
  it('is sharpe times sqrt(|returns| / turnover)', () => {
    expect(fitness({ sharpe: 2.0, returns: 0.04, turnover: 0.5 })).toBeCloseTo(0.566, 3)
    expect(fitness({ sharpe: 1.6, returns: 0.12, turnover: 0.15 })).toBeCloseTo(1.431, 3)
    expect(fitness({ sharpe: 1.8, returns: 0.05, turnover: 0.4 })).toBeCloseTo(0.636, 3)
  })

  it('floors turnover at 12.5%', () => {
    expect(fitness({ sharpe: 1.8, returns: 0.05, turnover: 0.10 }))
      .toBe(fitness({ sharpe: 1.8, returns: 0.05, turnover: 0.05 }))
  })

  it('uses the absolute value of returns', () => {
    expect(fitness({ sharpe: 1.5, returns: -0.1, turnover: 0.2 }))
      .toBeCloseTo(fitness({ sharpe: 1.5, returns: 0.1, turnover: 0.2 }), 12)
  })
})

describe('checks', () => {
  it('reports the three BRAIN thresholds in order', () => {
    const list = checks({ sharpe: 1.8, fitness: 0.64, turnover: 0.4 })
    expect(list.map(c => c.id)).toEqual(['sharpe', 'fitness', 'turnover'])
    expect(list.map(c => c.label)).toEqual([
      'Sharpe ≥ 1.25',
      'Fitness ≥ 1.0',
      'Turnover between 1% and 70%',
    ])
    expect(list.map(c => c.pass)).toEqual([true, false, true])
  })

  it('fails turnover above 70%', () => {
    expect(checks({ sharpe: 1.3, fitness: 1.1, turnover: 0.71 })[2].pass).toBe(false)
  })

  it('fails turnover below 1%', () => {
    expect(checks({ sharpe: 1.3, fitness: 1.1, turnover: 0.005 })[2].pass).toBe(false)
  })

  it('passes at the exact boundaries', () => {
    const list = checks({ sharpe: 1.25, fitness: 1.0, turnover: 0.7 })
    expect(list.map(c => c.pass)).toEqual([true, true, true])
  })
})
