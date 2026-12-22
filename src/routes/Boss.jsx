import { Navigate, useParams } from 'react-router-dom'
import { bossByWorld } from '@/content/worlds/index.js'
import TestPlayer from '@/play/TestPlayer.jsx'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'
import { worldFromParam } from './World.jsx'

// A world without a playable boss (not available yet) goes to its world page.
export default function Boss() {
  const { id } = useParams()
  const { Shell } = useTheme()
  const world = worldFromParam(id)
  if (!world) return <Navigate to="/" replace />
  if (!world.available || !bossByWorld(world.id)) return <Navigate to={`/world/${world.id}`} replace />
  return (
    <Page>
      <Shell>
        <TestPlayer kind="boss" id={world.id} />
      </Shell>
    </Page>
  )
}
