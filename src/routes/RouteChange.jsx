import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { LEVELS, levelById, worldById } from '@/content/worlds/index.js'

const APP = 'AlphaLearn'
const LESSONS = new Map(LEVELS.flatMap((level) => level.lessons.map((lesson) => [lesson.id, lesson])))

// A path part decoded, or as typed when its % escapes are malformed (such ids match nothing).
function decodePart(part) {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

// The page title for a path; unknown ids fall back to the app name (they redirect home).
export function titleFor(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const parts = path.split('/').slice(1).map(decodePart)
  const named = (name) => `${name} · ${APP}`
  if (path === '/shop') return named('Shop')
  if (path === '/settings') return named('Settings')
  if (path === '/admin') return named('Admin')
  const [section, id, sub, n] = parts
  if (section === 'world') {
    const world = /^\d+$/.test(id ?? '') ? worldById(Number(id)) : undefined
    if (world && parts.length === 2) return named(`World ${world.id}: ${world.name}`)
    if (world && parts.length === 3 && sub === 'boss') return named(`Boss round · World ${world.id}`)
  }
  if (section === 'level') {
    const level = levelById(id)
    if (level && parts.length === 2) return named(`Chapter ${level.chapter}: ${level.title}`)
    if (level && parts.length === 3 && sub === 'test') return named(`Level test · Chapter ${level.chapter}`)
    if (level && parts.length === 4 && sub === 'call' && level.calls[Number(n) - 1]) {
      return named(`Trade call ${Number(n)} · Chapter ${level.chapter}`)
    }
  }
  if (section === 'lesson' && parts.length === 2 && LESSONS.has(id)) return named(LESSONS.get(id).title)
  return APP
}

// Focuses the page's h1, waiting for it if the page is still loading.
// Returns a cleanup function.
function focusHeading() {
  const tryFocus = () => {
    const h1 = document.querySelector('h1')
    if (!h1) return false
    if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1')
    h1.focus({ preventScroll: true })
    return true
  }
  if (tryFocus() || typeof MutationObserver === 'undefined') return () => {}
  const observer = new MutationObserver(() => {
    if (tryFocus()) observer.disconnect()
  })
  observer.observe(document.body, { childList: true, subtree: true })
  const timer = setTimeout(() => observer.disconnect(), 10000)
  return () => {
    observer.disconnect()
    clearTimeout(timer)
  }
}

// On every page change: set the title, and once the person has used the page,
// scroll to the top and move focus to the new page's heading. Redirects during
// the first load (before any click or key press) leave focus and scroll alone.
export default function RouteChange() {
  const { pathname } = useLocation()
  const shown = useRef(pathname)
  const used = useRef(false)

  useEffect(() => {
    const mark = () => {
      used.current = true
    }
    const events = ['pointerdown', 'keydown', 'click']
    events.forEach((e) => document.addEventListener(e, mark, true))
    return () => events.forEach((e) => document.removeEventListener(e, mark, true))
  }, [])

  useEffect(() => {
    document.title = titleFor(pathname)
    if (shown.current === pathname) return undefined
    shown.current = pathname
    if (!used.current) return undefined
    window.scrollTo(0, 0)
    return focusHeading()
  }, [pathname])

  return null
}
