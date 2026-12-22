import { Link, Navigate, useParams } from 'react-router-dom'
import { levelById } from '@/content/worlds/index.js'
import { payout } from '@/game/money.js'
import { PASS } from '@/game/tests.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { levelStatus, lessonReward } from '@/progress/store.js'
import { CARD, KICKER, earningLockNote, partsLockReason } from '@/play/playerParts.jsx'
import { formatMoney } from '@/play/format.js'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

const ROW = `${CARD} flex min-h-12 items-center gap-3 hover:bg-muted`
const H2 = 'text-xl font-extrabold [font-family:var(--font-heading,inherit)]'

function callLine(record) {
  if (!record?.answer) return 'Not answered yet'
  return record.answer.right ? 'Good call · practice open' : 'Wrong call · practice open'
}

function testLine(level, status) {
  const { n, need } = PASS.level
  if (status.passed) return `Passed · best ${status.best} of ${n}`
  return `${n} questions, ${need} right to pass · pays ${formatMoney(payout('test', level.world))}`
}

// A level: its chapter, the book reference, lessons with done marks, and its trade calls
// and test, each with the reason it is still shut.
export default function Level() {
  const { id } = useParams()
  const { Shell } = useTheme()
  const { state } = useStore()
  const level = levelById(id)
  if (!level) return <Navigate to="/" replace />
  const status = levelStatus(state, id)
  const shut = partsLockReason(state, id)

  return (
    <Page>
      <Shell title={level.title} back={{ to: `/world/${level.world}`, label: `World ${level.world}` }}>
        <div className="flex flex-col gap-4">
          <div>
            <p className={KICKER}>{`World ${level.world} · Chapter ${level.chapter}`}</p>
            <p className="text-base">{`Finding Alphas, chapter ${level.book.chapter}, page ${level.book.page}`}</p>
          </div>
          {!status.canEarn && <p className={`${CARD} text-base font-semibold`}>{earningLockNote(id)}</p>}

          <section aria-labelledby="lessons-heading" className="flex flex-col gap-2">
            <h2 id="lessons-heading" className={H2}>Lessons</h2>
            <p className={KICKER}>{`${status.lessonsDone} of ${status.lessonsTotal} done`}</p>
            <ol className="flex flex-col gap-2">
              {level.lessons.map((lesson, i) => {
                const done = state.lessons[lesson.id] === true
                const unpaid = status.unpaid.includes(lesson.id)
                let mark = done ? 'Done' : 'Not done'
                if (unpaid) mark = `Done · replay to earn ${formatMoney(lessonReward(lesson.id))}`
                return (
                  <li key={lesson.id}>
                    <Link to={`/lesson/${lesson.id}`} className={ROW}>
                      <span aria-hidden="true" className="w-6 flex-none text-center font-extrabold">{done ? '✓' : i + 1}</span>
                      <span className="min-w-0 flex-1 font-semibold">{lesson.title}</span>
                      <span className={KICKER}>{mark}</span>
                    </Link>
                  </li>
                )
              })}
            </ol>
          </section>

          <section aria-labelledby="calls-heading" className="flex flex-col gap-2">
            <h2 id="calls-heading" className={H2}>Trade calls</h2>
            {status.calls ? (
              <ul className="flex flex-col gap-2">
                {level.calls.map((call, i) => (
                  <li key={call.id}>
                    <Link to={`/level/${id}/call/${i + 1}`} className={ROW}>
                      <span className="min-w-0 flex-1 font-semibold">{`Trade call ${i + 1} of ${level.calls.length}`}</span>
                      <span className={KICKER}>{callLine(state.calls[`${id}:${i + 1}`])}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-base">{`${level.calls.length} trade calls. ${shut}`}</p>
            )}
          </section>

          <section aria-labelledby="test-heading" className="flex flex-col gap-2">
            <h2 id="test-heading" className={H2}>Level test</h2>
            {status.test ? (
              <Link to={`/level/${id}/test`} className={ROW}>
                <span className="min-w-0 flex-1 font-semibold">{status.passed ? 'Take the test again' : 'Take the level test'}</span>
                <span className={KICKER}>{testLine(level, status)}</span>
              </Link>
            ) : (
              <p className="text-base">{shut}</p>
            )}
          </section>
        </div>
      </Shell>
    </Page>
  )
}
