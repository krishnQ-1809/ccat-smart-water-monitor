import type { CatRow, CommandKind } from '../lib/types'
import { deviceId, requireClient } from '../lib/supabase'

export type CommandOutcome = 'done' | 'error' | 'expired' | 'timeout'

const TIMEOUT_MS = 10_000
const POLL_MS = 2_000

function outcomeOf(result: string | null | undefined): CommandOutcome | null {
  if (result === 'ok') return 'done'
  if (result === 'error') return 'error'
  if (result === 'expired') return 'expired'
  return null
}

export async function sendCommand(kind: CommandKind, arg?: number): Promise<CommandOutcome> {
  const sb = requireClient()
  const { data, error } = await sb
    .from('commands')
    .insert({ device_id: deviceId, kind, arg: arg ?? null })
    .select('id')
    .single()
  if (error) throw error
  const id = (data as { id: number }).id

  return new Promise<CommandOutcome>((resolve) => {
    let finished = false
    const channel = sb
      .channel(`command-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'commands', filter: `id=eq.${id}` },
        (payload) => finish(outcomeOf((payload.new as { result?: string | null }).result)),
      )
      .subscribe()
    async function check(): Promise<CommandOutcome | null> {
      try {
        const { data: row } = await sb.from('commands').select('result').eq('id', id).maybeSingle()
        return outcomeOf((row as { result?: string | null } | null)?.result)
      } catch {
        return null
      }
    }
    const poll = setInterval(async () => finish(await check()), POLL_MS)
    // The last interval poll runs at 8 s, so look once more at 10 s before giving up.
    const timer = setTimeout(async () => {
      clearInterval(poll)
      finish((await check()) ?? 'timeout')
    }, TIMEOUT_MS)

    function finish(outcome: CommandOutcome | null) {
      if (finished || outcome === null) return
      finished = true
      clearInterval(poll)
      clearTimeout(timer)
      void sb.removeChannel(channel)
      resolve(outcome)
    }
  })
}

export async function updateCat(
  patch: Partial<Pick<CatRow, 'name' | 'weight_kg' | 'daily_goal_ml'>>,
): Promise<void> {
  const { error } = await requireClient()
    .from('cat')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', 1)
  if (error) throw error
}
