import { Suspense } from 'react'
import { useParams } from 'react-router-dom'
import Loading from '@/components/Loading.jsx'
import { STATIONS, stationById } from '@/content/stations.js'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import StationPage from '@/station/StationPage.jsx'
import NotFound from './NotFound.jsx'

export default function Station() {
  const { id } = useParams()
  const theme = useTheme()
  const station = stationById(id)
  if (!station) return <NotFound id={id} />
  const i = STATIONS.findIndex((s) => s.id === station.id)
  const prev = STATIONS[i - 1] ?? null
  const next = STATIONS[i + 1] ?? null
  const Shell = theme.StationShell
  return (
    <Suspense fallback={<Loading />}>
      <Shell station={station} prev={prev} next={next}>
        <StationPage station={station} />
      </Shell>
    </Suspense>
  )
}
