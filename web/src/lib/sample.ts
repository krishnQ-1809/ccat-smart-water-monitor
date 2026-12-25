import type { EventRow } from './types'
import { bangkokDayKey } from './intake'
import { deviceId, requireClient } from './supabase'

export type SampleEvent = Omit<EventRow, 'id'>

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeUuid(rand: () => number): string {
  const b = Array.from({ length: 16 }, () => Math.floor(rand() * 256))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

const BANGKOK_OFFSET_H = 7

export function generateSampleEvents(now: Date, seed: number): SampleEvent[] {
  const rand = mulberry32(seed)
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
  const [y, mo, d] = bangkokDayKey(now).split('-').map(Number)
  const out: SampleEvent[] = []
  let bowl = 0

  for (let back = 30; back >= 1; back--) {
    const midnight = Date.UTC(y, mo - 1, d - back, -BANGKOK_OFFSET_H)
    const at = (minute: number, second: number) =>
      new Date(midnight + minute * 60000 + second * 1000).toISOString()

    const n = int(6, 10)
    const total = int(Math.max(150, n * 8), Math.min(220, n * 35))
    const mls: number[] = Array(n).fill(8)
    let left = total - 8 * n
    while (left > 0) {
      const i = int(0, n - 1)
      if (mls[i] < 35) { mls[i]++; left-- }
    }

    const minutes = new Set<number>()
    while (minutes.size < n) minutes.add(int(7 * 60, 22 * 60))
    const drinkMinutes = [...minutes].sort((a, b) => a - b)

    const level = int(400, 500)
    out.push({
      client_id: makeUuid(rand), device_id: deviceId, kind: 'refill',
      ml: level - bowl, bowl_ml: level, at: at(int(6 * 60, 7 * 60 - 1), int(0, 59)), is_sample: true,
    })
    bowl = level
    drinkMinutes.forEach((m, i) => {
      bowl -= mls[i]
      out.push({
        client_id: makeUuid(rand), device_id: deviceId, kind: 'drink',
        ml: mls[i], bowl_ml: bowl, at: at(m, int(0, 59)), is_sample: true,
      })
    })
  }
  return out
}

export async function deleteSampleData(): Promise<void> {
  const { error } = await requireClient().from('events').delete().eq('is_sample', true).eq('device_id', deviceId)
  if (error) throw error
}

export async function insertSampleData(): Promise<void> {
  const sb = requireClient()
  await deleteSampleData()
  const rows = generateSampleEvents(new Date(), Date.now() & 0xffff)
  const { error } = await sb.from('events').insert(rows)
  if (error) throw error
}
