import { useEffect } from 'react'
import { useStore } from '@/progress/StoreProvider.jsx'
import { DEFAULT_THEME, getTheme } from './index.js'

// The look in use: the saved one, or the notebook when the saved id is unknown.
const lookOf = (state) => getTheme(state.theme) ?? getTheme(DEFAULT_THEME)

export function ThemeProvider({ children }) {
  const { state } = useStore()
  const theme = lookOf(state)

  useEffect(() => {
    document.documentElement.dataset.look = theme.id
    theme.loadFonts()
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme.color)
  }, [theme.id])

  return children
}

export function useTheme() {
  const { state } = useStore()
  return lookOf(state)
}
