import { useCallback, useEffect, useRef, useState } from 'react'
import type { CatRow, DeviceStatusRow, EventRow } from '../lib/types'
import { deviceId, supabase } from '../lib/supabase'
import { mergeEvents } from './mergeEvents'

const WINDOW_MS = 60 * 24 * 3600 * 1000
const RETRY_MS = 10_000

export interface LiveData {
  cat: CatRow | null
  status: DeviceStatusRow | null
  events: EventRow[]
  loading: boolean
  error: string | null
  now: Date
  /** Fetch everything again (Realtime may have missed changes). Never rejects. */
  reload: () => Promise<void>
}

const noop = async () => {}

export function useLiveData(): LiveData {
  const [cat, setCat] = useState<CatRow | null>(null)
  const [status, setStatus] = useState<DeviceStatusRow | null>(null)
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState<boolean>(supabase !== null)
  const [error, setError] = useState<string | null>(supabase ? null : 'ยังไม่ได้ตั้งค่า Supabase')
  const [retrying, setRetrying] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const loadRef = useRef<() => Promise<void>>(noop)
  const reload = useCallback(() => loadRef.current(), [])

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const sb = supabase
    if (!sb) return
    let cancelled = false
    let seq = 0
    let loadedOnce = false
    let subscribedOnce = false
    // Realtime changes that arrive while a load is in flight: its snapshot may predate them.
    let inFlight: { added: EventRow[]; removed: Set<number> } | null = null

    const channel = sb
      .channel(`ccat-live-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'events' }, (p) => {
        const row = p.new as EventRow
        if (row.device_id !== deviceId) return
        inFlight?.added.push(row)
        setEvents((prev) => mergeEvents(prev, [row]))
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'events' }, (p) => {
        const id = (p.old as { id?: number }).id
        if (id === undefined) return
        inFlight?.removed.add(id)
        setEvents((prev) => prev.filter((e) => e.id !== id))
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'device_status' }, (p) => {
        const row = p.new as DeviceStatusRow
        if (row.device_id === deviceId) setStatus(row)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'device_status' }, (p) => {
        const row = p.new as DeviceStatusRow
        if (row.device_id === deviceId) setStatus(row)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'cat' }, (p) => {
        setCat(p.new as CatRow)
      })
      .subscribe((state) => {
        if (state !== 'SUBSCRIBED') return
        // The first SUBSCRIBED races the initial load; later ones mean the socket
        // dropped and rejoined, so anything sent in between was missed.
        if (subscribedOnce) void load()
        subscribedOnce = true
      })

    function failed(message: string) {
      setRetrying(true)
      // Once data is on screen keep showing it (the status line turns offline on its
      // own); only an initial load that never succeeded replaces the page with the error.
      if (!loadedOnce) setError(message)
      setLoading(false)
    }

    async function load(): Promise<void> {
      const mine = ++seq
      const buffer = { added: [] as EventRow[], removed: new Set<number>() }
      inFlight = buffer
      const since = new Date(Date.now() - WINDOW_MS).toISOString()
      let results
      try {
        results = await Promise.all([
          sb!.from('cat').select('*').eq('id', 1).maybeSingle(),
          sb!.from('device_status').select('*').eq('device_id', deviceId).maybeSingle(),
          sb!.from('events').select('*').eq('device_id', deviceId).gte('at', since).order('at', { ascending: true }),
        ])
      } catch (e) {
        if (cancelled || mine !== seq) return
        inFlight = null
        failed(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ')
        return
      }
      if (cancelled || mine !== seq) return // a newer load owns the state
      inFlight = null
      const [c, s, e] = results
      const err = c.error ?? s.error ?? e.error
      if (err) {
        failed(err.message)
        return
      }
      const keep = (r: EventRow) => !buffer.removed.has(r.id)
      // The fresh snapshot replaces the list (so rows deleted while Realtime was
      // down disappear), plus whatever Realtime delivered during the fetch.
      const fresh = ((e.data as EventRow[] | null) ?? []).filter(keep)
      loadedOnce = true
      setCat((c.data as CatRow | null) ?? null)
      setStatus((s.data as DeviceStatusRow | null) ?? null)
      setEvents(mergeEvents(fresh, buffer.added.filter(keep)))
      setError(null)
      setRetrying(false)
      setLoading(false)
    }

    function onVisibility() {
      if (document.visibilityState === 'visible') void load()
    }

    loadRef.current = load
    document.addEventListener('visibilitychange', onVisibility)
    void load()

    return () => {
      cancelled = true
      loadRef.current = noop
      document.removeEventListener('visibilitychange', onVisibility)
      void sb.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    if (!retrying) return
    const t = setInterval(() => void reload(), RETRY_MS)
    return () => clearInterval(t)
  }, [retrying, reload])

  return { cat, status, events, loading, error, now, reload }
}
