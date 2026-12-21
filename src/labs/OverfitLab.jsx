import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { casino } from '@/sim/overfit'
import { cumulative } from '@/sim/random'
import { useCasinoAverages } from '@/sim/useTurnoverCurves'
import LineChart from './LineChart.jsx'
import { LabSlider, MadeUpNote, Stat, YEAR_TICKS } from './parts.jsx'

const UNSEEN_FROM = 504

export default function OverfitLab({ onChallengeWon }) {
  const [n, setN] = useState(7)
  const [run, setRun] = useState(null) // { n, result }
  const [seen, setSeen] = useState({ lo: false, hi: false })
  // Averages are requested only for the last-run n, and not at all before the first run.
  const { averages, pending } = useCasinoAverages(run ? run.n : null)

  const won = seen.lo && seen.hi
  const cb = useRef(onChallengeWon)
  cb.current = onChallengeWon
  useEffect(() => {
    if (won) cb.current?.()
  }, [won])

  const onRun = () => {
    const result = casino(n, (Math.random() * 1e9) | 0)
    setRun({ n, result })
    setSeen((s) => ({ lo: s.lo || n <= 3, hi: s.hi || n >= 50 }))
  }

  return (
    <div>
      <MadeUpNote />
      <LabSlider label="Variations tested" display={String(n)} value={n} onChange={setN} min={1} max={200} step={1} />
      <Button onClick={onRun}>Run backtests</Button>
      <div className="flex flex-wrap gap-4 my-2">
        <Stat label="Best in-sample Sharpe (2 years)">{run ? run.result.inSample.toFixed(2) : '–'}</Stat>
        <Stat label="Same strategy, next year">{run ? run.result.outSample.toFixed(2) : '–'}</Stat>
      </div>
      {run && (
        <p className="text-base" aria-live="polite">
          {pending || !averages
            ? 'Averaging 40 repeats…'
            : `Over 40 repeats with ${run.n} variation${run.n > 1 ? 's' : ''}: the winner averaged Sharpe ${averages.inSample.toFixed(2)} in-sample and ${averages.outSample.toFixed(2)} the year after.`}
        </p>
      )}
      {run && (
        <LineChart
          ariaLabel="Cumulative PnL of the best-looking random strategy, with a line at day 504 marking Next year (unseen)"
          series={[{ values: cumulative(run.result.pnl).map((x) => x * 100), label: 'Best of ' + run.n, color: 'var(--chart-2)' }]}
          marker={{ x: UNSEEN_FROM, label: 'Next year (unseen)' }}
          shade={[{ from: UNSEEN_FROM, to: run.result.pnl.length - 1, color: 'var(--chart-text)', opacity: 0.08 }]}
          xLabels={YEAR_TICKS}
        />
      )}
    </div>
  )
}
