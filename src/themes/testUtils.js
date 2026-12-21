import { expect } from 'vitest'

// Asserts every selector in a look's CSS starts with html[data-look='<lookId>'],
// so one look's styles can never leak into another. @font-face/@import/@keyframes
// blocks and comments are skipped; @media/@supports contents are checked.
export function expectScopedCss(cssText, lookId) {
  const prefix = `html[data-look='${lookId}']`
  const css = cssText.replace(/\/\*[\s\S]*?\*\//g, '')
  const bad = []
  let checked = 0
  let skipDepth = 0
  let depth = 0
  const skipAt = /^@(font-face|keyframes|-webkit-keyframes|import|charset)/
  const skipStack = []
  // Simple walk over "head {" and "}" tokens.
  const tokens = css.match(/[^{}]*\{|\}/g) || []
  for (const t of tokens) {
    if (t === '}') {
      depth--
      if (skipStack.length && skipStack[skipStack.length - 1] === depth) {
        skipStack.pop()
        skipDepth--
      }
      continue
    }
    const head = t.slice(0, -1).trim()
    if (head.startsWith('@')) {
      if (skipAt.test(head)) {
        skipStack.push(depth)
        skipDepth++
      }
    } else if (!skipDepth) {
      for (const sel of splitSelectors(head)) {
        checked++
        if (!sel.startsWith(prefix)) bad.push(sel)
      }
    }
    depth++
  }
  expect(checked).toBeGreaterThan(0)
  expect(bad).toEqual([])
}

// Split a selector list on top-level commas (commas inside :is(...) etc. stay).
function splitSelectors(head) {
  const out = []
  let level = 0
  let cur = ''
  for (const ch of head) {
    if (ch === '(' || ch === '[') level++
    if (ch === ')' || ch === ']') level--
    if (ch === ',' && level === 0) {
      out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}
