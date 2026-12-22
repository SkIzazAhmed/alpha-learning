export default function PickerTile({ selected }) {
  return (
    <span
      style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        boxSizing: 'border-box',
        padding: 10,
        borderRadius: 8,
        color: '#231f20',
        backgroundColor: '#fde8da',
        outline: selected ? '3px solid #990f3d' : '1px solid #e8c4ac',
        outlineOffset: -1,
      }}
    >
      <span style={{ display: 'block', font: "900 18px 'Libre Franklin', system-ui, sans-serif", borderBottom: '3px solid #231f20', paddingBottom: 4, whiteSpace: 'nowrap' }}>AlphaLearn</span>
      <svg width="120" height="110" viewBox="0 0 120 110" aria-hidden="true" style={{ display: 'block', maxWidth: '100%', marginTop: 6 }}>
        <line x1="0" y1="100" x2="120" y2="100" stroke="#231f20" strokeWidth="2" />
        <rect x="6" y="66" width="18" height="34" fill="#0d7680" />
        <rect x="32" y="20" width="18" height="80" fill="#0d7680" />
        <rect x="58" y="20" width="18" height="80" fill="none" stroke="#990f3d" strokeWidth="2.5" />
        <rect x="58" y="70" width="18" height="30" fill="#990f3d" />
        <rect x="84" y="20" width="18" height="80" fill="none" stroke="#a07c64" strokeWidth="2" strokeDasharray="4 4" />
      </svg>
      {selected && (
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', right: 6, top: 6 }}>
          <circle cx="12" cy="12" r="11" fill="#990f3d" />
          <path d="M7 12l3.5 3.5L17 9" fill="none" stroke="#fff" strokeWidth="3" />
        </svg>
      )}
    </span>
  )
}
