import { useState } from 'react'
import { ChartColumn, CircleDot, Settings2 } from 'lucide-react'
import Today from './pages/Today'
import History from './pages/History'
import Bowl from './pages/Bowl'
import { useLiveData } from './data/useLiveData'

const TABS = [
  { id: 'today', label: 'วันนี้', Icon: CircleDot, Page: Today },
  { id: 'history', label: 'ประวัติ', Icon: ChartColumn, Page: History },
  { id: 'bowl', label: 'ชามและแมว', Icon: Settings2, Page: Bowl },
] as const

export default function App() {
  const [active, setActive] = useState<(typeof TABS)[number]['id']>('today')
  const data = useLiveData()
  const { Page } = TABS.find((t) => t.id === active)!

  return (
    <>
      <main className="shell">
        <div key={active} className="page-in">
          <Page data={data} />
        </div>
      </main>
      <nav className="tabbar" aria-label="เมนูหลัก">
        <div className="tabbar-inner">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className="tab"
              aria-current={active === id ? 'page' : undefined}
              onClick={() => setActive(id)}
            >
              <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </>
  )
}
