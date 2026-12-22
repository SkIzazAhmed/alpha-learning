import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

export default function Home() {
  const { Home: LookHome } = useTheme()
  return (
    <Page>
      <LookHome />
    </Page>
  )
}
