import { describe, expect, it } from 'vitest'
import { generateSampleEvents } from './sample'
import { bangkokDayKey } from './intake'
import { deviceId } from './supabase'

const NOW = new Date('2026-11-27T05:30:00Z')
const rows = generateSampleEvents(NOW, 42)

const byDay = new Map<string, typeof rows>()
for (const r of rows) {
  const k = bangkokDayKey(r.at)
  byDay.set(k, [...(byDay.get(k) ?? []), r])
}
const bangkokHour = (iso: string) => (new Date(iso).getUTCHours() + 7) % 24
const bangkokMinutes = (iso: string) => bangkokHour(iso) * 60 + new Date(iso).getUTCMinutes()

describe('generateSampleEvents', () => {
  it('labels every row as sample for this device', () => {
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) {
      expect(r.is_sample).toBe(true)
      expect(r.device_id).toBe(deviceId)
    }
  })
  it('skips today and covers the 30 previous Bangkok days', () => {
    const today = bangkokDayKey(NOW)
    expect(byDay.has(today)).toBe(false)
    expect(byDay.size).toBe(30)
    const [y, m, d] = today.split('-').map(Number)
    for (let i = 1; i <= 30; i++) {
      expect(byDay.has(new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10))).toBe(true)
    }
  })
  it('has 6-10 drinks of 8-35 ml totalling 150-220 per day, integers', () => {
    for (const evs of byDay.values()) {
      const drinks = evs.filter((e) => e.kind === 'drink')
      expect(drinks.length).toBeGreaterThanOrEqual(6)
      expect(drinks.length).toBeLessThanOrEqual(10)
      let total = 0
      for (const e of drinks) {
        expect(Number.isInteger(e.ml)).toBe(true)
        expect(e.ml).toBeGreaterThanOrEqual(8)
        expect(e.ml).toBeLessThanOrEqual(35)
        total += e.ml
      }
      expect(total).toBeGreaterThanOrEqual(150)
      expect(total).toBeLessThanOrEqual(220)
    }
  })
  it('has one refill per day before 09:00 and before the first drink', () => {
    for (const evs of byDay.values()) {
      const refills = evs.filter((e) => e.kind === 'refill')
      expect(refills.length).toBe(1)
      expect(bangkokMinutes(refills[0].at)).toBeLessThan(9 * 60)
      const firstDrink = evs.find((e) => e.kind === 'drink')!
      expect(new Date(refills[0].at).getTime()).toBeLessThan(new Date(firstDrink.at).getTime())
    }
  })
  it('has strictly increasing times, drinks 07:00-22:00, non-negative integer bowl_ml', () => {
    const sorted = [...rows].sort((a, b) => a.at.localeCompare(b.at))
    for (let i = 1; i < sorted.length; i++) {
      expect(new Date(sorted[i].at).getTime()).toBeGreaterThan(new Date(sorted[i - 1].at).getTime())
    }
    for (const r of rows) {
      expect(r.bowl_ml).toBeGreaterThanOrEqual(0)
      expect(Number.isInteger(r.bowl_ml)).toBe(true)
      if (r.kind === 'drink') {
        expect(bangkokMinutes(r.at)).toBeGreaterThanOrEqual(7 * 60)
        expect(bangkokMinutes(r.at)).toBeLessThan(22 * 60 + 1)
      }
    }
  })
  it('has unique v4 client_ids', () => {
    const ids = rows.map((r) => r.client_id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    }
  })
  it('is deterministic per seed', () => {
    expect(generateSampleEvents(NOW, 42)).toEqual(rows)
    expect(generateSampleEvents(NOW, 43)).not.toEqual(rows)
  })
})
