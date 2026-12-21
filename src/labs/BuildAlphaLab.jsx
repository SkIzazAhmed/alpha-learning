import { useEffect, useRef, useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { BUILD_PARTS, assemble } from '@/content/stations'
import { MadeUpNote } from './parts.jsx'

const GROUPS = [
  ['field', 'Data field'],
  ['timeSeries', 'Time-series step'],
  ['crossSection', 'Cross-sectional step'],
  ['neutralize', 'Neutralize by'],
]

export default function BuildAlphaLab({ onChallengeWon }) {
  const [choice, setChoice] = useState({})
  const expr = assemble(choice)

  const cb = useRef(onChallengeWon)
  cb.current = onChallengeWon
  useEffect(() => {
    if (expr) cb.current?.()
  }, [expr])

  return (
    <div>
      <MadeUpNote />
      {GROUPS.map(([key, label]) => {
        const chosen = BUILD_PARTS[key].find((p) => p.id === choice[key])
        return (
          <div key={key} className="my-3">
            <ToggleGroup
              type="single"
              variant="outline"
              aria-label={label}
              value={choice[key] ?? ''}
              onValueChange={(id) => id && setChoice((c) => ({ ...c, [key]: id }))}
              className="flex-wrap justify-start"
            >
              {BUILD_PARTS[key].map((p) => (
                <ToggleGroupItem key={p.id} value={p.id}>{p.label}</ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="text-base">{chosen ? chosen.explain : `Choose: ${label}`}</p>
          </div>
        )
      })}
      {expr ? (
        <code className="block overflow-x-auto rounded-md bg-muted p-3 text-base">{expr}</code>
      ) : (
        <p className="text-base">Pick one of each to see your alpha.</p>
      )}
    </div>
  )
}
