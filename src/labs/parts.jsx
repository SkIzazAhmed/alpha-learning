import { useId } from 'react'
import { Slider } from '@/components/ui/slider'

// Axis ticks for three years of daily data (252 trading days a year), at the start of each year.
export const YEAR_TICKS = [
  { x: 0, label: 'Year 1' },
  { x: 252, label: 'Year 2' },
  { x: 504, label: 'Year 3' },
]

export function MadeUpNote() {
  return <p className="text-base">Made-up data, for learning only.</p>
}

// A slider with a visible label and its current value, both tied to the thumb.
export function LabSlider({ label, display, value, onChange, min, max, step }) {
  const id = useId()
  return (
    <div className="my-2">
      <div className="flex justify-between gap-2 text-base">
        <span id={id}>{label}</span>
        <output className="font-semibold tabular-nums">{display}</output>
      </div>
      <Slider
        aria-labelledby={id}
        aria-valuetext={display}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
      />
    </div>
  )
}

export function Stat({ label, children }) {
  return (
    <div className="min-w-[8rem]">
      <div className="text-base">{label}</div>
      <b className="text-xl tabular-nums" aria-live="polite">{children}</b>
    </div>
  )
}
