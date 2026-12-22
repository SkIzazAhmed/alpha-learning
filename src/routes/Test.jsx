import { Navigate, useParams } from 'react-router-dom'
import { levelById } from '@/content/worlds/index.js'
import TestPlayer from '@/play/TestPlayer.jsx'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

export default function Test() {
  const { id } = useParams()
  const { Shell } = useTheme()
  if (!levelById(id)) return <Navigate to="/" replace />
  return (
    <Page>
      <Shell>
        <TestPlayer kind="level" id={id} />
      </Shell>
    </Page>
  )
}
