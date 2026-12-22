import scope from './scope/index.js'
import notebook from './notebook/index.js'
import market from './market/index.js'
import stickers from './stickers/index.js'

// color: the browser bar colour (meta theme-color) for each look.
export const THEMES = [
  { id: 'scope', name: 'Signal scope', color: '#12142b' },
  { id: 'notebook', name: 'Lab notebook', color: '#ffffff' },
  { id: 'market', name: 'Market page', color: '#fde8da' },
  { id: 'stickers', name: 'Sticker album', color: '#d62839' },
]

// The starting look: free, owned by everyone, and used when a saved look is unknown.
export const DEFAULT_THEME = 'notebook'

const IMPLEMENTATIONS = { scope, notebook, market, stickers }

// Returns {id, name, color, Home, WorldView, Shell, PickerTile, loadFonts} or null for unknown ids.
export function getTheme(id) {
  const meta = THEMES.find((t) => t.id === id)
  if (!meta) return null
  return { ...meta, ...IMPLEMENTATIONS[id] }
}
