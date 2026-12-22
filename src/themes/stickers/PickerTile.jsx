const sticker = (bg, rot) => ({
  width: 56,
  height: 66,
  boxSizing: 'border-box',
  borderRadius: 10,
  background: bg,
  border: '4px solid #ffffff',
  boxShadow: '0 2px 0 rgba(29,26,31,0.25)',
  transform: `rotate(${rot}deg)`,
})

export default function PickerTile({ selected }) {
  return (
    <span
      style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        boxSizing: 'border-box',
        borderRadius: 8,
        overflow: 'hidden',
        color: '#1d1a1f',
        backgroundColor: '#ffffff',
        outline: selected ? '3px solid #d62839' : '1px solid #c9c6bf',
        outlineOffset: -1,
      }}
    >
      <span style={{ display: 'block', background: '#d62839', color: '#ffffff', padding: '10px 38px 10px 10px', font: "900 18px Rubik, system-ui, sans-serif", whiteSpace: 'nowrap' }}>AlphaLearn</span>
      <span aria-hidden="true" style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center', padding: '12px 10px' }}>
        <span style={sticker('#3fa7f5', -5)} />
        <span style={sticker('#ff5a36', 4)} />
      </span>
      {selected && (
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', right: 6, top: 8 }}>
          <circle cx="12" cy="12" r="11" fill="#ffffff" />
          <path d="M7 12l3.5 3.5L17 9" fill="none" stroke="#d62839" strokeWidth="3" />
        </svg>
      )}
    </span>
  )
}
