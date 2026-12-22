export default function PickerTile({ selected }) {
  return (
    <span
      style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        boxSizing: 'border-box',
        padding: '34px 10px 10px 26px',
        borderRadius: 8,
        color: '#16297a',
        backgroundColor: '#ffffff',
        backgroundImage:
          'linear-gradient(rgba(27,58,158,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(27,58,158,0.12) 1px, transparent 1px)',
        backgroundSize: '14px 14px',
        outline: selected ? '3px solid #16297a' : '1px solid #b9c0e0',
        outlineOffset: -1,
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 16, top: 0, bottom: 0, width: 2, background: '#e5484d' }} />
      <span style={{ display: 'block', font: "800 17px 'Schibsted Grotesk', system-ui, sans-serif", color: '#101a4d' }}>AlphaLearn</span>
      <span style={{ display: 'block', font: "700 16px Caveat, cursive", color: '#1b3a9e' }}>research notebook</span>
      <svg width="120" height="70" viewBox="0 0 120 70" aria-hidden="true" style={{ display: 'block', maxWidth: '100%' }}>
        <path d="M0 66 C14 40 28 26 50 22 S94 20 120 24" stroke="#16297a" strokeWidth="2.5" fill="none" />
        <ellipse cx="56" cy="22" rx="16" ry="8" fill="none" stroke="#e5484d" strokeWidth="2" />
      </svg>
      {selected && (
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', right: 6, top: 6 }}>
          <circle cx="12" cy="12" r="11" fill="#16297a" />
          <path d="M7 12l3.5 3.5L17 9" fill="none" stroke="#fff" strokeWidth="3" />
        </svg>
      )}
    </span>
  )
}
