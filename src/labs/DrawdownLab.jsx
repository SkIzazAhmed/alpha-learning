import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { simulatePnl, maxDrawdown, guessWins } from '@/sim/drawdown'
import { cumulative } from '@/sim/random'
import LineChart from './LineChart.jsx'
import { LabSlider, MadeUpNote, Stat, YEAR_TICKS } from './parts.jsx'

const newSeed = () => (Math.random() * 1e9) | 0

export default function DrawdownLab({ onChallengeWon }) {
  const [sharpe, setSharpe] = useState(2)
  const [guess, setGuess] = useState(8)
  const [seed, setSeed] = useState(newSeed)
  const [revealed, setRevealed] = useState(false)

  const pnl = useMemo(() => simulatePnl({ sharpe, seed }), [sharpe, seed])
  const dd = useMemo(() => maxDrawdown(pnl), [pnl])
  const cum = useMemo(() => cumulative(pnl).map((x) => x * 100), [pnl])

  const reveal = () => {
    setRevealed(true)
    if (guessWins(guess, dd.depth * 100)) onChallengeWon?.()
  }

  return (
    <div>
      <MadeUpNote />
      <LabSlider label="Alpha Sharpe" display={sharpe.toFixed(1)} value={sharpe} onChange={(v) => { setSharpe(v); setRevealed(false) }} min={0.5} max={4} step={0.1} />
      <LabSlider label="Your guess: worst drawdown" display={`${guess.toFixed(1)}%`} value={guess} onChange={(g) => { setGuess(g); setRevealed(false) }} min={0} max={30} step={0.5} />
      <div className="flex flex-wrap gap-2 my-2">
        <Button onClick={reveal}>Reveal</Button>
        <Button variant="outline" onClick={() => { setSeed(newSeed()); setRevealed(false) }}>New history</Button>
      </div>
      <div className="flex flex-wrap gap-4 my-2">
        <Stat label="Max drawdown">{revealed ? `${(dd.depth * 100).toFixed(1)}%` : '?'}</Stat>
        <Stat label="Lasted">{revealed ? `${dd.recovery - dd.peak} days${dd.open ? '+' : ''}` : '?'}</Stat>
        <Stat label="Yearly returns">{revealed ? `${(sharpe * 0.006 * Math.sqrt(252) * 100).toFixed(1)}%` : '?'}</Stat>
      </div>
      <LineChart
        ariaLabel="Three years of cumulative PnL"
        series={[{ values: cum, label: 'PnL', color: 'var(--chart-3)' }]}
        shade={revealed ? [{ from: dd.peak, to: dd.trough, opacity: 0.25 }, { from: dd.trough, to: dd.recovery, opacity: 0.1 }] : []}
        xLabels={YEAR_TICKS}
      />
    </div>
  )
}
