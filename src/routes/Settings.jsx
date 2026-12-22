import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx'
import { useStore } from '@/progress/StoreProvider.jsx'
import { THEMES, getTheme } from '@/themes/index.js'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

const H2 = 'text-xl font-extrabold [font-family:var(--font-heading,inherit)]'

// Switch among owned looks, sound on or off, and reset.
export default function Settings() {
  const { Shell, id: current } = useTheme()
  const { state, store } = useStore()
  const [open, setOpen] = useState(false)
  const owned = THEMES.filter((t) => state.looks[t.id])

  return (
    <Page>
      <Shell title="Settings" back={{ to: '/', label: 'Home' }}>
        <div className="flex flex-col gap-5">
          <section aria-labelledby="looks-heading" className="flex flex-col gap-2">
            <h2 id="looks-heading" className={H2}>Look</h2>
            <div role="radiogroup" aria-label="Looks" className="grid grid-cols-2 gap-3">
              {owned.map((t) => {
                const { PickerTile } = getTheme(t.id)
                const selected = t.id === current
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-label={t.name}
                    aria-checked={selected}
                    onClick={() => store.setTheme(t.id)}
                    className={
                      'flex min-h-11 min-w-0 flex-col items-start gap-2 overflow-hidden rounded-lg border-2 p-3 text-left ' +
                      (selected ? 'border-current' : 'border-transparent bg-muted')
                    }
                  >
                    <PickerTile selected={selected} />
                    <span className="font-semibold">{t.name}</span>
                  </button>
                )
              })}
            </div>
            <p className="text-base">
              <Link to="/shop" className="inline-flex min-h-11 items-center underline">
                More looks are in the shop
              </Link>
            </p>
          </section>

          <section aria-labelledby="sound-heading" className="flex flex-col gap-2">
            <h2 id="sound-heading" className={H2}>Sound</h2>
            <div className="flex items-center justify-between gap-3">
              <span id="sound-label" className="text-base">Sound</span>
              <Button
                variant="outline"
                role="switch"
                aria-checked={state.sound}
                aria-labelledby="sound-label"
                className="min-h-11 min-w-20"
                onClick={() => store.setSound(!state.sound)}
              >
                {state.sound ? 'On' : 'Off'}
              </Button>
            </div>
          </section>

          <section aria-labelledby="reset-heading" className="flex flex-col gap-2">
            <h2 id="reset-heading" className={H2}>Progress</h2>
            <p className="text-base">Progress is saved in this browser only.</p>
            <Button variant="outline" className="min-h-11 self-start" onClick={() => setOpen(true)}>
              Reset progress
            </Button>
          </section>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Erase your fund and progress?</DialogTitle>
                <DialogDescription>
                  Your fund goes back to the start and every lesson, call and test is cleared. Your looks and settings stay. This cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  className="min-h-11"
                  onClick={() => {
                    store.reset()
                    setOpen(false)
                  }}
                >
                  Erase
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Shell>
    </Page>
  )
}
