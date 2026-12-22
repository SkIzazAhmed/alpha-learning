import { useEffect, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import Loading from '@/components/Loading.jsx'
import { Button } from '@/components/ui/button'
import { LEVELS, levelById } from '@/content/worlds/index.js'
import { addDays, dayKey } from '@/game/days.js'
import { formatMoney } from '@/play/format.js'
import { useAccount } from '@/sync/AccountProvider.jsx'
import { useTheme } from '@/themes/ThemeProvider.jsx'

const H2 = 'text-xl font-extrabold [font-family:var(--font-heading,inherit)]'
const DAYS = 30

const localDay = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}
const shortDate = (time) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

// Summaries are written by players' own browsers, so nothing in them is taken on trust.
const levelsOf = (summary) => (Array.isArray(summary?.levelsPassed) ? summary.levelsPassed : [])
const dayOf = (value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null)

// One table row from a player's profile and summary (null until they have saved progress).
function toRow(player, yesterday) {
  const summary = player.summary ?? {}
  const seen = player.last_seen_at ? Date.parse(player.last_seen_at) : 0
  const lastPlayed = dayOf(summary.lastPlayed)
  const played = lastPlayed ? localDay(lastPlayed) : 0
  return {
    id: player.user_id,
    name: player.name ?? '',
    email: player.email ?? '',
    furthest: LEVELS.findIndex((level) => level.id === summary.furthest),
    furthestTitle: levelById(summary.furthest)?.title ?? 'Not started',
    passed: levelsOf(summary).filter(levelById).length,
    fund: Number.isFinite(summary.fund) ? summary.fund : null,
    // The stored streak is as of the player's last push, so an old one has lapsed since.
    streak: lastPlayed >= yesterday && Number.isFinite(summary.streak) ? summary.streak : 0,
    lastActive: Math.max(seen, played),
  }
}

const COLUMNS = [
  { key: 'name', label: 'Name', show: (r) => r.name },
  { key: 'email', label: 'Email', show: (r) => r.email },
  { key: 'furthest', label: 'Furthest level', show: (r) => r.furthestTitle },
  { key: 'passed', label: 'Levels passed', show: (r) => r.passed },
  { key: 'fund', label: 'Fund', show: (r) => (r.fund === null ? '—' : formatMoney(r.fund)) },
  { key: 'streak', label: 'Streak', show: (r) => r.streak },
  { key: 'lastActive', label: 'Last active', show: (r) => (r.lastActive ? shortDate(r.lastActive) : 'Never') },
]
const TEXT = new Set(['name', 'email'])

function compare(key, a, b) {
  if (TEXT.has(key)) return a[key].localeCompare(b[key])
  return (a[key] ?? -1) - (b[key] ?? -1)
}

function Players({ rows }) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState({ key: 'lastActive', down: true })
  const wanted = query.trim().toLowerCase()
  const shown = rows
    .filter((r) => r.name.toLowerCase().includes(wanted) || r.email.toLowerCase().includes(wanted))
    .sort((a, b) => (sort.down ? -1 : 1) * compare(sort.key, a, b))

  // Text starts A to Z; numbers and dates start highest first.
  const sortBy = (key) => setSort((s) => ({ key, down: s.key === key ? !s.down : !TEXT.has(key) }))

  return (
    <section aria-labelledby="players-heading" className="flex flex-col gap-2">
      <h2 id="players-heading" className={H2}>Players</h2>
      <label className="flex flex-col gap-1 text-base">
        Search players
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-h-11 rounded-lg border-2 bg-transparent px-3"
        />
      </label>
      <div className="overflow-x-auto">
        <table aria-label="Players" className="w-full border-collapse text-left text-sm">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={sort.key === c.key ? (sort.down ? 'descending' : 'ascending') : undefined}
                  className="border-b-2 pr-3"
                >
                  <button type="button" className="min-h-11 whitespace-nowrap font-bold underline" onClick={() => sortBy(c.key)}>
                    {c.label}
                  </button>
                  {sort.key === c.key && <span aria-hidden="true">{sort.down ? ' ↓' : ' ↑'}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-b">
                {COLUMNS.map((c) => (
                  <td key={c.key} className="whitespace-nowrap py-2 pr-3">{c.show(r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length === 0 && <p className="text-base">{rows.length ? 'No players match.' : 'No players yet.'}</p>}
    </section>
  )
}

// Recharts needs a width in pixels, so the box is measured (as the labs' charts do).
function useWidth() {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = box.current
    const measure = () => setWidth(Math.floor(el.getBoundingClientRect().width))
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [box, width || 320]
}

const AXIS = { stroke: 'var(--chart-grid)', tick: { fill: 'var(--chart-text)', fontSize: 13 } }

// A bar chart of [{ label, players }], with the same numbers in a table for screen readers.
// sideways: the labels run down the left, for long names.
function Bars({ title, column, data, height, sideways = false }) {
  const [box, width] = useWidth()
  const names = { dataKey: 'label', type: 'category', ...AXIS }
  const counts = { type: 'number', allowDecimals: false, ...AXIS }
  return (
    <section className="flex flex-col gap-2">
      <h2 className={H2}>{title}</h2>
      <div ref={box} role="img" aria-label={title} style={{ width: '100%', height }}>
        <BarChart
          width={width}
          height={height}
          data={data}
          layout={sideways ? 'vertical' : 'horizontal'}
          margin={{ top: 8, right: 12, bottom: 4, left: 0 }}
        >
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
          {sideways ? <XAxis {...counts} /> : <XAxis {...names} tickFormatter={(day) => day.slice(5)} />}
          {sideways ? <YAxis {...names} width={130} /> : <YAxis {...counts} width={32} />}
          <Bar dataKey="players" fill="var(--chart-1)" isAnimationActive={false} />
        </BarChart>
      </div>
      {/* A table ignores sr-only's 1px width, so the box around it is hidden instead. */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">{column}</th>
              <th scope="col">Players</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <th scope="row">{d.label}</th>
                <td>{d.players}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function LoadError({ onRetry }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="alert" className="text-base">
        Couldn't load players. Check your connection and try again.
      </p>
      <Button className="min-h-11" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

function Dashboard({ remote }) {
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(null) // null while loading, then { players, activity } or { failed }

  useEffect(() => {
    let live = true
    // The window starts on the admin's own local day, DAYS - 1 days before today.
    const from = addDays(dayKey(new Date()), -(DAYS - 1))
    Promise.all([remote.adminPlayers(), remote.adminActivity(from)]).then(
      ([players, activity]) => live && setLoaded({ players, activity }),
      () => live && setLoaded({ failed: true }),
    )
    return () => {
      live = false
    }
  }, [remote, attempt])

  if (!loaded) return <Loading />
  if (loaded.failed) {
    return (
      <LoadError
        onRetry={() => {
          setLoaded(null)
          setAttempt((n) => n + 1)
        }}
      />
    )
  }

  const today = dayKey(new Date())
  const perDay = new Map(loaded.activity.map((a) => [a.day, a.players]))
  const activity = Array.from({ length: DAYS }, (_, i) => {
    const day = addDays(today, i - (DAYS - 1))
    return { label: day, players: perDay.get(day) ?? 0 }
  })
  const passed = LEVELS.map((level) => ({
    label: level.title,
    players: loaded.players.filter((p) => levelsOf(p.summary).includes(level.id)).length,
  }))

  return (
    <div className="flex flex-col gap-5">
      <Players rows={loaded.players.map((p) => toRow(p, addDays(today, -1)))} />
      <Bars title="Players active each day, last 30 days" column="Day" data={activity} height={220} />
      <Bars title="Where people stop: players who passed each level" column="Level" data={passed} height={60 + LEVELS.length * 48} sideways />
    </div>
  )
}

// Read-only view of every player, for listed admins. The database enforces who may read.
export default function Admin() {
  const { Shell } = useTheme()
  const { isAdmin, adminCheck, recheckAdmin, remote } = useAccount()

  let body
  if (adminCheck === 'pending') body = <Loading />
  else if (adminCheck === 'failed') body = <LoadError onRetry={recheckAdmin} />
  else if (!isAdmin) body = <p className="text-base">This page is for admins.</p>
  else body = <Dashboard remote={remote} />

  // App wraps this lazy page in its Page boundary, whose placeholder also covers the look's Shell.
  return (
    <Shell title="Admin" back={{ to: '/settings', label: 'Settings' }}>
      {body}
    </Shell>
  )
}
