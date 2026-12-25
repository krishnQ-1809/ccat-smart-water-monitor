import { useEffect, useRef, useState } from 'react'
import CalibrateDialog from '../components/CalibrateDialog'
import ThemeSwitch from '../components/ThemeSwitch'
import { sendCommand, updateCat } from '../data/commands'
import type { CommandOutcome } from '../data/commands'
import type { LiveData } from '../data/useLiveData'
import { goalFor, isOnline } from '../lib/intake'
import { parseGoal, parseWeight } from '../lib/catInput'
import { insertSampleData, deleteSampleData } from '../lib/sample'

type Key = 'chirp' | 'tare' | 'calibrate'
const OUTCOME_TEXT: Record<CommandOutcome, string> = {
  done: 'ชามทำแล้ว', timeout: 'ชามไม่ตอบ', error: 'ทำไม่สำเร็จ', expired: 'หมดเวลา',
}
const COMMANDS: { key: Key; label: string }[] = [
  { key: 'chirp', label: 'เรียกแมว' },
  { key: 'tare', label: 'ตั้งศูนย์' },
  { key: 'calibrate', label: 'ปรับเทียบ' },
]

export default function Bowl({ data }: { data: LiveData }) {
  const { cat, status, loading, error, now, reload } = data
  const online = status ? isOnline(status.updated_at, now) : false

  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [weight, setWeight] = useState('')
  const [goal, setGoal] = useState('')
  const [weightBad, setWeightBad] = useState(false)
  const [goalBad, setGoalBad] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const [cmd, setCmd] = useState<{ key: Key; text: string; busy: boolean } | null>(null)
  const [dialog, setDialog] = useState(false)
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; clearTimeout(resetTimer.current) }
  }, [])
  const calBtn = useRef<HTMLButtonElement>(null)
  const bowlHead = useRef<HTMLHeadingElement>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !dialog) {
      const b = calBtn.current
      if (b && !b.disabled) b.focus()
      else bowlHead.current?.focus()
    }
    wasOpen.current = dialog
  }, [dialog])

  const [sample, setSample] = useState<{ busy: boolean; text: string | null }>({ busy: false, text: null })

  if (loading) return <><h1 className="page-title">ชามและแมว</h1><p className="quiet">กำลังโหลด</p></>
  if (error) return <><h1 className="page-title">ชามและแมว</h1><div className="card quiet">{error}</div></>

  async function run(key: Key, arg?: number) {
    setDialog(false)
    clearTimeout(resetTimer.current)
    setCmd({ key, text: 'ส่งแล้ว', busy: true })
    let text: string
    try {
      text = OUTCOME_TEXT[await (arg === undefined ? sendCommand(key) : sendCommand(key, arg))]
    } catch {
      text = OUTCOME_TEXT.error
    }
    if (!mounted.current) return
    setCmd({ key, text, busy: false })
    resetTimer.current = setTimeout(() => setCmd(null), 3000)
  }

  async function runSample(kind: 'create' | 'delete') {
    setSample({ busy: true, text: null })
    try {
      await (kind === 'create' ? insertSampleData() : deleteSampleData())
      // Do not rely on hundreds of Realtime messages arriving: fetch the result once.
      await reload()
      setSample({ busy: false, text: kind === 'create' ? 'สร้างแล้ว' : 'ลบแล้ว' })
    } catch (e) {
      setSample({ busy: false, text: e instanceof Error ? e.message : 'ทำไม่สำเร็จ' })
    }
  }

  function startEdit() {
    if (!cat) return
    setName(cat.name)
    setWeight(String(cat.weight_kg))
    setGoal(cat.daily_goal_ml === null ? '' : String(cat.daily_goal_ml))
    setSaveError(null)
    setWeightBad(false)
    setGoalBad(false)
    setEditing(true)
  }

  const trimmed = name.trim()
  const w = parseWeight(weight, weightBad)
  const g = parseGoal(goal, goalBad)
  const valid = trimmed.length > 0 && trimmed.length <= 30 && w !== null && g !== undefined

  async function save() {
    if (!valid || w === null || g === undefined) return
    setSaving(true)
    setSaveError(null)
    try {
      await updateCat({ name: trimmed, weight_kg: w, daily_goal_ml: g })
      setEditing(false)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ')
    }
    setSaving(false)
  }

  const inFlight = cmd?.busy === true

  return (
    <>
      <h1 className="page-title">ชามและแมว</h1>

      <section className="card">
        <div className="card-head">
          <h2 className="lbl">แมว</h2>
          {cat && !editing && <button type="button" className="link" onClick={startEdit}>แก้ไข</button>}
        </div>
        {!cat && <p className="quiet">ยังไม่มีข้อมูลแมว</p>}
        {cat && !editing && (
          <>
            <div className="kv"><span>ชื่อ</span><span>{cat.name}</span></div>
            <div className="kv"><span>น้ำหนักตัว</span><span className="mono">{`${cat.weight_kg.toFixed(1)} kg`}</span></div>
            <div className="kv">
              <span>เป้าต่อวัน</span>
              <span className="kv-val">
                {cat.daily_goal_ml === null && <span className="s">คำนวณจากน้ำหนัก ·</span>}
                <span className="mono">{`${goalFor(cat.weight_kg, cat.daily_goal_ml)} ml`}</span>
                {cat.daily_goal_ml !== null && <span className="sample-tag">ตั้งเอง</span>}
              </span>
            </div>
            <p className="note">เป้าตั้งต้นเป็นค่าอ้างอิงทั่วไป ควรปรับตามคำแนะนำของสัตวแพทย์</p>
          </>
        )}
        {cat && editing && (
          <>
            <label className="kv"><span>ชื่อ</span>
              <input className="input" aria-label="ชื่อ" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="kv"><span>น้ำหนักตัว</span>
              <input
                className="input mono" aria-label="น้ำหนักตัว (kg)" type="number" inputMode="decimal"
                step={0.1} min={0.5} max={15} value={weight} aria-invalid={w === null} aria-describedby={w === null ? 'weight-err' : undefined}
                onChange={(e) => { setWeight(e.target.value); setWeightBad(e.target.validity.badInput) }}
              />
            </label>
            {w === null && <p className="note field-err" id="weight-err">ใส่ตัวเลข เช่น 4.2</p>}
            <label className="kv"><span>เป้าต่อวัน</span>
              <input
                className="input mono" aria-label="เป้าต่อวัน (ml)" type="number" inputMode="numeric"
                step={10} min={50} max={1000} placeholder="อัตโนมัติ" value={goal} aria-invalid={g === undefined} aria-describedby={g === undefined ? 'goal-err' : undefined}
                onChange={(e) => { setGoal(e.target.value); setGoalBad(e.target.validity.badInput) }}
              />
            </label>
            {g === undefined && <p className="note field-err" id="goal-err">ใส่ตัวเลข 50–1000 หรือเว้นว่างเพื่อคำนวณอัตโนมัติ</p>}
            {g === null && (
              <div className="kv hint">
                <span className="s">คำนวณจากน้ำหนัก ·</span>
                <span className="mono">{w === null ? '—' : `${goalFor(w, null)} ml`}</span>
              </div>
            )}
            {saveError && <p className="note">{saveError}</p>}
            <div className="actions">
              <button type="button" className="btn" onClick={() => setEditing(false)}>ยกเลิก</button>
              <button type="button" className="btn primary" disabled={!valid || saving} onClick={save}>บันทึก</button>
            </div>
          </>
        )}
      </section>

      <section className="card raised">
        <h2 className="lbl" ref={bowlHead} tabIndex={-1}>ชาม</h2>
        <div className="device">
          <img className="device-img" src="/fountain.webp" width={560} height={420} alt="น้ำพุ CCat" />
        </div>
        <div className="kv">
          <span className="status-inline"><span className={online ? 'dot' : 'dot off'} />{online ? 'ออนไลน์' : 'ออฟไลน์'}</span>
          {status?.ssid && <span className="s">{`ผ่าน Wi-Fi "${status.ssid}"`}</span>}
        </div>
        <div className="kv">
          <span>น้ำในชาม</span>
          <span className="mono">{status ? `${Math.max(0, Math.round(status.weight_g))} ml` : '—'}</span>
        </div>
        <div className="grid3">
          {COMMANDS.map(({ key, label }) => (
            <div className="cmd" key={key}>
              <button
                type="button" className="btn" ref={key === 'calibrate' ? calBtn : undefined}
                disabled={!online || inFlight}
                onClick={() => (key === 'calibrate' ? setDialog(true) : void run(key))}
              >
                {cmd?.key === key ? cmd.text : label}
              </button>
              <span className="helper">{key === 'tare' ? 'ทำตอนชามว่าง' : ''}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="lbl">เปลี่ยน Wi-Fi ของชาม</h2>
        <p className="note">
          กดปุ่ม BOOT บนชามค้าง 3 วินาที แล้วต่อมือถือเข้า Wi-Fi <span className="mono">CCat-Setup</span>
        </p>
      </section>

      <section className="card">
        <h2 className="lbl">การแสดงผล</h2>
        <ThemeSwitch />
      </section>

      <section className="card">
        <h2 className="lbl">ข้อมูลตัวอย่าง</h2>
        <div className="actions stack">
          <button type="button" className="btn" disabled={sample.busy} onClick={() => void runSample('create')}>
            สร้างข้อมูลตัวอย่าง 30 วัน
          </button>
          <button type="button" className="btn" disabled={sample.busy} onClick={() => void runSample('delete')}>
            ลบข้อมูลตัวอย่าง
          </button>
        </div>
        {sample.text && <p className="note" role="status">{sample.text}</p>}
      </section>

      {dialog && <CalibrateDialog onCancel={() => setDialog(false)} onConfirm={(g2) => void run('calibrate', g2)} />}
    </>
  )
}
