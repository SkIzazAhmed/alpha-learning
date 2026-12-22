import { lazy } from 'react'
import PickerTile from './PickerTile.jsx'
// Tokens load eagerly so the saved look paints with the first frame.
import './tokens.css'

// Screens load on demand, only for the chosen look.
const Home = lazy(() => import('./Home.jsx'))
const WorldView = lazy(() => import('./WorldView.jsx'))
const Shell = lazy(() => import('./Shell.jsx'))

// Fonts load on demand, only once this look is chosen. Latin subset only.
function loadFonts() {
  return Promise.all([
    import('@fontsource/rubik/latin-400.css'),
    import('@fontsource/rubik/latin-500.css'),
    import('@fontsource/rubik/latin-700.css'),
    import('@fontsource/rubik/latin-800.css'),
    import('@fontsource/rubik/latin-900.css'),
  ]).catch(() => {})
}

export default { Home, WorldView, Shell, PickerTile, loadFonts }
