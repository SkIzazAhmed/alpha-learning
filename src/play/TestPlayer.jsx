import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { LEVELS, levelById, bossByWorld, worldById } from '@/content/worlds/index.js'
import { payout } from '@/game/money.js'
import { NUDGE_AT, PASS } from '@/game/tests.js'
import { bossOpen } from '@/game/unlock.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { fund, inventory, levelStatus, view } from '@/progress/store.js'
import { formatMoney } from './format.js'
import { useClock, formatClock } from './useClock.js'
import { CHOICE, IDLE, RIGHT, WRONG } from './activities/shared.js'
import {
  Announcer,
  PlayerHeader,
  partsLockReason,
  bossLockReason,
  lessonInfo,
  lessonHref,
  BAD,
  CARD,
  GOOD,
  HEADING,
  KICKER,
  PRIMARY_LINK,
} from './playerParts.jsx'

// Where a test's questions, wording and saved record live.
function testInfo(kind, id) {
  if (kind === 'level') {
    const level = levelById(id)
    if (!level) return null
    return {
      bank: level.bank,
      world: level.world,
      title: level.title,
      kicker: `Level test · Chapter ${level.chapter}`,
      record: (state) => state.tests[id],
      award: `test:${id}`,
    }
  }
  const boss = bossByWorld(id)
  const world = worldById(id)
  if (!boss || !world?.available) return null
  return {
    bank: boss.bank,
    world: id,
    title: world.name,
    kicker: `Boss round · World ${id}`,
    record: (state) => state.bosses[String(id)],
    award: `boss:${id}`,
  }
}

function latestAttempt(record) {
  const ns = Object.keys(record?.attempts ?? {}).map(Number)
  return ns.length ? record.attempts[Math.max(...ns)] : null
}

function lockReason(kind, id, state) {
  return kind === 'level' ? partsLockReason(state, id) : bossLockReason(state, id)
}

// What a first pass opened, in words.
function openedBy(kind, id, state) {
  if (kind === 'boss') {
    const next = worldById(id + 1)
    if (!next) return 'You have cleared the last world.'
    return next.available ? `World ${next.id} is open for earning.` : `World ${next.id} is coming soon.`
  }
  const level = levelById(id)
  const lines = []
  const next = LEVELS[LEVELS.indexOf(level) + 1]
  if (next?.world === level.world) lines.push(`${next.title} is open: its lessons now pay, and its trade calls and test open once its lessons are done.`)
  if (bossOpen(view(state), level.world)) lines.push(`The World ${level.world} boss round is open.`)
  return lines.join(' ')
}

// The saved answer to a drawn question, or undefined when there is none that is one of its options.
const answerOf = (attempt, d) => (d.order.includes(attempt.answers[d.id]) ? attempt.answers[d.id] : undefined)

function Pips({ attempt, bank }) {
  const { draw } = attempt
  const answered = draw.filter((d) => answerOf(attempt, d) !== undefined)
  const right = answered.filter((d) => answerOf(attempt, d) === bank.find((q) => q.id === d.id)?.answer).length
  return (
    <div role="img" aria-label={`${right} right out of ${answered.length} answered`} className="flex gap-1.5">
      {draw.map((d, i) => {
        const a = answerOf(attempt, d)
        const ok = a !== undefined && a === bank.find((q) => q.id === d.id)?.answer
        const colour = a === undefined ? 'bg-muted' : ok ? 'bg-primary' : 'bg-[color:var(--bad,#b3202a)]'
        return <span key={i} className={`h-3 flex-1 rounded-full ${colour}`} />
      })}
    </div>
  )
}

// One question of the open attempt: clock, options in draw order, nudge, shop hint.
function Question({ kind, id, attempt, k, question, onNext, announce, headingRef }) {
  const { state, store } = useStore()
  const entry = attempt.draw[k]
  const choice = answerOf(attempt, entry)
  const answered = choice !== undefined
  const seconds = useClock(attempt.startedAt[question.id], store.now)
  const nudge = !answered && seconds >= NUDGE_AT
  // The right option is never shown crossed out, whatever was saved.
  const crossed = attempt.hint?.questionId === question.id ? attempt.hint.crossed.filter((i) => i !== question.answer) : []
  const options = [...new Set(entry.order)]
  const held = inventory(state).hints
  const canHint = !answered && !attempt.hint && held > 0 && question.options.length > 2
  const info = lessonInfo(question.lesson)
  const last = k === attempt.draw.length - 1

  useEffect(() => {
    store.markQuestionShown(kind, id, question.id)
  }, [store, kind, id, question.id])

  useEffect(() => {
    if (nudge && info) announce(`Stuck? ${nudgeText(info, kind)}`)
  }, [nudge, info, kind, announce])

  function pick(original) {
    if (answered || crossed.includes(original)) return
    store.answerTest(kind, id, question.id, original)
    const right = original === question.answer
    announce(right ? `Right. ${question.explain}` : `Not this time. The answer is: ${question.options[question.answer]}. ${question.explain}`)
  }

  function hint() {
    const out = store.useHint(kind, id, question.id)
    if (out) announce(`${out.length === 1 ? 'One wrong option' : `${out.length} wrong options`} crossed out.`)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className={KICKER}>Question {k + 1} of {attempt.draw.length}</p>
        <span role="timer" aria-label={`${seconds} seconds on this question`} className="flex-none text-base font-extrabold">
          <span aria-hidden="true">⏱ </span>
          {formatClock(seconds)}
        </span>
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="text-xl font-extrabold leading-snug">{question.q}</h1>
      {options.map((original) => {
        const isCrossed = crossed.includes(original)
        const isPick = answered && original === choice
        const isRight = answered && original === question.answer
        const tone = isRight ? RIGHT : isPick ? WRONG : IDLE
        return (
          <button
            key={original}
            type="button"
            data-option=""
            disabled={answered || isCrossed}
            onClick={() => pick(original)}
            className={`${CHOICE} ${tone} disabled:cursor-default ${isCrossed ? 'opacity-60' : ''}`}
          >
            {isRight && <span aria-hidden="true">✓</span>}
            {isPick && !isRight && <span aria-hidden="true">✕</span>}
            {isCrossed ? <s>{question.options[original]}</s> : question.options[original]}
            {isCrossed && <span className="sr-only"> (crossed out)</span>}
          </button>
        )
      })}
      {!answered && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="lg" onClick={hint} disabled={!canHint}>
            Use hint ({held} left)
          </Button>
          {attempt.hint ? (
            <span className="text-base text-muted-foreground">One hint per attempt: used.</span>
          ) : (
            held === 0 && <span className="text-base text-muted-foreground">Test hints are sold in the shop.</span>
          )}
        </div>
      )}
      {nudge && info && (
        <p className="rounded-md border-2 border-dashed border-border bg-muted p-3 text-base">
          <b>Stuck?</b> {nudgeText(info, kind)}
        </p>
      )}
      {answered && (
        <>
          <p className="text-base">
            <strong className={choice === question.answer ? GOOD : BAD}>
              {choice === question.answer ? 'Right.' : 'Not this time.'}
            </strong>{' '}
            {question.explain}
          </p>
          <Button size="lg" onClick={onNext}>{last ? 'See my score' : 'Next question'}</Button>
        </>
      )}
    </div>
  )
}

function nudgeText({ lesson, level, number }, kind) {
  const where = kind === 'boss' ? `${level.title}, lesson ${number}` : `lesson ${number}`
  return `This question comes from ${where}, “${lesson.title}”.`
}

function Asking({ kind, id, info, attempt, onFinish, announce, headingRef }) {
  const { store } = useStore()
  const firstOpen = attempt.draw.findIndex((d) => answerOf(attempt, d) === undefined)
  const [k, setK] = useState(firstOpen < 0 ? attempt.draw.length - 1 : firstOpen)
  // No question for an empty draw (k is -1) or one the bank no longer has.
  const question = attempt.draw[k] && info.bank.find((q) => q.id === attempt.draw[k].id)
  const shown = useRef(k)

  useEffect(() => {
    if (shown.current === k) return
    shown.current = k
    headingRef.current?.focus()
  }, [k, headingRef])

  function next() {
    if (k === attempt.draw.length - 1) onFinish()
    else setK(k + 1)
  }

  return (
    <>
      <Pips attempt={attempt} bank={info.bank} />
      {!question && (
        // The store voids such an attempt on its next action, so this draws fresh questions, free.
        <div className="flex flex-col gap-3">
          <h1 ref={headingRef} tabIndex={-1} className="text-xl font-extrabold leading-snug">This question was taken out of the test</h1>
          <p className="text-base">The questions changed since you started. Draw new questions to carry on: it costs nothing.</p>
          <Button size="lg" onClick={() => store.startTest(kind, id)}>Draw new questions</Button>
        </div>
      )}
      {question && (
        <Question
          key={question.id}
          kind={kind}
          id={id}
          attempt={attempt}
          k={k}
          question={question}
          onNext={next}
          announce={announce}
          headingRef={headingRef}
        />
      )}
    </>
  )
}

function Passed({ result, closeTo, headingRef }) {
  return (
    <div className="flex flex-col gap-4">
      <p className={`text-xl font-extrabold ${GOOD}`}>{result.kind === 'boss' ? 'World cleared!' : 'Level cleared!'}</p>
      <h1 ref={headingRef} tabIndex={-1} className={HEADING}>{result.score} of {result.of}</h1>
      <div className={CARD}>
        <p className="text-base text-muted-foreground">Paid into your fund</p>
        <p className={`text-3xl font-extrabold ${GOOD}`}>{result.paid ? `+${formatMoney(result.paid)}` : '$0'}</p>
      </div>
      <p className="text-base">{result.paid ? result.opened : 'You passed this before, so this pass pays nothing more.'}</p>
      <Button asChild size="lg">
        <Link to={closeTo} className={PRIMARY_LINK}>Collect and continue</Link>
      </Button>
    </div>
  )
}

function Failed({ result, notesTo, onRetake, headingRef }) {
  return (
    <div className="flex flex-col gap-4">
      <p className={`text-xl font-extrabold ${BAD}`}>So close</p>
      <h1 ref={headingRef} tabIndex={-1} className={HEADING}>{result.score} of {result.of}</h1>
      <p className="text-base">You need {result.need} to pass. Retake whenever you like: you get new questions.</p>
      <Button size="lg" onClick={onRetake}>Retake with new questions</Button>
      <Button asChild size="lg" variant="outline">
        <Link to={notesTo} className="hover:!text-accent-foreground">Look at the notes first</Link>
      </Button>
    </div>
  )
}

function Retake({ kind, info, last, record, notesTo, onStart, headingRef }) {
  const { state } = useStore()
  const fee = -payout('retake', info.world)
  const have = fund(state)
  let cost
  if (kind === 'boss') cost = 'Boss retakes are free.'
  else if (record.passed) cost = 'You passed already, so a retake is free and pays nothing.'
  else cost = `This retake costs ${formatMoney(fee)} from your fund.${have < fee ? ` You have ${formatMoney(have)}, so it takes your fund to $0.` : ''}`
  return (
    <div className="flex flex-col gap-4">
      <h1 ref={headingRef} tabIndex={-1} className={HEADING}>{record.passed ? 'Take the test again' : 'Retake the test'}</h1>
      <p className="text-base">Last try: {last.finished.score} of {last.draw.length}. You need {PASS[kind].need} to pass. The retake draws new questions.</p>
      <p className="text-base font-bold">{cost}</p>
      <Button size="lg" onClick={onStart}>Start retake</Button>
      <Button asChild size="lg" variant="outline">
        <Link to={notesTo} className="hover:!text-accent-foreground">Look at the notes first</Link>
      </Button>
    </div>
  )
}

function Test({ kind, id, info, closeTo }) {
  const { state, store } = useStore()
  const open = kind === 'level' ? levelStatus(state, id).test : bossOpen(view(state), id)
  const record = info.record(state)
  const attempt = latestAttempt(record)
  const [result, setResult] = useState(null) // { n, kind, score, passed, need, of, paid, opened, missed }
  const [retaking, setRetaking] = useState(false)
  const [message, setMessage] = useState('')
  const headingRef = useRef(null)
  const unfinished = attempt && !attempt.finished

  // A first attempt is free and an unfinished one resumes, so both start straight away.
  useEffect(() => {
    if (open && (!attempt || unfinished)) store.startTest(kind, id)
  }, [open, attempt, unfinished, store, kind, id])

  function finish() {
    const before = new Set(store.get().ledger.map((e) => e.id))
    const r = store.finishTest(kind, id)
    if (!r) return
    const after = store.get()
    const paid = after.ledger.filter((e) => e.id === info.award && !before.has(e.id)).reduce((sum, e) => sum + e.amount, 0)
    const missed = attempt.draw.find((d) => attempt.answers[d.id] !== info.bank.find((q) => q.id === d.id)?.answer)
    const missedLesson = missed && info.bank.find((q) => q.id === missed.id)?.lesson
    setResult({ ...r, n: attempt.n, kind, paid, opened: openedBy(kind, id, after), missedLesson })
    setRetaking(false)
    setMessage(r.passed ? `Passed: ${r.score} of ${r.of}.` : `Not passed: ${r.score} of ${r.of}. You need ${r.need}.`)
  }

  function startRetake() {
    store.startTest(kind, id)
    setResult(null)
    setRetaking(false)
    setMessage('New questions drawn.')
  }

  // Move focus to the new heading whenever the screen changes (not on first display).
  const screenKey = `${open}|${unfinished ? attempt.n : ''}|${result?.n ?? ''}|${retaking}`
  const shownScreen = useRef(screenKey)
  useEffect(() => {
    if (shownScreen.current === screenKey) return
    shownScreen.current = screenKey
    headingRef.current?.focus()
  }, [screenKey])

  // "Look at the notes first": the lesson of the first missed question, else the first lesson.
  const firstLesson = kind === 'level' ? levelById(id).lessons[0].id : LEVELS.find((l) => l.world === id).lessons[0].id
  const missedLesson =
    result?.missedLesson ??
    (attempt?.finished && attempt.draw.map((d) => info.bank.find((q) => q.id === d.id)).find((q) => q && attempt.answers[q.id] !== q.answer)?.lesson)
  const notesTo = lessonHref(missedLesson || firstLesson)

  let body = null
  if (!open) body = <p className="text-base">{lockReason(kind, id, state)}</p>
  else if (unfinished) {
    body = (
      <Asking
        key={`${attempt.n}:${attempt.seed}`}
        kind={kind}
        id={id}
        info={info}
        attempt={attempt}
        onFinish={finish}
        announce={setMessage}
        headingRef={headingRef}
      />
    )
  } else if (attempt?.finished) {
    if (result && result.n === attempt.n && !retaking) {
      body = result.passed ? (
        <Passed result={result} closeTo={closeTo} headingRef={headingRef} />
      ) : (
        <Failed result={result} notesTo={notesTo} onRetake={() => setRetaking(true)} headingRef={headingRef} />
      )
    } else {
      body = <Retake kind={kind} info={info} last={attempt} record={record} notesTo={notesTo} onStart={startRetake} headingRef={headingRef} />
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <PlayerHeader closeTo={closeTo} />
      <div>
        <p className={KICKER}>
          {info.kicker} · get {PASS[kind].need} of {PASS[kind].n} to pass
        </p>
        <p className="text-xl font-extrabold">{info.title}</p>
      </div>
      {body}
      <Announcer message={message} />
    </div>
  )
}

// A level test (kind 'level', id a level id) or boss round (kind 'boss', id a world number).
// closeTo: where Leave and "Collect and continue" go (default the level or world page).
export default function TestPlayer({ kind, id, closeTo }) {
  const info = testInfo(kind, id)
  if (!info) return <p className="p-4 text-base">This test does not exist.</p>
  const to = closeTo ?? (kind === 'level' ? `/level/${id}` : `/world/${id}`)
  return <Test key={`${kind}:${id}`} kind={kind} id={id} info={info} closeTo={to} />
}
