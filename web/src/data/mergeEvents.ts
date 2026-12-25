import type { EventRow } from '../lib/types'

/** Merge incoming rows into prev: dedupe by id (incoming wins), sort by `at` ascending (then id). */
export function mergeEvents(prev: EventRow[], incoming: EventRow[]): EventRow[] {
  const map = new Map<number, EventRow>()
  for (const r of prev) map.set(r.id, r)
  for (const r of incoming) map.set(r.id, r)
  return [...map.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id - b.id)
}
