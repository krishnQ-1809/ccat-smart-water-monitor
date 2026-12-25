import type { ReactNode } from 'react'
import BowlDial from '../components/BowlDial'
import type { LiveData } from '../data/useLiveData'
import EventList from '../components/EventList'
import { hhmm, thaiDate } from '../lib/thaiFormat'
import { bangkokDayKey, goalFor, isOnline, summarizeDay } from '../lib/intake'

export default function Today({ data }: { data: LiveData }) {
  const { cat, status, events, loading, error, now } = data
  const name = cat?.name ?? 'แมวของฉัน'
  const goal = cat ? goalFor(cat.weight_kg, cat.daily_goal_ml) : 200

  const header = (statusLine: ReactNode) => (
    <header className="today-head">
      <div className="today-date">{thaiDate(now)}</div>
      <h1 className="today-title">{`${name} ดื่มวันนี้`}</h1>
      {statusLine}
    </header>
  )

  if (loading) {
    return (
      <>
        {header(null)}
        <p className="quiet">กำลังโหลด</p>
      </>
    )
  }
  if (error) {
    return (
      <>
        {header(null)}
        <div className="card quiet">{error}</div>
      </>
    )
  }

  const today = events
    .filter((e) => bangkokDayKey(e.at) === bangkokDayKey(now))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  const drinks = today.filter((e) => e.kind === 'drink')
  const { totalMl, lastAt } = summarizeDay(today)

  let statusLine: ReactNode = null
  if (status) {
    const online = isOnline(status.updated_at, now)
    const secs = Math.max(0, Math.round((now.getTime() - new Date(status.updated_at).getTime()) / 1000))
    statusLine = (
      <div className="status">
        <span className={online ? 'dot' : 'dot off'} />
        {online ? `ชามออนไลน์ · อัปเดต ${secs} วินาทีก่อน` : `ออฟไลน์ · เห็นล่าสุด ${hhmm(status.updated_at)}`}
      </div>
    )
  }

  return (
    <>
      {header(statusLine)}

      {!status && (
        <div className="card setup with-img">
          <img className="setup-img" src="/fountain.webp" width={96} height={72} alt="" />
          <div>
            <div className="setup-title">ยังไม่เคยเห็นชาม</div>
            <ol>
              <li>เสียบไฟชาม</li>
              <li>ต่อ Wi-Fi &quot;CCat-Setup&quot;</li>
              <li>เลือก Wi-Fi และใส่รหัส</li>
            </ol>
          </div>
        </div>
      )}

      <div className="dial-wrap">
        <BowlDial totalMl={totalMl} goalMl={goal} sips={drinks.map((e) => ({ at: e.at, ml: e.ml }))} />
      </div>
      {drinks.length === 0 && <p className="quiet center">ยังไม่มีรอยจิบวันนี้</p>}

      <div className="two">
        <div className="card">
          <div className="lbl">น้ำในชาม</div>
          <div className="big mono">
            {status ? Math.max(0, Math.round(status.weight_g)) : '—'}
            {status && <span className="unit"> ml</span>}
          </div>
        </div>
        <div className="card">
          <div className="lbl">จิบล่าสุด</div>
          <div className="big mono">{lastAt ? hhmm(lastAt) : '—'}</div>
        </div>
      </div>

      <EventList events={today} />
    </>
  )
}
