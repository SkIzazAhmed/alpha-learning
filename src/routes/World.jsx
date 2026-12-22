import { Navigate, useParams } from 'react-router-dom'
import { worldById } from '@/content/worlds/index.js'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

// A world id from the address: whole numbers only.
export const worldFromParam = (id) => (/^\d+$/.test(id ?? '') ? worldById(Number(id)) : undefined)

export default function World() {
  const { id } = useParams()
  const { WorldView } = useTheme()
  const world = worldFromParam(id)
  if (!world) return <Navigate to="/" replace />
  return (
    <Page>
      <WorldView world={world} />
    </Page>
  )
}
