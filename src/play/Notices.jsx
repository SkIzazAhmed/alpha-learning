import { Button } from '@/components/ui/button'
import { useStore } from '@/progress/StoreProvider.jsx'
import { CARD } from './playerParts.jsx'

export const HONESTY_NOTE = 'Nothing here is a prize: copying answers only skips the learning.'

// Home's notices: what settle() charged or froze while away (until dismissed), and the
// honesty note until the first day is played. Every look's Home renders this.
export default function Notices() {
  const { state, store } = useStore()
  const open = state.notices.filter((n) => !n.dismissed)
  const firstVisit = !state.days.firstDay
  if (!open.length && !firstVisit) return null
  return (
    <ul aria-label="Notices" className="flex flex-col gap-2">
      {firstVisit && (
        <li className={`${CARD} text-base`}>{HONESTY_NOTE}</li>
      )}
      {open.map((n) => (
        <li key={n.id} className={`${CARD} flex items-center justify-between gap-3 text-base`}>
          <span>{n.text}</span>
          <Button variant="outline" className="min-h-11 flex-none" onClick={() => store.dismissNotice(n.id)}>
            Dismiss
          </Button>
        </li>
      ))}
    </ul>
  )
}
