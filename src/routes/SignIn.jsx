import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useAccount } from '@/sync/AccountProvider.jsx'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

// Shown on every page until the player signs in.
export default function SignIn() {
  const { Shell } = useTheme()
  const { signIn } = useAccount()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  async function start() {
    setFailed(false)
    setBusy(true)
    try {
      await signIn()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <Shell>
        <div className="mx-auto flex max-w-md flex-col gap-4 p-6">
          <h1 className="text-3xl font-extrabold [font-family:var(--font-heading,inherit)]">AlphaLearn</h1>
          <p className="text-base">Sign in to play. Your progress is kept on every device you use.</p>
          <Button className="min-h-11 self-start" onClick={start} disabled={busy}>
            Continue with Google
          </Button>
          <p className="text-base">Admins of this game can see your name, email and progress.</p>
          {failed && (
            <p role="alert" className="text-base">
              Sign-in didn't start. Check your connection and try again.
            </p>
          )}
        </div>
      </Shell>
    </Page>
  )
}
