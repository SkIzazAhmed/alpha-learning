import { describe, it, expect } from 'vitest'
import { makeCall } from './calls.js'

// Sample template (test data): daily return vs turnover cost.
const template = {
  id: 'sample-turnover-cost',
  vars: {
    ret: { min: 0.02, max: 0.08, step: 0.005 },
    turnover: { min: 20, max: 100, step: 5 },
    bps: { min: 1, max: 30, step: 1 },
  },
  facts: (v) => [
    { k: 'Daily return', v: `${v.ret.toFixed(3)}%` },
    { k: 'Turnover', v: `${v.turnover}%` },
    { k: 'Cost', v: `${v.bps} bps` },
  ],
  setup: 'An alpha earns a daily return before costs.',
  ask: 'Does it still make money after costs?',
  cost: (v) => (v.turnover / 100) * (v.bps / 100),
  profit(v) { return v.ret > this.cost(v) },
  working(v) {
    const cost = this.cost(v)
    return `Cost = ${v.turnover}% x ${v.bps} bps = ${cost.toFixed(4)}% against a return of ${v.ret.toFixed(3)}%.`
  },
  margin(v) { return Math.abs(v.ret - this.cost(v)) / v.ret },
  h1: 'Cost scales with turnover.',
  h2: 'Compare cost with return.',
}

describe('makeCall', () => {
  it('is deterministic for a template and seed', () => {
    expect(makeCall(template, 11)).toEqual(makeCall(template, 11))
    expect(makeCall(template, 'call:l1:0')).toEqual(makeCall(template, 'call:l1:0'))
  })

  it('picks every var on its step grid inside its range', () => {
    for (let s = 0; s < 200; s++) {
      const { vars } = makeCall(template, s)
      for (const [name, { min, max, step }] of Object.entries(template.vars)) {
        expect(vars[name]).toBeGreaterThanOrEqual(min)
        expect(vars[name]).toBeLessThanOrEqual(max)
        const k = (vars[name] - min) / step
        expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-9)
      }
    }
  })

  it('profits at 0.04% return, 60% turnover, 5 bps (cost 0.03%)', () => {
    const t = { ...template, vars: { ret: { min: 0.04, max: 0.04, step: 0.01 }, turnover: { min: 60, max: 60, step: 1 }, bps: { min: 5, max: 5, step: 1 } } }
    const call = makeCall(t, 1)
    expect(call.profit).toBe(true)
    expect(call.working).toContain('0.0300')
    expect(call.facts).toEqual(template.facts(call.vars))
  })

  it('loses at 20 bps (cost 0.12%)', () => {
    const t = { ...template, vars: { ret: { min: 0.04, max: 0.04, step: 0.01 }, turnover: { min: 60, max: 60, step: 1 }, bps: { min: 20, max: 20, step: 1 } } }
    const call = makeCall(t, 1)
    expect(call.profit).toBe(false)
    expect(call.working).toContain('0.1200')
  })

  it('never returns a call within 10% of break-even over 500 seeds', () => {
    for (let s = 0; s < 500; s++) {
      const { vars } = makeCall(template, s)
      expect(template.margin(vars)).toBeGreaterThanOrEqual(0.1)
    }
  })

  it('throws naming the template when no numbers qualify', () => {
    const bad = { ...template, id: 'always-close', margin: () => 0 }
    expect(() => makeCall(bad, 1)).toThrow(/always-close/)
  })
})
