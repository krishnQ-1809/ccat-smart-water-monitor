import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { EventRow } from '../lib/types'

type Result = { data: unknown; error: { message: string } | null }

const fake = vi.hoisted(() => {
  const db = {
    cat: { id: 1, name: 'ส้มโอ', weight_kg: 4, daily_goal_ml: null, updated_at: '' } as unknown,
    status: null as unknown,
    events: [] as unknown[],
    fail: false,
    eventLoads: 0,
    gate: null as Promise<void> | null, // when set, the events query waits for it
  }
  const handlers: Record<string, (p: { new?: unknown; old?: unknown }) => void> = {}
  let onState: (s: string) => void = () => {}
  const channel = {
    on: (_t: string, f: { event: string; table: string }, cb: (p: { new?: unknown; old?: unknown }) => void) => {
      handlers[`${f.event}:${f.table}`] = cb
      return channel
    },
    subscribe: (cb: (s: string) => void) => { onState = cb; return channel },
  }
  const result = (data: unknown): Result =>
    db.fail ? { data: null, error: { message: 'Failed to fetch' } } : { data, error: null }
  const client = {
    channel: () => channel,
    removeChannel: async () => 'ok',
    from: (table: string) => {
      const q = {
        select: () => q, eq: () => q, gte: () => q, order: () => q,
        maybeSingle: async () => result(table === 'cat' ? db.cat : db.status),
        then: (res: (r: Result) => unknown, rej: (e: unknown) => unknown) => {
          db.eventLoads++
          const snapshot = [...db.events]
          return (db.gate ?? Promise.resolve()).then(() => result(snapshot)).then(res, rej)
        },
      }
      return q
    },
  }
  return { db, handlers, client, state: (s: string) => onState(s) }
})

vi.mock('../lib/supabase', () => ({ deviceId: 'ccat-01', supabase: fake.client, requireClient: () => fake.client }))

import { useLiveData } from './useLiveData'

let n = 0
const ev = (ml: number): EventRow => ({
  id: ++n, client_id: `c${n}`, device_id: 'ccat-01', kind: 'drink', ml, bowl_ml: 300,
  at: new Date(Date.UTC(2026, 10, 26, 3, n)).toISOString(), is_sample: false,
})
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(fake.db, { events: [], fail: false, eventLoads: 0, gate: null })
})
afterEach(() => { vi.useRealTimers() })

it('retries a failed initial load every 10 s and clears the error on success', async () => {
  fake.db.fail = true
  const { result } = renderHook(() => useLiveData())
  await flush()
  expect(result.current.error).toBe('Failed to fetch')
  expect(result.current.loading).toBe(false)
  fake.db.fail = false
  fake.db.events = [ev(12)]
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
  expect(result.current.error).toBeNull()
  expect(result.current.events).toHaveLength(1)
  const loads = fake.db.eventLoads
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
  expect(fake.db.eventLoads).toBe(loads) // no more retries once it worked
})

it('keeps showing loaded data when a later reload fails', async () => {
  fake.db.events = [ev(10)]
  const { result } = renderHook(() => useLiveData())
  await flush()
  fake.db.fail = true
  await act(async () => { await result.current.reload() })
  expect(result.current.error).toBeNull()
  expect(result.current.events).toHaveLength(1)
})

it('refetches when the page becomes visible, dropping rows deleted meanwhile', async () => {
  const a = ev(10)
  const b = ev(20)
  fake.db.events = [a, b]
  const { result } = renderHook(() => useLiveData())
  await flush()
  expect(result.current.events.map((e) => e.id)).toEqual([a.id, b.id])
  fake.db.events = [a] // b deleted while the socket was asleep
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
  })
  expect(result.current.events.map((e) => e.id)).toEqual([a.id])
})

it('refetches on SUBSCRIBED after the first one only', async () => {
  renderHook(() => useLiveData())
  await flush()
  expect(fake.db.eventLoads).toBe(1)
  await act(async () => { fake.state('SUBSCRIBED'); await vi.advanceTimersByTimeAsync(0) })
  expect(fake.db.eventLoads).toBe(1)
  await act(async () => { fake.state('CHANNEL_ERROR'); fake.state('SUBSCRIBED'); await vi.advanceTimersByTimeAsync(0) })
  expect(fake.db.eventLoads).toBe(2)
})

it('keeps a Realtime insert that arrives while a reload is in flight', async () => {
  const a = ev(10)
  fake.db.events = [a]
  const { result } = renderHook(() => useLiveData())
  await flush()
  let open!: () => void
  fake.db.gate = new Promise((r) => { open = r })
  const c = ev(30)
  let done!: Promise<void>
  act(() => { done = result.current.reload() })
  act(() => { fake.handlers['INSERT:events']({ new: c }) })
  await act(async () => { open(); await done })
  expect(result.current.events.map((e) => e.id)).toEqual([a.id, c.id])
})
