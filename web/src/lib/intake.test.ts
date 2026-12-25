import { describe, it, expect } from 'vitest'
import {
  goalFor, bangkokDayKey, dialAngle, isOnline, summarizeDay, dailyTotals, periodAverage,
} from './intake'
import type { EventRow } from './types'

let n = 0
const ev = (kind: 'drink' | 'refill', ml: number, at: string, is_sample = false): EventRow => ({
  id: ++n, client_id: `c${n}`, device_id: 'd', kind, ml, bowl_ml: 100, at, is_sample,
})

describe('goalFor', () => {
  it('uses 50 ml/kg rounded to 10, or the override', () => {
    expect(goalFor(4.0, null)).toBe(200)
    expect(goalFor(4.3, null)).toBe(220)
    expect(goalFor(4.0, 180)).toBe(180)
    expect(goalFor(4.1, null)).toBe(210)
  })
})

describe('bangkokDayKey', () => {
  it('uses Asia/Bangkok day boundaries', () => {
    expect(bangkokDayKey('2026-11-26T16:59:00Z')).toBe('2026-11-26')
    expect(bangkokDayKey('2026-11-26T17:01:00Z')).toBe('2026-11-27')
    expect(bangkokDayKey(new Date('2026-11-26T17:01:00Z'))).toBe('2026-11-27')
  })
})

describe('dialAngle', () => {
  it('maps Bangkok time of day to degrees', () => {
    expect(dialAngle('2026-11-26T00:12:00+07:00')).toBeCloseTo(3, 5)
    expect(dialAngle('2026-11-26T19:03:00+07:00')).toBeCloseTo(285.75, 5)
    expect(dialAngle('2026-11-26T17:00:00Z')).toBeCloseTo(0, 5)
  })
})

describe('isOnline', () => {
  const now = new Date('2026-11-26T10:00:00Z')
  it('is online within 30 s, tolerating up to 60 s of future skew', () => {
    expect(isOnline(new Date(now.getTime() - 29000).toISOString(), now)).toBe(true)
    expect(isOnline(new Date(now.getTime() - 31000).toISOString(), now)).toBe(false)
    expect(isOnline(new Date(now.getTime() + 3000).toISOString(), now)).toBe(true)
    expect(isOnline(new Date(now.getTime() + 6000).toISOString(), now)).toBe(true)
    expect(isOnline(new Date(now.getTime() + 60000).toISOString(), now)).toBe(true)
    expect(isOnline(new Date(now.getTime() + 61000).toISOString(), now)).toBe(false)
    expect(isOnline(null, now)).toBe(false)
  })
})

describe('summarizeDay', () => {
  it('counts drinks only and finds latest by time', () => {
    const r = summarizeDay([
      ev('drink', 10, '2026-11-26T05:00:00Z'),
      ev('refill', 100, '2026-11-26T06:00:00Z'),
      ev('drink', 15, '2026-11-26T03:00:00Z'),
    ])
    expect(r).toEqual({ totalMl: 25, count: 2, lastAt: '2026-11-26T05:00:00Z' })
    expect(summarizeDay([ev('refill', 5, '2026-11-26T05:00:00Z')])).toEqual({ totalMl: 0, count: 0, lastAt: null })
  })
})

describe('dailyTotals', () => {
  const now = new Date('2026-11-26T05:00:00Z') // 12:00 Bangkok
  it('returns N days oldest to newest with zero fill and sample flag', () => {
    const t = dailyTotals([
      ev('drink', 20, '2026-11-26T01:00:00Z'),
      ev('drink', 30, '2026-11-24T01:00:00Z'),
      ev('refill', 100, '2026-11-23T01:00:00Z', true),
      ev('drink', 99, '2026-10-01T01:00:00Z'),
    ], 7, now)
    expect(t).toHaveLength(7)
    expect(t[0].day).toBe('2026-11-20')
    expect(t[6]).toEqual({ day: '2026-11-26', ml: 20, count: 1, sample: false })
    expect(t[4]).toEqual({ day: '2026-11-24', ml: 30, count: 1, sample: false })
    expect(t[5]).toEqual({ day: '2026-11-25', ml: 0, count: 0, sample: false })
    expect(t[3]).toEqual({ day: '2026-11-23', ml: 0, count: 0, sample: true })
  })
  it('works for a shifted now', () => {
    const t = dailyTotals([], 30, new Date(now.getTime() - 30 * 86400000))
    expect(t).toHaveLength(30)
    expect(t[29].day).toBe('2026-10-27')
  })
})

describe('periodAverage', () => {
  it('averages all but the last entry, rounded', () => {
    const d = (ml: number) => ({ day: 'x', ml, count: 1, sample: false })
    expect(periodAverage([d(100), d(101), d(50)])).toBe(101)
    expect(periodAverage([d(10), d(999)])).toBe(10)
    expect(periodAverage([d(10)])).toBe(0)
    expect(periodAverage([])).toBe(0)
  })
})
