import { Suspense, useState } from 'react'
import Loading from '@/components/Loading.jsx'

// A lab embedded in a lesson; done when the lab reports its challenge won.
export default function SimTask({ activity, labs, onSolved }) {
  const Lab = labs[activity.lab]
  const [solved, setSolved] = useState(false)

  function won() {
    setSolved(true)
    onSolved()
  }

  return (
    <div className="flex flex-col gap-3">
      <Suspense fallback={<Loading />}>
        <Lab onChallengeWon={won} />
      </Suspense>
      <p role="status" className="text-base font-semibold">
        {solved && 'Task done.'}
      </p>
    </div>
  )
}
