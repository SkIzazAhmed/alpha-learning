import { useEffect } from 'react'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { DEFAULT_THEME_COLOR, getTheme } from './index.js'

export function ThemeProvider({ children }) {
  const { state } = useProgress()
  const theme = getTheme(state.theme)
  const id = theme ? theme.id : null

  useEffect(() => {
    if (id) document.documentElement.dataset.look = id
    else delete document.documentElement.dataset.look
    if (id) getTheme(id).loadFonts()
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', id ? getTheme(id).color : DEFAULT_THEME_COLOR)
  }, [id])

  return children
}

export function useTheme() {
  const { state } = useProgress()
  return getTheme(state.theme)
}
