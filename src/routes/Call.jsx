import { Navigate, useParams } from 'react-router-dom'
import { levelById } from '@/content/worlds/index.js'
import CallPlayer from '@/play/CallPlayer.jsx'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

export default function Call() {
  const { id, n } = useParams()
  const { Shell } = useTheme()
  const level = levelById(id)
  const number = /^\d+$/.test(n) ? Number(n) : 0
  if (!level?.calls[number - 1]) return <Navigate to="/" replace />
  return (
    <Page>
      <Shell>
        <CallPlayer levelId={id} n={number} />
      </Shell>
    </Page>
  )
}
