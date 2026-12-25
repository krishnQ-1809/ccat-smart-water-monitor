import { useEffect, useId, useRef, useState } from 'react'
import { dialAngle } from '../lib/intake'

export interface BowlDialProps {
  totalMl: number
  goalMl: number
  sips: { at: string; ml: number }[]
  size?: number
}

const R_TRACK = 121
const CIRC = 2 * Math.PI * R_TRACK
const DURATION = 400
const ease = (t: number) => 1 - Math.pow(1 - t, 4) // close to cubic-bezier(0.22,1,0.36,1)

function useTween(target: number): number {
  const [value, setValue] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    const from = current.current
    if (from === target) return
    const reduced =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      current.current = target
      return
    }
    let raf = 0
    const start = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / DURATION)
      const v = from + (target - from) * ease(p)
      current.current = v
      setValue(v)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  const reduced =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return reduced ? target : value
}

function Tick({ at }: { at: string }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <line
      data-testid="sip-tick"
      x1="150" y1="50" x2="150" y2="60"
      transform={`rotate(${dialAngle(at).toFixed(2)} 150 150)`}
      className="dial-tick"
      style={{ opacity: shown ? 0.85 : 0 }}
    />
  )
}

export default function BowlDial({ totalMl, goalMl, sips, size = 300 }: BowlDialProps) {
  const fraction = goalMl > 0 ? Math.min(1, Math.max(0, totalMl / goalMl)) : 0
  const shownMl = Math.round(useTween(totalMl))
  const id = useId()
  const rim = `${id}rim`, wall = `${id}wall`, water = `${id}water`, shadow = `${id}shadow`
  return (
    <svg
      viewBox="0 0 300 300"
      width={size}
      height={size}
      role="img"
      aria-label={`ดื่มแล้ว ${Math.round(totalMl)} จาก ${goalMl} ml`}
      className="dial"
      data-fraction={String(Math.round(fraction * 10000) / 10000)}
    >
      {/* A bowl of water seen from above: a lit rim, an inner wall in shade,
          water that deepens toward the edge, one glint and a soft contact shadow. */}
      <defs>
        <radialGradient id={shadow} cx="50%" cy="50%" r="50%">
          <stop offset="55%" style={{ stopColor: 'var(--bowl-shadow)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--bowl-shadow)', stopOpacity: 0 }} />
        </radialGradient>
        <linearGradient id={rim} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--rim-1)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--rim-2)' }} />
        </linearGradient>
        <linearGradient id={wall} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--bowl-in-1)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--bowl-in-2)' }} />
        </linearGradient>
        <radialGradient id={water} cx="40%" cy="32%" r="78%">
          <stop offset="0%" style={{ stopColor: 'var(--water-0)' }} />
          <stop offset="55%" style={{ stopColor: 'var(--water-1)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--water-2)' }} />
        </radialGradient>
      </defs>
      <ellipse cx="150" cy="291" rx="116" ry="9" fill={`url(#${shadow})`} />
      <circle cx="150" cy="150" r="138" fill={`url(#${rim})`} stroke="var(--border)" />
      <circle cx="150" cy="150" r="117" fill={`url(#${wall})`} />
      <circle cx="150" cy="152" r="104" fill={`url(#${water})`} />
      <path d="M 84 110 A 80 80 0 0 1 150 72" fill="none" stroke="var(--glint)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="150" cy="150" r={R_TRACK} fill="none" stroke="var(--track)" strokeWidth="8" />
      {/* At 0 the round cap would still draw a dot at 12 o'clock, so hide the stroke;
          the element stays mounted so the first sip still animates the arc from 0. */}
      <circle
        cx="150" cy="150" r={R_TRACK}
        fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round"
        strokeOpacity={fraction > 0 ? 1 : 0}
        strokeDasharray={`${(fraction * CIRC).toFixed(1)} ${CIRC.toFixed(1)}`}
        transform="rotate(-90 150 150)"
        className="dial-arc"
      />
      <g stroke="var(--accent)" strokeWidth="2" strokeLinecap="round">
        {sips.map((s) => (
          <Tick key={`${s.at}-${s.ml}`} at={s.at} />
        ))}
      </g>
      <text x="150" y="150" textAnchor="middle" className="dial-num" fill="var(--text)">{shownMl}</text>
      <text x="150" y="178" textAnchor="middle" className="dial-sub" fill="var(--text-2)">จาก {goalMl} ml</text>
    </svg>
  )
}
