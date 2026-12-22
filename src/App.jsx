import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AccountProvider, useAccount } from '@/sync/AccountProvider.jsx'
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
import Page from '@/routes/Page.jsx'

// Loaded on demand: its charts library is large, and only admins open it.
const Admin = lazy(() => import('@/routes/Admin.jsx'))

// remote: the accounts backend; left out, it comes from the build's settings (none: R1, no sign-in).
export default function App({ storage, now, remote }) {
  return (
    <AccountProvider storage={storage} now={now} remote={remote}>
      <ThemeProvider>
        <RouteChange />
        <AppRoutes />
      </ThemeProvider>
    </AccountProvider>
  )
}

// With accounts off there is no /admin, so it goes home like any unknown path, as in R1.
function AppRoutes() {
  const { mode } = useAccount()
  return (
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
      {mode !== 'off' && <Route path="/admin" element={<Page><Admin /></Page>} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
