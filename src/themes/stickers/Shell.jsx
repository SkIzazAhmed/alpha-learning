import { Link } from 'react-router-dom'
import FundCounter from '@/play/FundCounter.jsx'

// A page in the sticker look. With a title: a coloured band with the back link, fund and
// heading, then the page. Without one (a player page): only the <main> landmark, because
// the player draws its own header, fund and heading.
export default function Shell({ title, back, children }) {
  if (!title) return <main className="sk-play">{children}</main>
  return (
    <main className="sk-station">
      <header className="sk-sband" style={{ background: '#3fa7f5', color: '#1d1a1f' }}>
        <div className="sk-sband-in">
          <div className="flex min-h-11 items-center justify-between gap-3">
            {back ? (
              <Link to={back.to} className="sk-back">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
                {back.label}
              </Link>
            ) : (
              <span />
            )}
            <FundCounter />
          </div>
          <h1>{title}</h1>
        </div>
      </header>
      <div className="sk-station-body">{children}</div>
    </main>
  )
}
