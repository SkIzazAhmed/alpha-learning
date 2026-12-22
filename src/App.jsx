import { Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider } from '@/progress/StoreProvider.jsx'
import { ThemeProvider } from '@/themes/ThemeProvider.jsx'
import Home from '@/routes/Home.jsx'
import World from '@/routes/World.jsx'
import Level from '@/routes/Level.jsx'
import Lesson from '@/routes/Lesson.jsx'
import Call from '@/routes/Call.jsx'
import Test from '@/routes/Test.jsx'
import Boss from '@/routes/Boss.jsx'
import Shop from '@/routes/Shop.jsx'
import Settings from '@/routes/Settings.jsx'
import RouteChange from '@/routes/RouteChange.jsx'

export default function App({ storage, now }) {
  return (
    <StoreProvider storage={storage} now={now}>
      <ThemeProvider>
        <RouteChange />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/world/:id" element={<World />} />
          <Route path="/world/:id/boss" element={<Boss />} />
          <Route path="/level/:id" element={<Level />} />
          <Route path="/level/:id/test" element={<Test />} />
          <Route path="/level/:id/call/:n" element={<Call />} />
          <Route path="/lesson/:id" element={<Lesson />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ThemeProvider>
    </StoreProvider>
  )
}
