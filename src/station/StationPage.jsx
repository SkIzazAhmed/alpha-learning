import { lazy, Suspense } from 'react'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { stationProgress } from '@/progress/progress.js'
import Challenge from './Challenge.jsx'
import Quiz from './Quiz.jsx'
import Loading from '@/components/Loading.jsx'

// Labs (and Recharts with them) load only when a station page opens.
export const LAB_LOADERS = {
  start: () => import('@/labs/BuildAlphaLab.jsx'),
  metrics: () => import('@/labs/FitnessLab.jsx'),
  turnover: () => import('@/labs/TurnoverLab.jsx'),
  overfitting: () => import('@/labs/OverfitLab.jsx'),
  drawdowns: () => import('@/labs/DrawdownLab.jsx'),
  diversity: () => import('@/labs/DiversityLab.jsx'),
}

export const LABS = Object.fromEntries(Object.entries(LAB_LOADERS).map(([id, load]) => [id, lazy(load)]))

export default function StationPage({ station, labs = LABS }) {
  const { state, award } = useProgress()
  const Lab = labs[station.id]
  return (
    <>
      <p>{station.idea}</p>
      {Lab && (
        <section aria-labelledby="lab-heading" className="station-lab">
          <h2 id="lab-heading">Try it</h2>
          <Suspense fallback={<Loading />}>
            <Lab onChallengeWon={() => award(station.id, 20)} />
          </Suspense>
        </section>
      )}
      <Challenge station={station} done={stationProgress(state, station).challengeDone} />
      <Quiz station={station} />
      <p>
        Read chapter {station.book.chapter}, page {station.book.page} of Finding Alphas.
      </p>
    </>
  )
}
