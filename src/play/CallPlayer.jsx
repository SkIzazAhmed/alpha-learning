import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { levelById } from '@/content/worlds/index.js'
import { makeCall } from '@/game/calls.js'
import { payout } from '@/game/money.js'
import { hintsAt } from '@/game/tests.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { levelStatus } from '@/progress/store.js'
import { formatMoney } from './format.js'
import { useClock, formatClock } from './useClock.js'
import { Announcer, PlayerHeader, partsLockReason, BAD, CARD, GOOD, HEADING, KICKER } from './playerParts.jsx'

const signed = (amount) => (amount < 0 ? `−${formatMoney(-amount)}` : `+${formatMoney(amount)}`)
const CALL_BUTTON = 'min-h-16 rounded-md text-lg font-extrabold focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ring'

function Facts({ call, template }) {
  return (
    <div className={`${CARD} flex flex-col gap-3`}>
      <p className="text-base">{template.setup}</p>
      <ul aria-label="Facts" className="grid grid-cols-2 gap-3">
        {call.facts.map((f) => (
          <li key={f.k}>
            <span className="block text-base text-muted-foreground">{f.k}</span>
            <span className="block break-words text-xl font-extrabold">{f.v}</span>
          </li>
        ))}
      </ul>
      <p className="text-base font-extrabold">{template.ask}</p>
    </div>
  )
}

// The open question: facts, reward line, clock, timed hints and the two answer buttons.
function Ask({ call, template, world, startedAt, now, practice, onAnswer, announce }) {
  const seconds = useClock(startedAt, now)
  const hints = hintsAt(seconds)
  const win = payout('callRight', world, { hints })
  const loss = payout('callWrong', world)
  const shownHints = useRef(hints)

  useEffect(() => {
    if (hints <= shownHints.current) return
    shownHints.current = hints
    announce(practice ? `Hint ${hints} is open.` : `Hint ${hints} is open. A right call now pays ${signed(win)}.`)
  }, [hints, practice, win, announce])

  return (
    <>
      <Facts call={call} template={template} />
      <div className="flex items-center justify-between gap-3">
        {practice ? (
          <p className="text-base">Practice: no money either way.</p>
        ) : (
          <p className="text-base">
            Right call: <b className={GOOD}>{signed(win)}</b>. Wrong: <b className={BAD}>{signed(loss)}</b>.
          </p>
        )}
        <span role="timer" aria-label={`${seconds} seconds on this call`} className="flex-none text-base font-extrabold">
          <span aria-hidden="true">⏱ </span>
          {formatClock(seconds)}
        </span>
      </div>
      {hints > 0 && (
        <div className="flex flex-col gap-1 rounded-md border-2 border-dashed border-border bg-muted p-3">
          <p className="text-base">
            <b>Hint 1:</b> {template.h1}
          </p>
          {hints > 1 && (
            <p className="text-base">
              <b>Hint 2:</b> {template.h2}
            </p>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => onAnswer(true)} className={`${CALL_BUTTON} bg-[color:var(--good,#14693f)] text-[color:var(--on-good,#ffffff)]`}>
          Profit
        </button>
        <button type="button" onClick={() => onAnswer(false)} className={`${CALL_BUTTON} bg-[color:var(--bad,#b3202a)] text-[color:var(--on-bad,#ffffff)]`}>
          Loss
        </button>
      </div>
    </>
  )
}

function Result({ title, amount, right, working, note }) {
  const tone = right ? GOOD : BAD
  return (
    <>
      <div className={`flex items-baseline justify-between gap-3 rounded-md border-2 border-current bg-background p-3 ${tone}`}>
        <span className="text-lg font-extrabold">{title}</span>
        {amount !== undefined && <span className="text-2xl font-extrabold">{signed(amount)}</span>}
      </div>
      <p data-working="" className="text-base">{working}</p>
      {note && <p className="text-base text-muted-foreground">{note}</p>}
    </>
  )
}

function Call({ levelId, n, closeTo }) {
  const { state, store } = useStore()
  const now = store.now
  const level = levelById(levelId)
  const template = level.calls[n - 1]
  const key = `${levelId}:${n}`
  const open = levelStatus(state, levelId).calls
  const record = state.calls[key]
  const [practice, setPractice] = useState(null) // { seed, startedAt, result? }
  const [message, setMessage] = useState('')
  const practiceCount = useRef(0)
  const headingRef = useRef(null)

  // First display saves the seed and start time, so a reload shows the same numbers.
  useEffect(() => {
    if (open) store.viewCall(levelId, n)
  }, [open, store, levelId, n])

  const seed = record?.seed
  const practiceSeed = practice?.seed
  const call = useMemo(() => seed && makeCall(template, seed), [template, seed])
  const practiceCall = useMemo(() => practiceSeed && makeCall(template, practiceSeed), [template, practiceSeed])

  function answerFinal(profit) {
    const r = store.answerCall(levelId, n, profit)
    if (!r) return
    setMessage(`${r.right ? 'Good call' : 'Wrong call'}: ${signed(r.amount)}. ${r.call.working}`)
    headingRef.current?.focus()
  }

  function startPractice() {
    practiceCount.current += 1
    setPractice({ seed: `${key}:practice:${now()}:${practiceCount.current}`, startedAt: now() })
    setMessage('Practice round with new numbers.')
    headingRef.current?.focus()
  }

  function answerPractice(profit) {
    const r = store.answerCall(levelId, n, profit, { seed: practice.seed })
    if (!r) return
    setPractice({ ...practice, result: r })
    setMessage(`${r.right ? 'Right' : 'Wrong'}, for practice. ${r.call.working}`)
    headingRef.current?.focus()
  }

  const where = `${level.title} · trade call ${n} of ${level.calls.length}`
  let body
  if (!open) {
    body = <p className="text-base">{partsLockReason(state, levelId)}</p>
  } else if (!record) {
    body = null
  } else if (practice) {
    body = practice.result ? (
      <>
        <Facts call={practiceCall} template={template} />
        <Result
          title={`${practice.result.right ? 'Right' : 'Wrong'}, for practice`}
          right={practice.result.right}
          working={practice.result.call.working}
          note="Practice: no money. Your first answer on this call stands."
        />
        <Button size="lg" onClick={startPractice}>Practice with new numbers</Button>
      </>
    ) : (
      <Ask
        key={practice.seed}
        call={practiceCall}
        template={template}
        world={level.world}
        startedAt={practice.startedAt}
        now={now}
        practice
        onAnswer={answerPractice}
        announce={setMessage}
      />
    )
  } else if (record.answer) {
    body = (
      <>
        <Facts call={call} template={template} />
        <Result
          title={record.answer.right ? 'Good call' : 'Wrong call'}
          amount={record.answer.amount}
          right={record.answer.right}
          working={call.working}
          note="Your first answer is final. Practice rounds use new numbers and pay nothing."
        />
        <Button size="lg" onClick={startPractice}>Practice with new numbers</Button>
      </>
    )
  } else {
    body = (
      <Ask
        call={call}
        template={template}
        world={level.world}
        startedAt={record.startedAt}
        now={now}
        onAnswer={answerFinal}
        announce={setMessage}
      />
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <PlayerHeader closeTo={closeTo} />
      <div>
        <p className={KICKER}>{where}</p>
        <h1 ref={headingRef} tabIndex={-1} className={HEADING}>Profit or loss?</h1>
      </div>
      {body}
      {open && record?.answer && (
        <Button asChild size="lg" variant="outline">
          <Link to={closeTo} className="hover:!text-accent-foreground">Back to the level</Link>
        </Button>
      )}
      <Announcer message={message} />
    </div>
  )
}

// One trade call. levelId: a level id; n: which call, counting from 1. The first answer
// moves money and is final; afterwards only practice rounds with new numbers.
// closeTo: where Leave goes (default the level page). Times come from the store's clock.
export default function CallPlayer({ levelId, n, closeTo = `/level/${levelId}` }) {
  const level = levelById(levelId)
  if (!level?.calls[n - 1]) return <p className="p-4 text-base">This trade call does not exist.</p>
  return <Call key={`${levelId}:${n}`} levelId={levelId} n={n} closeTo={closeTo} />
}
