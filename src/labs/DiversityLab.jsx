import { useEffect, useRef, useState } from 'react'
import { combinedSharpe, POOL, correlation, portfolioSharpe, BEST_FOUR } from '@/sim/diversity'
import LineChart from './LineChart.jsx'
import { LabSlider, MadeUpNote } from './parts.jsx'

const NS = Array.from({ length: 30 }, (_, i) => i + 1)
const X_LABELS = [{ x: 0, label: '1' }, { x: 9, label: '10' }, { x: 19, label: '20' }, { x: 29, label: '30' }]

export default function DiversityLab({ onChallengeWon }) {
  const [n, setN] = useState(10)
  const [rho, setRho] = useState(0.7)
  const [s, setS] = useState(1.5)
  const [picked, setPicked] = useState([])

  const toggle = (i) =>
    setPicked((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : cur.length < 4 ? [...cur, i] : cur))

  const full = picked.length === 4
  const value = full ? portfolioSharpe(picked) : null
  const pct = full ? Math.floor((value / BEST_FOUR) * 100) : 0
  let maxCorr = 0
  picked.forEach((a, x) => picked.slice(x + 1).forEach((b) => { maxCorr = Math.max(maxCorr, correlation(a, b)) }))
  const won = full && pct >= 97

  const cb = useRef(onChallengeWon)
  cb.current = onChallengeWon
  useEffect(() => {
    if (won) cb.current?.()
  }, [won])

  return (
    <div>
      <MadeUpNote />
      <h3 className="text-lg font-semibold">Part one: how many alphas?</h3>
      <LabSlider label="Number of alphas" display={String(n)} value={n} onChange={setN} min={1} max={30} step={1} />
      <LabSlider label="Average correlation" display={rho.toFixed(2)} value={rho} onChange={setRho} min={0} max={0.9} step={0.05} />
      <LabSlider label="Sharpe of each" display={s.toFixed(1)} value={s} onChange={setS} min={0.5} max={3} step={0.1} />
      <div>
        <div className="text-base">Combined Sharpe</div>
        <b className="text-2xl tabular-nums" aria-live="polite">{combinedSharpe(n, rho, s).toFixed(2)}</b>
      </div>
      <LineChart
        ariaLabel="Combined Sharpe as alphas are added, with the uncorrelated case dashed"
        series={[
          { values: NS.map((k) => combinedSharpe(k, 0, s)), label: 'Uncorrelated', color: 'var(--chart-2)', dashed: true },
          { values: NS.map((k) => combinedSharpe(k, rho, s)), label: 'Your ρ', color: 'var(--chart-1)' },
        ]}
        marker={{ x: n - 1 }}
        xLabels={X_LABELS}
      />
      <h3 className="text-lg font-semibold mt-4">Part two: pick the best four</h3>
      <div className="flex flex-wrap gap-2 my-2" role="group" aria-label="Alpha pool">
        {POOL.map((p, i) => (
          <button
            key={p.name}
            type="button"
            aria-pressed={picked.includes(i)}
            onClick={() => toggle(i)}
            className="min-h-11 rounded-md border border-input px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {`${p.name} · Sharpe ${p.sharpe}`}
          </button>
        ))}
      </div>
      <div>
        <div className="text-base">Portfolio Sharpe</div>
        <b className="text-2xl tabular-nums" aria-live="polite">{full ? value.toFixed(2) : '–'}</b>
      </div>
      <p className="text-base">
        {full
          ? `${pct}% of the best possible four. Highest pairwise correlation in your set: ${maxCorr.toFixed(2)}${Number(maxCorr.toFixed(2)) >= 0.7 ? ' (BRAIN would flag this pair)' : ''}.`
          : `Picked ${picked.length} of 4.`}
      </p>
    </div>
  )
}
