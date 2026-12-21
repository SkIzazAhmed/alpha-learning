import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { stationById } from '@/content/stations.js'

export function titleFor(pathname) {
  if (pathname === '/pick-a-look') return 'Pick a look · Alpha Lab'
  if (pathname === '/settings') return 'Settings · Alpha Lab'
  const m = pathname.match(/^\/station\/([^/]+)\/?$/)
  const station = m ? stationById(decodeURIComponent(m[1])) : null
  return station ? `${station.name} · Alpha Lab` : 'Alpha Lab'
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
