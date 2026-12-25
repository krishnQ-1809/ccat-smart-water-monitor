import { useId } from 'react'
import type { DayTotal } from '../lib/intake'
import { shortWeekday } from '../lib/thaiFormat'

const W = 280
const BASE = 130
const TOP = 16
const PLOT = BASE - TOP

export default function BarChart({ totals, goal, todayKey }: { totals: DayTotal[]; goal: number; todayKey: string }) {
  const hatch = useId()
  const n = totals.length
  const slot = W / n
  const barW = n <= 7 ? 28 : 6
  const yMax = Math.max(goal * 1.2, ...totals.map((t) => t.ml), 1)
  const y = (v: number) => BASE - (v / yMax) * PLOT
  const goalY = y(goal)

  return (
    <svg viewBox="0 0 280 150" width="100%" className="bars" role="img" aria-label={`กราฟการดื่ม ${n} วัน เป้า ${goal} ml`}>
      <defs>
        <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="var(--bar)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--bar-hatch)" strokeWidth="2" />
        </pattern>
      </defs>
      {totals.map((t, i) => {
        const isToday = t.day === todayKey
        const h = Math.max(0, BASE - y(t.ml))
        const x = i * slot + (slot - barW) / 2
        const fill = isToday ? 'var(--accent)' : t.sample ? `url(#${hatch})` : 'var(--bar)'
        const fromEnd = n - 1 - i
        let label: string | null = null
        let anchor: 'middle' | 'end' = 'middle'
        let lx = x + barW / 2
        let mono = false
        if (isToday) {
          label = 'วันนี้'
          if (n > 7) { anchor = 'end'; lx = W }
        } else if (n <= 7) {
          label = shortWeekday(t.day)
        } else if (fromEnd % 7 === 0) {
          label = String(Number(t.day.slice(8)))
          mono = true
        }
        return (
          <g key={t.day}>
            <rect
              data-testid="bar"
              data-day={t.day}
              data-sample={String(t.sample)}
              className="bar"
              x={x} y={BASE - h} width={barW} height={h} rx={n <= 7 ? 4 : 2}
              fill={fill}
            />
            {label && (
              <text
                x={lx} y="146" textAnchor={anchor} fontSize="11"
                fontFamily={mono ? 'var(--font-mono)' : 'var(--font-sans)'}
                fill={isToday ? 'var(--text)' : 'var(--text-3)'}
              >
                {label}
              </text>
            )}
          </g>
        )
      })}
      <line x1="0" y1={goalY} x2={W} y2={goalY} stroke="var(--accent)" strokeDasharray="3 4" strokeWidth="1" />
      <text x={W} y={goalY - 5} textAnchor="end" fontFamily="var(--font-mono)" fontSize="10" fill="var(--accent)" stroke="var(--card)" strokeWidth="3" paintOrder="stroke">{`เป้า ${goal}`}</text>
    </svg>
  )
}
