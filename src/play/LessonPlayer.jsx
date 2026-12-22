import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { LEVELS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { fund, levelStatus, todayGoal } from '@/progress/store.js'
import { LABS } from '@/labs/index.js'
import FundCounter from './FundCounter.jsx'
import Mcq from './activities/Mcq.jsx'
import OrderPuzzle from './activities/OrderPuzzle.jsx'
import MatchPuzzle from './activities/MatchPuzzle.jsx'
import SimTask from './activities/SimTask.jsx'
import { formatMoney } from './format.js'

const ACTIVITIES = { mcq: Mcq, order: OrderPuzzle, match: MatchPuzzle, sim: SimTask }
const headingOf = (activity) => activity.q ?? activity.prompt ?? activity.task

// The looks colour every link, so button-styled links must force their text colour.
const PRIMARY_LINK = '!text-primary-foreground'
const CARD = 'rounded-md border-2 border-border bg-background p-3'
const HEADING = 'text-2xl font-extrabold leading-tight [font-family:var(--font-heading,inherit)]'

const levelOf = (lessonId) => LEVELS.find((level) => level.lessons.some((lesson) => lesson.id === lessonId))

function lockedMessage(level) {
  const previous = LEVELS[LEVELS.indexOf(level) - 1]
  const after = previous.world === level.world ? previous.title : `the World ${previous.world} boss`
  return `Earning opens after ${after}. Replay this lesson then to get paid.`
}

function Done({ lesson, result, level, closeTo, nextTo, headingRef }) {
  const { state } = useStore()
  const { done, goal, met } = todayGoal(state)
  let note = ''
  if (!result.canEarn) note = lockedMessage(level)
  else if (result.paid === 0) note = 'Already paid for this lesson.'

  return (
    <div className="flex flex-col gap-4">
      <h1 ref={headingRef} tabIndex={-1} className={HEADING}>Lesson done</h1>
      <div className="grid grid-cols-2 gap-3">
        <div className={CARD}>
          <p className="text-base text-muted-foreground">Paid to your fund</p>
          <p className="text-3xl font-extrabold">{result.paid ? `+${formatMoney(result.paid)}` : '$0'}</p>
        </div>
        <div className={CARD}>
          <p className="text-base text-muted-foreground">Streak</p>
          <p className="text-3xl font-extrabold">{state.days.streak}</p>
        </div>
      </div>
      {note && <p className="text-base">{note}</p>}
      <div className="flex flex-col gap-2">
        <h2 className="text-base font-extrabold">Today’s goal</h2>
        <div className="flex gap-2" aria-hidden="true">
          {Array.from({ length: goal }, (_, i) => (
            <span key={i} className={`h-3 flex-1 rounded-full ${i < done ? 'bg-primary' : 'bg-muted'}`} />
          ))}
        </div>
        <p className="text-base">
          {met ? `Goal met: ${done} lessons today.` : `${done} of ${goal} lessons today.`} Fund now {formatMoney(fund(state))}.
        </p>
      </div>
      <div className={`${CARD} bg-muted`}>
        <h2 className="text-base font-extrabold">Remember this</h2>
        <p className="text-base">{lesson.remember}</p>
      </div>
      {nextTo && (
        <Button asChild size="lg">
          <Link to={nextTo} className={PRIMARY_LINK}>Next lesson</Link>
        </Button>
      )}
      <Button asChild size="lg" variant="outline">
        <Link to={closeTo} className="hover:!text-accent-foreground">Back to the map</Link>
      </Button>
    </div>
  )
}

function Lesson({ lesson, closeTo, nextTo, labs }) {
  const { store } = useStore()
  const level = levelOf(lesson.id)
  const count = lesson.activities.length
  const [step, setStep] = useState(-1) // -1 notes, 0..count-1 activities, count done
  const [solved, setSolved] = useState(false)
  const [result, setResult] = useState(null)
  const headingRef = useRef(null)
  const nextRef = useRef(null)
  const shownStep = useRef(step)

  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    headingRef.current?.focus()
  }, [step])

  // A puzzle's last button disappears when tapped; keep keyboard users on the page.
  useEffect(() => {
    if (solved && document.activeElement === document.body) nextRef.current?.focus()
  }, [solved])

  function finish() {
    const before = new Set(store.get().ledger.map((entry) => entry.id))
    const { canEarn } = levelStatus(store.get(), level.id)
    store.completeLesson(lesson.id)
    const ids = [`lesson:${lesson.id}`, `puzzle:${lesson.id}`]
    const paid = store
      .get()
      .ledger.filter((entry) => ids.includes(entry.id) && !before.has(entry.id))
      .reduce((sum, entry) => sum + entry.amount, 0)
    setResult({ canEarn, paid })
  }

  function advance() {
    if (step === count - 1) finish()
    setSolved(false)
    setStep(step + 1)
  }

  function onSolved() {
    store.completeActivity(lesson.id, step)
    setSolved(true)
  }

  const activity = lesson.activities[step]
  const Activity = activity && ACTIVITIES[activity.type]
  const number = level.lessons.findIndex((l) => l.id === lesson.id) + 1
  const progress = step + 1

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <div className="flex items-center gap-3">
        <Link to={closeTo} aria-label="Close lesson" className="flex h-11 w-11 flex-none items-center justify-center text-2xl">
          <span aria-hidden="true">✕</span>
        </Link>
        <div
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={count + 1}
          aria-valuenow={progress}
          className="h-3 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full bg-primary" style={{ width: `${(progress / (count + 1)) * 100}%` }} />
        </div>
        <FundCounter />
      </div>
      {step < count && (
        <p className="text-base font-semibold text-muted-foreground">
          {level.title}, lesson {number} of {level.lessons.length}
        </p>
      )}

      {step === -1 && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className={HEADING}>{lesson.title}</h1>
          {lesson.notes.map((note) => (
            <p key={note} className="text-base">{note}</p>
          ))}
          <div className={CARD}>
            <h2 className="text-base font-extrabold">Example</h2>
            <p className="text-base">{lesson.example}</p>
          </div>
          <div className={`${CARD} bg-muted`}>
            <h2 className="text-base font-extrabold">Line to remember</h2>
            <p className="text-base">{lesson.remember}</p>
          </div>
          <Button size="lg" onClick={advance}>Got it, quiz me</Button>
        </>
      )}

      {activity && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="text-xl font-extrabold leading-snug">{headingOf(activity)}</h1>
          <Activity key={step} activity={activity} seed={`${lesson.id}:${step}`} labs={labs} onSolved={onSolved} />
          {solved && (
            <Button ref={nextRef} size="lg" onClick={advance}>
              {step === count - 1 ? 'Finish lesson' : 'Continue'}
            </Button>
          )}
        </>
      )}

      {step === count && result && (
        <Done lesson={lesson} result={result} level={level} closeTo={closeTo} nextTo={nextTo} headingRef={headingRef} />
      )}
    </div>
  )
}

// One lesson from notes to the lesson-done view. lesson: a lesson from the content;
// closeTo / nextTo: routes for leaving and for the following lesson (omit nextTo on the last).
export default function LessonPlayer({ lesson, closeTo = '/', nextTo, labs = LABS }) {
  return <Lesson key={lesson.id} lesson={lesson} closeTo={closeTo} nextTo={nextTo} labs={labs} />
}
