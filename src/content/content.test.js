import { createHash } from 'node:crypto'
import { describe, it, expect } from 'vitest'
import { validateLevel, validateBoss } from './validate.js'
import { WORLDS, LEVELS, BOSSES, levelById, worldById, bossByWorld, unlockWorlds } from './worlds/index.js'
import { makeCall } from '../game/calls.js'
import { FITNESS_PRESETS, BUILD_PARTS, THRESHOLDS_NOTE } from './labs.js'
import { bookRunsIn, bookWords, runDigest, RUN } from './bookGuard.js'

// One digest file per world's chapters (src/content/book/world<n>.json), made locally by
// scripts/book-digests.mjs and kept out of the repo (.gitignore): overlapping digests could
// help rebuild the book's text. Without them the book check is skipped, not failed.
const BOOK_FILES = Object.values(import.meta.glob('./book/*.json', { eager: true, import: 'default' }))
const NO_BOOK_DIGESTS = BOOK_FILES.length === 0
if (NO_BOOK_DIGESTS) {
  console.warn('Book check skipped: no digest files in src/content/book/. Make them with scripts/book-digests.mjs (see the README, "Add a chapter").')
}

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

// --- Fixtures -------------------------------------------------------------

const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ')

function lesson(n) {
  return {
    id: `w9-ch9-l${n}`,
    title: `Lesson ${n}`,
    notes: ['One short idea.', 'Another short idea.'],
    example: 'A small example.',
    remember: 'One line to remember.',
    // The right answer's length rank cycles with n, so no rank holds it too often.
    activities: [{ type: 'mcq', q: 'Pick one.', options: ['a', 'bb', 'ccc'], answer: (n - 1) % 3, explain: 'Because.' }],
  }
}

// Options sorted longest first, all lengths different, so answer index = length rank (0 = longest).
const RANKED = ['option of length 22 ch', 'option length 16', 'option 9 ', 'opt']
function question(n, rank = n % 4) {
  return {
    id: `w9-ch9-q${String(n).padStart(2, '0')}`,
    q: `Question ${n}?`,
    options: [...RANKED],
    answer: rank,
    explain: 'Why it is right.',
    lesson: `w9-ch9-l${(n % 3) + 1}`,
  }
}

const callTemplate = {
  id: 'w9-ch9-c1',
  vars: { a: { min: 1, max: 5, step: 1 }, b: { min: 1, max: 5, step: 1 } },
  facts: (v) => [{ k: 'A', v: `${v.a}` }, { k: 'B', v: `${v.b}` }],
  setup: 'Two numbers.',
  ask: 'Is A bigger?',
  profit: (v) => v.a > v.b,
  working: (v) => `${v.a} against ${v.b}.`,
  margin: (v) => Math.abs(v.a - v.b) / 5,
  h1: 'Lesson 1.',
  h2: 'Compare them.',
}

function validLevel() {
  const lessons = [lesson(1), lesson(2), lesson(3)]
  lessons[1].activities.push({ type: 'order', prompt: 'Put in order.', steps: ['first', 'second', 'third'], explain: 'That order.' })
  return {
    id: 'w9-ch9',
    world: 9,
    chapter: 9,
    title: 'Fixture',
    book: { chapter: 9, page: 50 },
    lessons,
    bank: Array.from({ length: 15 }, (_, i) => question(i + 1)),
    calls: [callTemplate],
  }
}

// --- validateLevel --------------------------------------------------------

describe('validateLevel', () => {
  it('accepts a minimal valid level', () => {
    expect(validateLevel(validLevel())).toEqual([])
  })

  it('rejects a bank of 14 questions', () => {
    const level = validLevel()
    level.bank.pop()
    expect(validateLevel(level).join('\n')).toMatch(/bank/i)
  })

  it('rejects a question with two answers', () => {
    const level = validLevel()
    level.bank[3].answer = [0, 1]
    expect(validateLevel(level).join('\n')).toMatch(/w9-ch9-q04/)
  })

  it('rejects a question whose two options are the same', () => {
    const level = validLevel()
    level.bank[2].options = ['right', 'right', 'wrong']
    expect(validateLevel(level).join('\n')).toMatch(/w9-ch9-q03/)
  })

  it('rejects a lesson with 160 words of notes', () => {
    const level = validLevel()
    level.lessons[0].notes = [words(80), words(80)]
    expect(validateLevel(level).join('\n')).toMatch(/w9-ch9-l1.*words/)
  })

  it('rejects a level with no puzzle', () => {
    const level = validLevel()
    level.lessons[1].activities.pop()
    expect(validateLevel(level).join('\n')).toMatch(/puzzle/i)
  })

  it('rejects too few or too many lessons', () => {
    const two = validLevel()
    two.lessons = two.lessons.slice(0, 2)
    expect(validateLevel(two).join('\n')).toMatch(/lessons/i)
    const five = validLevel()
    five.lessons.push(lesson(4), lesson(5))
    expect(validateLevel(five).join('\n')).toMatch(/lessons/i)
  })

  it('rejects a question that names a lesson outside the level', () => {
    const level = validLevel()
    level.bank[0].lesson = 'w1-ch1-l1'
    expect(validateLevel(level).join('\n')).toMatch(/w9-ch9-q01/)
  })

  it('rejects duplicate question ids, bad option counts and an empty explain', () => {
    const level = validLevel()
    level.bank[1].id = level.bank[0].id
    level.bank[4].options = ['a', 'b']
    level.bank[5].explain = ''
    const errors = validateLevel(level).join('\n')
    expect(errors).toMatch(/duplicate/i)
    expect(errors).toMatch(/w9-ch9-q05/)
    expect(errors).toMatch(/w9-ch9-q06/)
  })

  it('rejects a lesson without example, remember or activities', () => {
    const level = validLevel()
    level.lessons[2].example = ''
    level.lessons[2].remember = ' '
    level.lessons[0].activities = []
    const errors = validateLevel(level).join('\n')
    expect(errors).toMatch(/w9-ch9-l3.*example/)
    expect(errors).toMatch(/w9-ch9-l3.*remember/)
    expect(errors).toMatch(/w9-ch9-l1.*activit/)
  })

  // A bank whose right answers sit at the given length ranks (0 = longest … 3 = shortest).
  const bankAt = (ranks) => ranks.map((r, i) => question(i + 1, r))

  it('rejects a bank where the right answer is the longest option in more than 40% of questions', () => {
    const level = validLevel()
    level.bank = bankAt([0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 3]) // 7 of 15 longest
    expect(validateLevel(level).join('\n')).toMatch(/longest/i)
  })

  it('accepts a bank where the right answer is longest in exactly 40% of questions', () => {
    const level = validLevel()
    level.bank = bankAt([0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3]) // 6 of 15
    expect(validateLevel(level)).toEqual([])
  })

  it('rejects a bank where the second-longest option is right in half the questions', () => {
    const level = validLevel()
    level.bank = bankAt([1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 2, 2, 3, 3, 3]) // 8 of 16 second-longest
    expect(validateLevel(level).join('\n')).toMatch(/2nd longest/i)
  })

  it('rejects a bank where the shortest option is right in more than 40% of questions', () => {
    const level = validLevel()
    level.bank = bankAt([3, 3, 3, 3, 3, 3, 3, 0, 0, 1, 1, 1, 2, 2, 2]) // 7 of 15 shortest
    expect(validateLevel(level).join('\n')).toMatch(/shortest/i)
  })

  it('counts a tie for longest as longest', () => {
    const level = validLevel()
    level.bank = level.bank.map((q, i) => (i < 7 ? { ...q, options: ['abcdefg', 'wrong 1', 'w 2'], answer: 0 } : q))
    expect(validateLevel(level).join('\n')).toMatch(/longest/i)
  })

  it('rejects lesson MCQs whose right answer is longest in more than 40% of them', () => {
    const level = validLevel()
    for (const l of level.lessons.slice(0, 2)) l.activities[0] = { ...l.activities[0], options: ['a longer one', 'bb', 'c'], answer: 0 }
    expect(validateLevel(level).join('\n')).toMatch(/lesson mcq.*longest/i)
  })

  it('reports a null or non-string option instead of throwing', () => {
    const level = validLevel()
    level.bank[0].options = ['fine', null, 'also fine']
    level.bank[1].options = ['fine', 42, 'also fine']
    level.lessons[0].activities[0].options = ['a', undefined, 'ccc']
    let errors
    expect(() => (errors = validateLevel(level))).not.toThrow()
    expect(errors.join('\n')).toMatch(/w9-ch9-q01/)
    expect(errors.join('\n')).toMatch(/w9-ch9-q02/)
    expect(errors.join('\n')).toMatch(/w9-ch9-l1/)
  })

  it('rejects an unknown simulator', () => {
    const level = validLevel()
    level.lessons[0].activities.push({ type: 'sim', lab: 'nope', task: 'Do it' })
    expect(validateLevel(level).join('\n')).toMatch(/nope/)
  })

  it('rejects no call template, three templates, or a template missing hints', () => {
    const none = validLevel()
    none.calls = []
    expect(validateLevel(none).join('\n')).toMatch(/call/i)
    const three = validLevel()
    three.calls = [callTemplate, { ...callTemplate, id: 'c2' }, { ...callTemplate, id: 'c3' }]
    expect(validateLevel(three).join('\n')).toMatch(/call/i)
    const noHint = validLevel()
    noHint.calls = [{ ...callTemplate, h2: '' }]
    expect(validateLevel(noHint).join('\n')).toMatch(/h2/)
  })

  it('rejects a template that cannot make a call or gives no definite answer', () => {
    const throws = validLevel()
    throws.calls = [{ ...callTemplate, id: 'never-far', margin: () => 0 }]
    expect(validateLevel(throws).join('\n')).toMatch(/never-far/)
    const vague = validLevel()
    vague.calls = [{ ...callTemplate, id: 'vague', profit: () => 'maybe' }]
    expect(validateLevel(vague).join('\n')).toMatch(/vague/)
  })
})

// --- validateBoss ---------------------------------------------------------

describe('validateBoss', () => {
  const levels = [validLevel()]
  const boss = () => ({ world: 9, bank: Array.from({ length: 30 }, (_, i) => question(i + 1)) })

  it('accepts 30 good questions naming lessons in the world', () => {
    expect(validateBoss(boss(), levels)).toEqual([])
  })

  it('rejects 29 questions', () => {
    const b = boss()
    b.bank.pop()
    expect(validateBoss(b, levels).join('\n')).toMatch(/bank/i)
  })

  it('rejects a boss bank where the right answer is longest in more than 40% of questions', () => {
    const b = boss()
    b.bank = b.bank.map((q, i) => (i < 13 ? { ...q, answer: 0 } : { ...q, answer: 1 + (i % 3) })) // 13 of 30 longest
    expect(validateBoss(b, levels).join('\n')).toMatch(/longest/i)
  })

  it('rejects a lesson from another world and a bad question', () => {
    const b = boss()
    b.bank[0].lesson = 'w1-ch1-l1'
    b.bank[1].answer = 7
    const errors = validateBoss(b, levels).join('\n')
    expect(errors).toMatch(/w9-ch9-q01/)
    expect(errors).toMatch(/w9-ch9-q02/)
  })
})

// --- Real content ---------------------------------------------------------

describe('worlds', () => {
  it('lists the five worlds with their chapters', () => {
    expect(WORLDS.map((w) => [w.id, w.name, w.available])).toEqual([
      [1, 'Getting started', true],
      [2, 'Design and evaluation', false],
      [3, 'Extended topics', false],
      [4, 'Today on BRAIN', false],
      [5, 'A final word', false],
    ])
    expect(WORLDS.flatMap((w) => w.chapters)).toEqual(Array.from({ length: 34 }, (_, i) => i + 1))
  })

  it('looks worlds and levels up by id', () => {
    expect(worldById(1).name).toBe('Getting started')
    expect(worldById(6)).toBeUndefined()
    expect(levelById('w1-ch1').chapter).toBe(1)
    expect(levelById('nope')).toBeUndefined()
  })

  it('has only available levels, with ids that match world and chapter', () => {
    for (const level of LEVELS) {
      expect(worldById(level.world).available).toBe(true)
      expect(worldById(level.world).chapters).toContain(level.chapter)
      expect(level.id).toBe(`w${level.world}-ch${level.chapter}`)
      expect(level.book.chapter).toBe(level.chapter)
      level.lessons.forEach((l, i) => expect(l.id).toBe(`${level.id}-l${i + 1}`))
      for (const q of level.bank) expect(q.id.startsWith(`${level.id}-q`)).toBe(true)
    }
  })

  it('cites Chapter 1 at printed page 3', () => {
    expect(levelById('w1-ch1').book).toEqual({ chapter: 1, page: 3 })
  })

  it('cites Chapter 2 at printed page 7', () => {
    expect(levelById('w1-ch2').book).toEqual({ chapter: 2, page: 7 })
  })

  it('cites Chapter 3 at printed page 13', () => {
    expect(levelById('w1-ch3').book).toEqual({ chapter: 3, page: 13 })
  })

  it('plays World 1 levels in chapter order', () => {
    expect(LEVELS.map((l) => l.id)).toEqual(['w1-ch1', 'w1-ch2', 'w1-ch3'])
  })

  it('looks boss banks up by world, only for available worlds', () => {
    expect(bossByWorld(1).world).toBe(1)
    expect(bossByWorld(2)).toBeUndefined()
    for (const boss of BOSSES) expect(worldById(boss.world).available).toBe(true)
  })

  it('gives unlock rules worlds in their shape', () => {
    const shape = unlockWorlds()
    expect(shape.map((w) => w.id)).toEqual([1, 2, 3, 4, 5])
    expect(shape.slice(1).every((w) => w.levels.length === 0)).toBe(true)
    expect(shape[0].levels[0]).toEqual({
      id: 'w1-ch1',
      lessons: levelById('w1-ch1').lessons.map((l) => ({ id: l.id })),
    })
  })
})

describe('Chapter 1 trade calls', () => {
  const [longShort, readExpression] = levelById('w1-ch1').calls
  const check = (t, vars, profit) => {
    expect(t.profit(vars)).toBe(profit)
    expect(t.working(vars)).toContain(profit ? 'a profit' : 'a loss')
  }

  it('long A, short B: profit exactly when A beat B, whatever the market did', () => {
    check(longShort, { size: 20000, a: 3, b: 1 }, true)
    check(longShort, { size: 20000, a: -2, b: 1 }, false)
    check(longShort, { size: 30000, a: -1, b: -4 }, true)
    check(longShort, { size: 30000, a: 4, b: 5 }, false)
    expect(longShort.working({ size: 20000, a: 3, b: 1 })).toContain('+$400')
  })

  it('reads the expression sign, then the next move', () => {
    check(readExpression, { flip: 0, past: 45, now: 55, move: 2 }, true)
    check(readExpression, { flip: 0, past: 45, now: 55, move: -2 }, false)
    check(readExpression, { flip: 1, past: 45, now: 55, move: 2 }, false)
    check(readExpression, { flip: 1, past: 55, now: 45, move: 2 }, true)
    check(readExpression, { flip: 0, past: 55, now: 45, move: -3 }, true)
  })
})

describe('Chapter 2 trade calls', () => {
  const [crowdedPie, hitRate] = levelById('w1-ch2').calls
  const check = (t, vars, profit) => {
    expect(t.profit(vars)).toBe(profit)
    expect(t.working(vars)).toContain(profit ? 'a profit' : 'a loss')
  }

  it('crowded pie: profit exactly when your equal slice beats your daily cost', () => {
    check(crowdedPie, { pie: 120000, others: 3, cost: 20000 }, true)
    check(crowdedPie, { pie: 120000, others: 5, cost: 25000 }, false)
    check(crowdedPie, { pie: 240000, others: 1, cost: 60000 }, true)
    check(crowdedPie, { pie: 60000, others: 2, cost: 30000 }, false)
    expect(crowdedPie.working({ pie: 120000, others: 3, cost: 20000 })).toContain('$30,000 each')
    expect(crowdedPie.working({ pie: 120000, others: 3, cost: 20000 })).toContain('+$10,000')
  })

  it('crowded pie: every slice is a whole number of dollars', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { vars } = makeCall(crowdedPie, seed)
      expect(Number.isInteger(crowdedPie.share(vars))).toBe(true)
    }
  })

  it('hit rate: money made decides, not how often it was right', () => {
    check(hitRate, { right: 7, win: 100, lose: 400 }, false)
    check(hitRate, { right: 4, win: 500, lose: 200 }, true)
    check(hitRate, { right: 6, win: 200, lose: 200 }, true)
    check(hitRate, { right: 8, win: 100, lose: 500 }, false)
    expect(hitRate.working({ right: 7, win: 100, lose: 400 })).toContain('−$500')
  })
})

describe('Chapter 3 trade calls', () => {
  const [trailingStop, cutTheAlpha] = levelById('w1-ch3').calls
  const check = (t, vars, profit) => {
    expect(t.profit(vars)).toBe(profit)
    expect(t.working(vars)).toContain(profit ? 'a profit' : 'a loss')
  }

  it('trailing stop: profit exactly when the price rose further than the exit distance', () => {
    check(trailingStop, { buy: 80, rise: 40, stop: 10 }, true)
    check(trailingStop, { buy: 80, rise: 20, stop: 30 }, false)
    check(trailingStop, { buy: 50, rise: 50, stop: 40 }, true)
    check(trailingStop, { buy: 100, rise: 10, stop: 50 }, false)
    expect(trailingStop.working({ buy: 80, rise: 40, stop: 10 })).toContain('$120 − $10 = $110')
    expect(trailingStop.working({ buy: 80, rise: 40, stop: 10 })).toContain('+$3,000')
    expect(trailingStop.working({ buy: 80, rise: 20, stop: 30 })).toContain('−$1,000')
  })

  it('cut the alpha: profit exactly when the high, less the stop and the closing cost, is above $0', () => {
    check(cutTheAlpha, { peak: 30000, stop: 10000, exit: 2000 }, true)
    check(cutTheAlpha, { peak: 20000, stop: 20000, exit: 3000 }, false)
    check(cutTheAlpha, { peak: 50000, stop: 40000, exit: 5000 }, true)
    check(cutTheAlpha, { peak: 10000, stop: 15000, exit: 1000 }, false)
    expect(cutTheAlpha.working({ peak: 30000, stop: 10000, exit: 2000 })).toContain('+$18,000')
    expect(cutTheAlpha.working({ peak: 10000, stop: 15000, exit: 1000 })).toContain('−$6,000')
  })
})

describe('content', () => {
  it.each(LEVELS.map((l) => [l.id, l]))('%s passes the validator', (_, level) => {
    expect(validateLevel(level)).toEqual([])
  })

  it.each(BOSSES.map((b) => [b.world, b]))('world %s boss passes the validator', (_, boss) => {
    expect(validateBoss(boss)).toEqual([])
  })

  it('boss question ids are w<world>-boss-qNN and unused by any level', () => {
    const levelIds = new Set(LEVELS.flatMap((l) => l.bank.map((q) => q.id)))
    for (const boss of BOSSES) {
      boss.bank.forEach((q, i) => {
        expect(q.id).toBe(`w${boss.world}-boss-q${String(i + 1).padStart(2, '0')}`)
        expect(levelIds.has(q.id)).toBe(false)
      })
    }
  })

  it('the World 1 boss draws on every level of the world', () => {
    const chapters = new Set(bossByWorld(1).bank.map((q) => q.lesson.split('-l')[0]))
    expect([...chapters].sort()).toEqual(['w1-ch1', 'w1-ch2', 'w1-ch3'])
  })

  it('call hints that quote a lesson title quote a real lesson of their level', () => {
    for (const level of LEVELS) {
      const titles = level.lessons.map((l) => l.title)
      for (const t of level.calls) {
        for (const [, quoted] of `${t.h1} ${t.h2}`.matchAll(/"([^"]+)"/g)) expect(titles, `${t.id}`).toContain(quoted)
      }
    }
  })

  it('contains no personal alpha IDs', () => {
    // The IDs are stored only as SHA-256 digests so the repo never holds them.
    // Function bodies (call templates) are included as source text, plus sample calls.
    const asText = (_, v) => (typeof v === 'function' ? v.toString() : v)
    const samples = LEVELS.flatMap((l) => l.calls.map((t) => makeCall(t, 0)))
    const text = JSON.stringify({ WORLDS, LEVELS, BOSSES, samples, FITNESS_PRESETS, BUILD_PARTS, THRESHOLDS_NOTE }, asText)
    expect(findBlocked(text, PERSONAL_ID_DIGESTS)).toEqual([])
  })

  it.skipIf(NO_BOOK_DIGESTS)('contains no 8-word run of the book chapters the worlds cover (checked by digest; skipped without the local digest files)', () => {
    // Every string in the content, plus call-template source and sample calls.
    const strings = []
    const walk = (v) => {
      if (typeof v === 'string') strings.push(v)
      else if (typeof v === 'function') strings.push(v.toString())
      else if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object') Object.values(v).forEach(walk)
    }
    walk({ WORLDS, LEVELS, BOSSES, samples: LEVELS.flatMap((l) => l.calls.map((t) => makeCall(t, 0))), FITNESS_PRESETS, BUILD_PARTS, THRESHOLDS_NOTE })
    expect(strings.length).toBeGreaterThan(500)
    const digests = new Set(BOOK_FILES.flatMap((file) => file.digests))
    expect(digests.size).toBeGreaterThan(1000)
    const hits = strings.flatMap((text) => bookRunsIn(text, digests))
    expect(hits).toEqual([])
  })

  it('the book guard finds a planted run however it is cased or punctuated', () => {
    const run = 'the quick brown fox jumps over the lazy'
    const digests = new Set([runDigest(run.split(' '))])
    expect(bookWords('The Quick—brown “fox” jumps, over: the LAZY dog')).toHaveLength(RUN + 1)
    expect(bookRunsIn('Then The Quick—brown “fox” jumps, over: the LAZY dog.', digests)).toEqual([run])
    expect(bookRunsIn('the quick brown fox jumps over a lazy dog', digests)).toEqual([])
  })

  it('the ID guard finds a blocked 8-character token', () => {
    const digest = sha256('abcd1234')
    expect(findBlocked('see xabcd1234y here', [digest])).toEqual(['abcd1234'])
    expect(findBlocked('see abcd123 here', [digest])).toEqual([])
  })
})
