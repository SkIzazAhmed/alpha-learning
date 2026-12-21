import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button.jsx'
import { useProgress } from '@/progress/ProgressProvider.jsx'
import { THEMES, getTheme } from '@/themes/index.js'

export default function PickLook() {
  const { state, setTheme } = useProgress()
  const navigate = useNavigate()
  const location = useLocation()
  const [picked, setPicked] = useState(getTheme(state.theme)?.id ?? null)
  const chosen = THEMES.find((t) => t.id === picked) ?? null

  function confirm() {
    if (!chosen) return
    setTheme(chosen.id)
    navigate(location.state?.from || '/', { replace: true })
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">Pick a look</h1>
      <p>Same lessons, different style. You can switch any time in Settings.</p>
      <div role="radiogroup" aria-label="Looks" className="grid grid-cols-2 gap-3">
        {THEMES.map((t) => {
          const { PickerTile } = getTheme(t.id)
          const selected = t.id === picked
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-label={t.name}
              aria-checked={selected}
              onClick={() => setPicked(t.id)}
              className={
                'flex min-h-11 min-w-0 flex-col items-start gap-2 overflow-hidden rounded-lg border-2 p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ' +
                (selected ? 'border-current' : 'border-transparent bg-black/5')
              }
            >
              <PickerTile selected={selected} />
              <span className="font-semibold">{t.name}</span>
            </button>
          )
        })}
      </div>
      <Button className="min-h-11 w-full" disabled={!chosen} onClick={confirm}>
        {chosen ? `Use ${chosen.name}` : 'Choose a look'}
      </Button>
    </main>
  )
}
