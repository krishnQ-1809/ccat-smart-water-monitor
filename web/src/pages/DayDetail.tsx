import { ChevronLeft } from 'lucide-react'
import BowlDial from '../components/BowlDial'
import EventList from '../components/EventList'
import SampleBanner from '../components/SampleBanner'
import { bangkokDayKey } from '../lib/intake'
import type { DayTotal } from '../lib/intake'
import { dayKeyDate, thaiDate } from '../lib/thaiFormat'
import type { EventRow } from '../lib/types'

export default function DayDetail({
  day, events, goal, onBack,
}: { day: DayTotal; events: EventRow[]; goal: number; onBack: () => void }) {
  const entries = events
    .filter((e) => bangkokDayKey(e.at) === day.day)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  const sips = entries.filter((e) => e.kind === 'drink').map((e) => ({ at: e.at, ml: e.ml }))
  return (
    <>
      <button type="button" className="back" onClick={onBack}>
        <ChevronLeft size={18} strokeWidth={1.5} aria-hidden="true" />
        ประวัติ
      </button>
      <h1 className="today-title detail-title">{thaiDate(dayKeyDate(day.day))}</h1>
      {day.sample && <SampleBanner />}
      <div className="dial-wrap">
        <BowlDial totalMl={day.ml} goalMl={goal} sips={sips} />
      </div>
      {sips.length === 0 && <p className="quiet center">ไม่มีรอยจิบในวันนั้น</p>}
      <EventList events={entries} />
    </>
  )
}
