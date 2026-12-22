import { lazy } from 'react'
import PickerTile from './PickerTile.jsx'
// Tokens load eagerly so the saved look paints with the first frame.
import './tokens.css'

// Screens load on demand, only for the chosen look. Home and WorldView are the shared
// basic screens until this look gets its own.
const Home = lazy(() => import('@/play/BasicHome.jsx'))
const WorldView = lazy(() => import('@/play/BasicWorld.jsx'))
const Shell = lazy(() => import('./Shell.jsx'))

// Fonts load on demand, only once this look is chosen. Latin subset only.
function loadFonts() {
  return Promise.all([
    import('@fontsource/chakra-petch/latin-500.css'),
    import('@fontsource/chakra-petch/latin-600.css'),
    import('@fontsource/chakra-petch/latin-700.css'),
    import('@fontsource/ibm-plex-sans/latin-400.css'),
    import('@fontsource/ibm-plex-sans/latin-500.css'),
    import('@fontsource/ibm-plex-sans/latin-600.css'),
  ]).catch(() => {})
}

export default { Home, WorldView, Shell, PickerTile, loadFonts }
