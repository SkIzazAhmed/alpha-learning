import { STATIONS } from '@/content/stations.js'

// Colour, label colour and a simple stroke icon per station. fg is the text colour
// that reaches 4.5:1 on that sticker colour.
export const STICKERS = {
  start: { bg: '#3fa7f5', fg: '#1d1a1f' },
  metrics: { bg: '#ff5a36', fg: '#1d1a1f' },
  turnover: { bg: '#ffc400', fg: '#1d1a1f' },
  overfitting: { bg: '#7b4bf0', fg: '#ffffff' },
  drawdowns: { bg: '#1fbf8f', fg: '#1d1a1f' },
  diversity: { bg: '#ff4fa3', fg: '#1d1a1f' },
}

// Colours for a station added later without its own entry above.
const FALLBACK = [
  { bg: '#ecebe7', fg: '#1d1a1f' },
  { bg: '#ffd8a8', fg: '#1d1a1f' },
  { bg: '#b8e1ff', fg: '#1d1a1f' },
]
export const stickerFor = (station, index = stationIndex(station)) =>
  STICKERS[station.id] || FALLBACK[Math.max(index, 0) % FALLBACK.length]

export const stationIndex = (station) => STATIONS.findIndex((s) => s.id === station.id)

// Alternate tilt so neighbours lean opposite ways.
export const tiltOf = (index) => (index % 2 === 0 ? -4 : 3)

const ICONS = {
  start: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  metrics: (
    <>
      <path d="M3.5 17a8.5 8.5 0 0 1 17 0" />
      <path d="M12 17l4.5-6" />
      <circle cx="12" cy="17" r="1.4" fill="currentColor" />
    </>
  ),
  turnover: (
    <>
      <path d="M4 8h13l-3-3" />
      <path d="M20 16H7l3 3" />
    </>
  ),
  overfitting: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="9" cy="9" r="1.3" fill="currentColor" />
      <circle cx="15" cy="9" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="9" cy="15" r="1.3" fill="currentColor" />
      <circle cx="15" cy="15" r="1.3" fill="currentColor" />
    </>
  ),
  drawdowns: (
    <>
      <path d="M3 6l6 5 4-3 8 10" />
      <path d="M21 12v6h-6" />
    </>
  ),
  diversity: (
    <>
      <circle cx="6" cy="7" r="2.5" />
      <circle cx="18" cy="7" r="2.5" />
      <circle cx="12" cy="18" r="2.5" />
      <path d="M8.3 8.3l2.6 7.4M15.7 8.3l-2.6 7.4M8.5 7h7" />
    </>
  ),
}

// A plain star for a station with no icon of its own.
const FALLBACK_ICON = <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />

export function StationIcon({ id, size = 54 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[id] || FALLBACK_ICON}
    </svg>
  )
}
