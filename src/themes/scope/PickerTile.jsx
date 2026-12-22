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
        background: '#12142b',
        color: '#e8eaff',
        outline: selected ? '3px solid #22d3ee' : '1px solid #3a3f78',
        outlineOffset: -1,
      }}
    >
      <span style={{ display: 'block', font: "700 18px 'Chakra Petch', system-ui, sans-serif" }}>AlphaLearn</span>
      <svg viewBox="0 0 130 120" width="100%" aria-hidden="true" style={{ display: 'block', marginTop: 6 }}>
        <g stroke="#262a55">
          <line x1="0" y1="40" x2="130" y2="40" />
          <line x1="0" y1="80" x2="130" y2="80" />
          <line x1="43" y1="0" x2="43" y2="120" />
          <line x1="86" y1="0" x2="86" y2="120" />
        </g>
        <path d="M0 20 Q11 8 22 20 T44 20 T66 20 T88 20 T110 20 T132 20" stroke="#ff4fd8" strokeWidth="2.5" fill="none" />
        <path d="M0 60 Q11 48 22 60 T44 60 T66 60 L72 54 L78 67 L84 52 L90 64 L96 55 L102 66 L108 53 L114 63 L120 57 L130 61" stroke="#22d3ee" strokeWidth="2.5" fill="none" />
        <path d="M0 100 L8 94 L14 106 L22 92 L30 104 L38 95 L46 107 L54 93 L62 103 L70 96 L78 106 L86 94 L94 104 L102 95 L110 105 L118 96 L130 101" stroke="#f5d90a" strokeOpacity="0.6" strokeWidth="1.5" fill="none" />
      </svg>
      {selected && (
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', right: 8, top: 8 }}>
          <circle cx="12" cy="12" r="11" fill="#22d3ee" />
          <path d="M7 12l3.5 3.5L17 9" fill="none" stroke="#0b1a2b" strokeWidth="3" />
        </svg>
      )}
    </span>
  )
}
