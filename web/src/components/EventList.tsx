import type { EventRow } from '../lib/types'
import { hhmm } from '../lib/thaiFormat'

/** Day entries, expected newest first. Shared by Today and the day detail. */
export default function EventList({ events }: { events: EventRow[] }) {
  if (events.length === 0) return null
  return (
    <div className="card list">
      {events.map((e) =>
        e.kind === 'drink' ? (
          <div className="row" key={e.id}>
            <span className="mono t">{hhmm(e.at)}</span>
            <span className="mono">{`${Math.round(e.ml)} ml`}</span>
          </div>
        ) : (
          <div className="row refill" key={e.id}>
            <span className="mono">{`${hhmm(e.at)} · เติมน้ำ +${Math.round(e.ml)} ml`}</span>
          </div>
        ),
      )}
    </div>
  )
}
