import { Suspense } from 'react'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { stationProgress } from '@/progress/progress.js'
import Challenge from './Challenge.jsx'
import Quiz from './Quiz.jsx'
import Loading from '@/components/Loading.jsx'
import { LAB_LOADERS as SHARED_LOADERS, LABS as SHARED_LABS } from '@/labs/index.js'

// Which shared lab each station shows.
const STATION_LAB = {
  start: 'build-alpha',
  metrics: 'fitness',
  turnover: 'turnover',
  overfitting: 'overfit',
  drawdowns: 'drawdown',
  diversity: 'diversity',
}
const byStation = (byLab) => Object.fromEntries(Object.entries(STATION_LAB).map(([station, lab]) => [station, byLab[lab]]))

export const LAB_LOADERS = byStation(SHARED_LOADERS)
export const LABS = byStation(SHARED_LABS)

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
