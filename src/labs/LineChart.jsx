import { useEffect, useRef, useState } from 'react'
import { LineChart as RLineChart, Line, XAxis, YAxis, CartesianGrid, ReferenceLine, ReferenceArea } from 'recharts'

const FALLBACK_WIDTH = 320

// series: [{values, label, color, dashed}]; marker: {x, label} (x is an index);
// shade: [{from, to, opacity}] (indices); xLabels: [{x, label}] axis ticks.
export default function LineChart({ series, marker, shade = [], xLabels, height = 220, ariaLabel }) {
  const box = useRef(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = box.current
    if (!el) return undefined
    const measure = () => setWidth(Math.floor(el.getBoundingClientRect().width))
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const length = Math.max(...series.map((s) => s.values.length))
  const data = Array.from({ length }, (_, i) => {
    const row = { x: i }
    series.forEach((s, k) => { row[`s${k}`] = s.values[i] })
    return row
  })
  const ticks = xLabels?.map((t) => t.x)
  const tickText = (v) => xLabels?.find((t) => t.x === v)?.label ?? v

  const W = width || FALLBACK_WIDTH
  const RIGHT = 12
  // End labels sit inside the plot, right-aligned at the last point; alternate above/below.
  const endLabel = (k, s) => ({ x, y, index }) =>
    index === length - 1 ? (
      <text key={`${k}-${index}`} x={x - 4} y={y} dy={k % 2 === 0 ? -8 : 18} textAnchor="end" fill={s.color} fontSize={14} fontWeight={600}>
        {s.label}
      </text>
    ) : null

  // Marker text starts just right of the line; flips to the left if it would leave the plot.
  const markerLabel = ({ viewBox }) => {
    const flip = viewBox.x + 8 + 135 > W - RIGHT
    return (
      <text x={flip ? viewBox.x - 6 : viewBox.x + 6} y={viewBox.y + 14} textAnchor={flip ? 'end' : 'start'} fill="var(--chart-text)" fontSize={13}>
        {marker.label}
      </text>
    )
  }

  return (
    <div ref={box} role="img" aria-label={ariaLabel} style={{ width: '100%', height }}>
      <RLineChart width={width || FALLBACK_WIDTH} height={height} data={data} margin={{ top: 16, right: RIGHT, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
        <XAxis dataKey="x" type="number" domain={[0, length - 1]} ticks={ticks} tickFormatter={tickText} stroke="var(--chart-grid)" tick={{ fill: 'var(--chart-text)', fontSize: 13 }} />
        <YAxis width={44} stroke="var(--chart-grid)" tick={{ fill: 'var(--chart-text)', fontSize: 13 }} />
        {shade.map((a, i) => (
          <ReferenceArea key={i} x1={a.from} x2={a.to} fill={a.color || 'var(--chart-4)'} fillOpacity={a.opacity ?? 0.15} stroke="none" />
        ))}
        {marker && (
          <ReferenceLine x={marker.x} stroke="var(--chart-text)" strokeDasharray="4 3" label={marker.label ? { content: markerLabel } : undefined} />
        )}
        {series.map((s, k) => (
          <Line
            key={k}
            dataKey={`s${k}`}
            stroke={s.color}
            strokeWidth={2.5}
            strokeDasharray={s.dashed ? '6 4' : undefined}
            dot={false}
            isAnimationActive={false}
            label={endLabel(k, s)}
          />
        ))}
      </RLineChart>
    </div>
  )
}
