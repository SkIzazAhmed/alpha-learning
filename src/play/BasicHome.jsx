import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { WORLDS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { todayGoal } from '@/progress/store.js'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Notices from './Notices.jsx'
import { chapterSpan, nextStep, worldStatus } from './levelView.js'
import { CARD, KICKER, PRIMARY_LINK } from './playerParts.jsx'

const capitalise = (text) => text[0].toUpperCase() + text.slice(1)
const ROW = `${CARD} flex min-h-16 items-center gap-3`

function worldLine(state, world) {
  if (!world.available) return 'Coming soon'
  const { passed, total, cleared } = worldStatus(state, world)
  return cleared ? 'Boss cleared' : `${passed} of ${total} level tests passed`
}

// The game's home in any look until that look has its own: notices, today's goal,
// where to continue, the five worlds, the shop and settings. Styled through theme tokens.
export default function BasicHome() {
  const { Shell } = useTheme()
  const { state } = useStore()
  const { done, goal, met } = todayGoal(state)
  const next = nextStep(state)
  const streak = state.days.streak

  return (
    <Shell title="AlphaLearn">
      <div className="flex flex-col gap-4">
        <Notices />
        <section aria-labelledby="goal-heading" className={CARD}>
          <h2 id="goal-heading" className="text-base font-extrabold">Today’s goal</h2>
          <p className="text-base">
            {met ? `Goal met: ${done} lessons today.` : `${done} of ${goal} lessons today.`}{' '}
            {`Streak: ${streak} ${streak === 1 ? 'day' : 'days'}.`}
          </p>
        </section>
        <Button asChild size="lg">
          <Link to={next.to} className={PRIMARY_LINK}>{next.label}</Link>
        </Button>
        <h2 className="text-xl font-extrabold [font-family:var(--font-heading,inherit)]">Your worlds</h2>
        <ul aria-label="Worlds" className="flex flex-col gap-2">
          {WORLDS.map((world) => {
            const body = (
              <>
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full border-2 border-current font-extrabold">
                  {world.id}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold">
                    <span className="sr-only">{`World ${world.id}: `}</span>
                    {world.name}
                  </span>
                  <span className={`block ${KICKER}`}>
                    {`${capitalise(chapterSpan(world))} · `}
                    <span>{worldLine(state, world)}</span>
                  </span>
                </span>
              </>
            )
            return (
              <li key={world.id}>
                {world.available ? (
                  <Link to={`/world/${world.id}`} className={`${ROW} hover:bg-muted`}>{body}</Link>
                ) : (
                  <div className={`${ROW} border-dashed`}>{body}</div>
                )}
              </li>
            )
          })}
        </ul>
        <Button asChild size="lg" variant="outline">
          <Link to="/shop" className="hover:!text-accent-foreground">Shop: streak freezes, hints, looks</Link>
        </Button>
        <Link to="/settings" className="flex min-h-11 items-center self-start text-base font-semibold underline">
          Settings
        </Link>
      </div>
    </Shell>
  )
}
