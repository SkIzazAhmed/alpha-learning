import { Link } from 'react-router-dom'
import FundCounter from '@/play/FundCounter.jsx'

// A page in the market look. With a title: back link, fund and heading, then the page.
// Without one (a player page): only the <main> landmark, because the player draws its own
// header, fund and heading.
export default function Shell({ title, back, children }) {
  if (!title) return <main className="mk-play">{children}</main>
  return (
    <main className="mk-station">
      <div className="flex min-h-11 items-center justify-between gap-3">
        {back ? (
          <Link to={back.to} className="mk-back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            {back.label}
          </Link>
        ) : (
          <span />
        )}
        <FundCounter />
      </div>
      <header className="mk-station-head">
        <h1>{title}</h1>
      </header>
      <div className="mk-station-body">{children}</div>
    </main>
  )
}
