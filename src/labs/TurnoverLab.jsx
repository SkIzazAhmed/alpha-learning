import { useEffect, useMemo, useRef, useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SPEEDS, curveStats, bestDecay } from '@/sim/turnover'
import { useTurnoverCurves } from '@/sim/useTurnoverCurves'
import LineChart from './LineChart.jsx'
import { LabSlider, MadeUpNote, Stat } from './parts.jsx'

const X_LABELS = [{ x: 0, label: '1' }, { x: 9, label: '10' }, { x: 19, label: '20' }]

export default function TurnoverLab({ onChallengeWon }) {
  const [speed, setSpeed] = useState('medium')
  const [decay, setDecay] = useState(1)
  const [bps, setBps] = useState(5)
  const { curves, pending } = useTurnoverCurves(speed)

  const stats = useMemo(() => (curves ? curves.map((c) => curveStats(c, bps)) : null), [curves, bps])
  const best = useMemo(() => (curves ? bestDecay(curves, 5) : null), [curves])
  const here = stats?.[decay - 1]
  const won = Boolean(curves && !pending && speed === 'medium' && bps === 5 && Math.abs(decay - best) <= 1)

  const cb = useRef(onChallengeWon)
  cb.current = onChallengeWon
  useEffect(() => {
    if (won) cb.current?.()
  }, [won])

  return (
    <div>
      <MadeUpNote />
      <ToggleGroup type="single" value={speed} onValueChange={(s) => s && setSpeed(s)} aria-label="Signal speed" className="justify-start my-2" variant="outline">
        {SPEEDS.map((s) => (
          <ToggleGroupItem key={s.id} value={s.id}>{s.label}</ToggleGroupItem>
        ))}
      </ToggleGroup>
      <LabSlider label="Decay (days)" display={String(decay)} value={decay} onChange={setDecay} min={1} max={20} step={1} />
      <LabSlider label="Trading cost (bps)" display={`${bps} bps`} value={bps} onChange={setBps} min={0} max={30} step={1} />
      {!stats || pending ? (
        <p className="text-base" role="status">Running the simulation…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4 my-2">
            <Stat label="Turnover">{(here.turnover * 100).toFixed(0)}%</Stat>
            <Stat label="Sharpe before costs">{here.gross.toFixed(2)}</Stat>
            <Stat label="Sharpe after costs">{here.net.toFixed(2)}</Stat>
          </div>
          <LineChart
            ariaLabel="Sharpe before and after costs for each decay from 1 to 20 days"
            series={[
              { values: stats.map((s) => s.gross), label: 'Before costs', color: 'var(--chart-2)', dashed: true },
              { values: stats.map((s) => s.net), label: 'After costs', color: 'var(--chart-1)' },
            ]}
            marker={{ x: decay - 1 }}
            xLabels={X_LABELS}
          />
        </>
      )}
    </div>
  )
}
