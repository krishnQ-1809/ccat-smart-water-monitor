import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => {
  const results: (string | null)[] = []
  let polls = 0
  // When set, polls at or after this time (fake clock) see 'ok'.
  const late = { okAt: null as number | null }
  const channel = { on: () => channel, subscribe: () => channel }
  const client = {
    channel: () => channel,
    removeChannel: async () => 'ok',
    from: () => ({
      insert: () => ({ select: () => ({ single: async () => ({ data: { id: 7 }, error: null }) }) }),
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            polls++
            const r = late.okAt !== null && Date.now() >= late.okAt ? 'ok' : results.shift() ?? null
            return { data: { result: r }, error: null }
          },
        }),
      }),
    }),
  }
  return { results, late, client, polls: () => polls, reset: () => { polls = 0; results.length = 0; late.okAt = null } }
})

vi.mock('../lib/supabase', () => ({ deviceId: 'ccat-01', supabase: fake.client, requireClient: () => fake.client }))

import { sendCommand } from './commands'

beforeEach(() => { fake.reset(); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

it('polls one last time at the timeout and uses that result', async () => {
  fake.late.okAt = Date.now() + 10_000 // the bowl answers just as the 10 s run out
  const p = sendCommand('chirp')
  await vi.advanceTimersByTimeAsync(10_000)
  await expect(p).resolves.toBe('done')
})

it('resolves timeout when the final poll still has no result', async () => {
  const p = sendCommand('tare')
  await vi.advanceTimersByTimeAsync(10_000)
  await expect(p).resolves.toBe('timeout')
})

it('resolves early when an interval poll sees the result', async () => {
  fake.results.push(null, 'error')
  const p = sendCommand('calibrate', 500)
  await vi.advanceTimersByTimeAsync(4_000)
  await expect(p).resolves.toBe('error')
})
