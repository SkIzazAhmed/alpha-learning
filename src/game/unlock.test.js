import { describe, it, expect } from 'vitest'
import { levelOrder, canEarn, bossOpen, levelPartsOpen } from './unlock.js'

const worlds = [
  { id: 1, levels: [{ id: '1-1', lessons: [{ id: 'l1' }, { id: 'l2' }] }, { id: '1-2', lessons: [{ id: 'l3' }] }, { id: '1-3', lessons: [] }] },
  { id: 2, levels: [{ id: '2-1', lessons: [{ id: 'l4' }] }, { id: '2-2', lessons: [] }] },
]
const view = (o = {}) => ({ worlds, testsPassed: new Set(), bossesCleared: new Set(), lessonsDone: new Set(), ...o })

describe('levelOrder', () => {
  it('lists levels world by world', () => {
    expect(levelOrder(worlds)).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2'])
  })
})

describe('canEarn', () => {
  it('lets the first level of World 1 earn', () => {
    expect(canEarn(view(), '1-1')).toBe(true)
  })
  it('opens a later level only after the previous test is passed', () => {
    expect(canEarn(view(), '1-2')).toBe(false)
    expect(canEarn(view({ testsPassed: new Set(['1-1']) }), '1-2')).toBe(true)
    expect(canEarn(view({ testsPassed: new Set(['1-1']) }), '1-3')).toBe(false)
  })
  it('opens the first level of World 2 only after boss 1', () => {
    const tests = new Set(['1-1', '1-2', '1-3'])
    expect(canEarn(view({ testsPassed: tests }), '2-1')).toBe(false)
    expect(canEarn(view({ testsPassed: tests, bossesCleared: new Set([1]) }), '2-1')).toBe(true)
  })
  it('is false for an unknown level', () => {
    expect(canEarn(view(), '9-9')).toBe(false)
  })
})

describe('bossOpen', () => {
  it('opens only when every test in the world is passed', () => {
    expect(bossOpen(view({ testsPassed: new Set(['1-1', '1-2']) }), 1)).toBe(false)
    expect(bossOpen(view({ testsPassed: new Set(['1-1', '1-2', '1-3']) }), 1)).toBe(true)
    expect(bossOpen(view({ testsPassed: new Set(['1-1', '1-2', '1-3']) }), 2)).toBe(false)
  })
})

describe('levelPartsOpen', () => {
  it('needs every lesson done and the level able to earn', () => {
    expect(levelPartsOpen(view({ lessonsDone: new Set(['l1']) }), '1-1')).toEqual({ calls: false, test: false })
    expect(levelPartsOpen(view({ lessonsDone: new Set(['l1', 'l2']) }), '1-1')).toEqual({ calls: true, test: true })
    expect(levelPartsOpen(view({ lessonsDone: new Set(['l3']) }), '1-2')).toEqual({ calls: false, test: false })
    expect(levelPartsOpen(view({ lessonsDone: new Set(['l3']), testsPassed: new Set(['1-1']) }), '1-2')).toEqual({ calls: true, test: true })
  })
})
