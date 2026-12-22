import { Suspense } from 'react'
import Loading from '@/components/Loading.jsx'

// Each look's screens load on demand; this shows a placeholder until they arrive.
export default function Page({ children }) {
  return <Suspense fallback={<Loading />}>{children}</Suspense>
}
