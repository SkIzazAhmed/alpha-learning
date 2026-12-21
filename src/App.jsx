import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ProgressProvider, useProgress } from '@/progress/ProgressProvider.jsx'
import { ThemeProvider } from '@/themes/ThemeProvider.jsx'
import { getTheme } from '@/themes/index.js'
import PickLook from '@/routes/PickLook.jsx'
import Home from '@/routes/Home.jsx'
import Station from '@/routes/Station.jsx'
import Settings from '@/routes/Settings.jsx'
import RouteChange from '@/routes/RouteChange.jsx'

function LookGate({ children }) {
  const { state } = useProgress()
  const location = useLocation()
  if (!getTheme(state.theme)) {
    const from = location.pathname + location.search + location.hash
    return <Navigate to="/pick-a-look" replace state={{ from }} />
  }
  return children
}

export default function App({ storage }) {
  return (
    <ProgressProvider storage={storage}>
      <ThemeProvider>
        <RouteChange />
        <Routes>
          <Route path="/pick-a-look" element={<PickLook />} />
          <Route path="/" element={<LookGate><Home /></LookGate>} />
          <Route path="/station/:id" element={<LookGate><Station /></LookGate>} />
          <Route path="/settings" element={<LookGate><Settings /></LookGate>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ThemeProvider>
    </ProgressProvider>
  )
}
