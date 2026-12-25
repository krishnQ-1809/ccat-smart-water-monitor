import type { EventRow } from './types'

export type DayTotal = { day: string; ml: number; count: number; sample: boolean }

const dayFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
})
const timeFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

export function goalFor(weightKg: number, overrideMl: number | null): number {
  if (overrideMl !== null) return overrideMl
  return Math.round(Math.round(weightKg * 50) / 10) * 10
}

export function bangkokDayKey(iso: string | Date): string {
  return dayFmt.format(typeof iso === 'string' ? new Date(iso) : iso)
}

export function dialAngle(iso: string): number {
  const [h, m, s] = timeFmt.format(new Date(iso)).split(':').map(Number)
  return ((h * 60 + m + s / 60) / 1440) * 360
}

export function isOnline(updatedAt: string | null, now: Date): boolean {
  if (updatedAt === null) return false
  const diff = now.getTime() - new Date(updatedAt).getTime()
  return diff >= -60000 && diff <= 30000 // allow the viewer clock to run up to 60 s behind
}

export function summarizeDay(events: EventRow[]): { totalMl: number; count: number; lastAt: string | null } {
  let totalMl = 0
  let count = 0
  let lastAt: string | null = null
  let lastMs = -Infinity
  for (const e of events) {
    if (e.kind !== 'drink') continue
    totalMl += e.ml
    count++
    const t = new Date(e.at).getTime()
    if (t > lastMs) { lastMs = t; lastAt = e.at }
  }
  return { totalMl, count, lastAt }
}

export function dailyTotals(events: EventRow[], days: 7 | 30, now: Date): DayTotal[] {
  const [y, mo, d] = bangkokDayKey(now).split('-').map(Number)
  const result: DayTotal[] = []
  const index = new Map<string, DayTotal>()
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(Date.UTC(y, mo - 1, d - i)).toISOString().slice(0, 10)
    const entry: DayTotal = { day: key, ml: 0, count: 0, sample: false }
    result.push(entry)
    index.set(key, entry)
  }
  for (const e of events) {
    const entry = index.get(bangkokDayKey(e.at))
    if (!entry) continue
    if (e.is_sample) entry.sample = true
    if (e.kind === 'drink') { entry.ml += e.ml; entry.count++ }
  }
  return result
}

export function periodAverage(totals: DayTotal[]): number {
  const earlier = totals.slice(0, -1)
  if (earlier.length === 0) return 0
  return Math.round(earlier.reduce((s, t) => s + t.ml, 0) / earlier.length)
}
