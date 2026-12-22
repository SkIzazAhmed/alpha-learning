import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog.jsx'

// Asks which progress to keep when this device's guest play and the account both have some.
// It stays open until the player picks one.
export default function GuestChoice({ choice, onAnswer }) {
  const keep = useRef(null)
  return (
    <Dialog open={!!choice} onOpenChange={() => {}}>
      <DialogContent
        hideClose
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          keep.current?.focus()
        }}
        onEscapeKeyDown={(e) => e.preventDefault()} onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>You have progress on this device and in your account</DialogTitle>
          <DialogDescription>Pick the one to keep playing. The other is replaced by it.</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" className="min-h-11" onClick={() => onAnswer('device')}>
            Use this device's progress
          </Button>
          <Button ref={keep} className="min-h-11" onClick={() => onAnswer('account')}>
            Keep your account's progress
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
