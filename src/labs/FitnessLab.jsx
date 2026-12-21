import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { fitness, checks } from '@/sim/fitness'
import { FITNESS_PRESETS, THRESHOLDS_NOTE } from '@/content/stations'
import { LabSlider, MadeUpNote } from './parts.jsx'

const CHALLENGE = FITNESS_PRESETS.find((p) => p.challenge)
const STEPS = { sharpe: 0.05, returns: 0.5, turnover: 1 }
const fromPreset = (p) => ({ sharpe: p.sharpe, returns: p.returns, turnover: p.turnover })

export default function FitnessLab({ onChallengeWon }) {
  const [v, setV] = useState(fromPreset(CHALLENGE))
  // The preset last loaded; the one-slider hint only makes sense from the failing alpha.
  const [base, setBase] = useState(CHALLENGE)
  const set = (key) => (value) => setV((cur) => ({ ...cur, [key]: value }))

  const f = fitness({ sharpe: v.sharpe, returns: v.returns / 100, turnover: v.turnover / 100 })
  const results = checks({ sharpe: v.sharpe, fitness: f, turnover: v.turnover / 100 })
  const allPass = results.every((c) => c.pass)
  const moved = ['sharpe', 'returns', 'turnover'].filter((k) => Math.abs(v[k] - CHALLENGE[k]) > STEPS[k] / 2).length
  const won = allPass && moved === 1

  const cb = useRef(onChallengeWon)
  cb.current = onChallengeWon
  useEffect(() => {
    if (won) cb.current?.()
  }, [won])

  const den = Math.max(v.turnover / 100, 0.125)
  const k = Math.sqrt(Math.abs(v.returns / 100) / den)

  return (
    <div>
      <MadeUpNote />
      <div className="flex flex-wrap gap-2 my-2">
        {FITNESS_PRESETS.map((p) => (
          <Button
            key={p.label}
            variant="outline"
            className="h-auto min-h-11 whitespace-normal text-left"
            onClick={() => { setV(fromPreset(p)); setBase(p) }}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <LabSlider label="Sharpe" display={v.sharpe.toFixed(2)} value={v.sharpe} onChange={set('sharpe')} min={0} max={4} step={0.05} />
      <LabSlider label="Returns" display={`${v.returns.toFixed(1)}%`} value={v.returns} onChange={set('returns')} min={0} max={30} step={0.5} />
      <LabSlider label="Turnover" display={`${v.turnover}%`} value={v.turnover} onChange={set('turnover')} min={1} max={100} step={1} />
      <p className="text-2xl font-bold" aria-live="polite">Fitness {f.toFixed(2)}</p>
      <p className="text-base">
        {`${v.sharpe.toFixed(2)} × √(${(v.returns / 100).toFixed(3)} ÷ ${den.toFixed(3)}) = ${v.sharpe.toFixed(2)} × ${k.toFixed(2)}${v.turnover < 12.5 ? ' (turnover is below the 12.5% floor)' : ''}`}
      </p>
      <ul className="my-2 space-y-1">
        {results.map((c) => (
          <li key={c.id} className="text-base">
            <b>{c.pass ? 'Pass' : 'Fail'}</b> <span>{c.label}</span>
          </li>
        ))}
      </ul>
      <p className="text-base">{THRESHOLDS_NOTE}</p>
      {allPass && moved > 1 && base === CHALLENGE && (
        <p className="text-base">It passes, but you moved more than one slider. Load the failing alpha again and try with just one.</p>
      )}
    </div>
  )
}
