import { describe, expect, it } from 'vitest'
import { mergeEvents } from './mergeEvents'
import type { EventRow } from '../lib/types'

const ev = (id: number, at: string): EventRow => ({
  id, client_id: `c${id}`, device_id: 'ccat-01', kind: 'drink', ml: 10, bowl_ml: 100, at, is_sample: false,
})

describe('mergeEvents', () => {
  it('keeps out-of-order inserts sorted', () => {
    let list = [ev(1, '2026-11-27T01:00:00Z')]
    list = mergeEvents(list, [ev(3, '2026-11-27T03:00:00Z')])
    list = mergeEvents(list, [ev(2, '2026-11-27T02:00:00Z')])
    expect(list.map((e) => e.id)).toEqual([1, 2, 3])
  })
  it('does not duplicate ids', () => {
    const list = mergeEvents([ev(1, '2026-11-27T01:00:00Z')], [ev(1, '2026-11-27T01:00:00Z')])
    expect(list).toHaveLength(1)
  })
  it('sorts mixed +00:00 and fractional Z timestamps by instant', () => {
    const list = mergeEvents(
      [ev(1, '2026-11-27T01:00:00.500Z')],
      [ev(2, '2026-11-27T01:00:00+00:00'), ev(3, '2026-11-27T01:00:00.900000+00:00'), ev(4, '2026-11-27T00:59:59Z')],
    )
    expect(list.map((e) => e.id)).toEqual([4, 2, 1, 3])
  })
})
