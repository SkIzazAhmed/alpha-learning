import { Suspense } from 'react'
import Loading from '@/components/Loading.jsx'
import { useTheme } from '@/themes/ThemeProvider.jsx'

export default function Home() {
  const theme = useTheme()
  const ThemeHome = theme.Home
  return (
    <Suspense fallback={<Loading />}>
      <ThemeHome />
    </Suspense>
  )
}
