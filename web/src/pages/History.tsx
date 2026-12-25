import { useState } from 'react'
import BarChart from '../components/BarChart'
import SampleBanner from '../components/SampleBanner'
import type { LiveData } from '../data/useLiveData'
import { bangkokDayKey, dailyTotals, goalFor, periodAverage } from '../lib/intake'
import { dayMonth, shortThaiDate } from '../lib/thaiFormat'
import DayDetail from './DayDetail'

function rangeLabel(first: string, last: string): string {
  const sameMonth = first.slice(0, 7) === last.slice(0, 7)
  return sameMonth ? `${Number(first.slice(8))} – ${dayMonth(last)}` : `${dayMonth(first)} – ${dayMonth(last)}`
}

export default function History({ data }: { data: LiveData }) {
  const { cat, events, loading, error, now } = data
  const [range, setRange] = useState<7 | 30>(7)
  const [selected, setSelected] = useState<string | null>(null)
  const goal = cat ? goalFor(cat.weight_kg, cat.daily_goal_ml) : 200
  const todayKey = bangkokDayKey(now)

  const totals = dailyTotals(events, range, now)

  if (selected) {
    const day = dailyTotals(events, 30, now).find((t) => t.day === selected)
    if (day) return <DayDetail day={day} events={events} goal={goal} onBack={() => setSelected(null)} />
  }

  const head = (
    <header className="today-head">
      <div className="today-date">{rangeLabel(totals[0].day, totals[totals.length - 1].day)}</div>
      <h1 className="today-title">ประวัติการดื่ม</h1>
    </header>
  )
  if (loading) return <>{head}<p className="quiet">กำลังโหลด</p></>
  if (error) return <>{head}<div className="card quiet">{error}</div></>

  const avg = periodAverage(totals)
  // Previous window ends on the first day of this one, so after periodAverage drops
  // its last entry the two averaged spans are contiguous: days -(2r-2)..-r and -(r-1)..-1.
  const prevTotals = dailyTotals(events, range, new Date(now.getTime() - (range - 1) * 86400000))
  const prevDays = prevTotals.slice(0, -1)
  const prevHasDrinks = prevDays.length > 0 && prevDays.filter((t) => t.ml > 0).length * 2 >= prevDays.length
  const diff = avg - periodAverage(prevTotals)
  const compare = diff > 0 ? `มากกว่าช่วงก่อน ${diff} ml` : diff < 0 ? `น้อยกว่าช่วงก่อน ${-diff} ml` : 'เท่ากับช่วงก่อน'
  const anySample = totals.some((t) => t.sample)

  return (
    <>
      {head}
      <div className="seg" role="group" aria-label="ช่วงเวลา">
        {([7, 30] as const).map((r) => (
          <button
            key={r} type="button" className={range === r ? 'on' : undefined}
            aria-pressed={range === r} onClick={() => setRange(r)}
          >
            {`${r} วัน`}
          </button>
        ))}
      </div>

      {anySample && <SampleBanner />}

      <div className="card raised">
        <div className="lbl">เฉลี่ยต่อวัน ไม่นับวันนี้</div>
        <div className="big mono" data-testid="avg">
          {avg}
          <span className="unit"> ml</span>
        </div>
        {prevHasDrinks && <div className="lbl">{compare}</div>}
        <div className="chart-wrap" key={range}>
          <BarChart totals={totals} goal={goal} todayKey={todayKey} />
        </div>
      </div>

      <div className="card list day-list">
        {[...totals].reverse().map((t) => (
          <button type="button" className="day-row" data-testid="day-row" key={t.day} onClick={() => setSelected(t.day)}>
            <span>
              {t.day === todayKey ? 'วันนี้' : shortThaiDate(t.day)}
              {t.sample && <span className="sample-tag">ตัวอย่าง</span>}
            </span>
            <span>
              <span className="s">{`${t.count} ครั้ง · `}</span>
              <span className="mono">{`${Math.round(t.ml)} ml`}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
