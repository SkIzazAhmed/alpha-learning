import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button.jsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx'
import { useProgress } from '@/progress/ProgressProvider.jsx'

export default function Settings() {
  const { reset } = useProgress()
  const [open, setOpen] = useState(false)
  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link to="/" className="inline-flex min-h-11 items-center underline">
        Home
      </Link>
      <h1 className="text-2xl font-bold">Settings</h1>
      <p>
        <Link to="/pick-a-look" className="inline-flex min-h-11 items-center underline">
          Change look
        </Link>
      </p>
      <p>Your progress is saved in this browser only.</p>
      <Button variant="outline" className="min-h-11" onClick={() => setOpen(true)}>
        Reset progress
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Erase all your XP and answers?</DialogTitle>
            <DialogDescription>Your chosen look stays. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              className="min-h-11"
              onClick={() => {
                reset()
                setOpen(false)
              }}
            >
              Erase
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
