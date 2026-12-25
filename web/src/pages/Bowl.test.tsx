import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../data/commands', () => ({ sendCommand: vi.fn(), updateCat: vi.fn() }))
vi.mock('../lib/sample', () => ({ insertSampleData: vi.fn(), deleteSampleData: vi.fn() }))

import Bowl from './Bowl'
import { sendCommand, updateCat } from '../data/commands'
import { deleteSampleData, insertSampleData } from '../lib/sample'
import type { LiveData } from '../data/useLiveData'

const now = new Date('2026-11-26T12:10:00Z')
const cat = { id: 1, name: 'ส้มโอ', weight_kg: 4, daily_goal_ml: null, updated_at: '' }
const online = { device_id: 'd', weight_g: 386.4, ssid: 'Galaxy-A54', rssi: -60, updated_at: '2026-11-26T12:09:57Z' }
const reload = vi.fn(async () => {})
const base: LiveData = { cat, status: online, events: [], loading: false, error: null, now, reload }

beforeEach(() => {
  vi.mocked(sendCommand).mockReset().mockResolvedValue('done')
  vi.mocked(updateCat).mockReset().mockResolvedValue(undefined)
  vi.mocked(insertSampleData).mockReset().mockResolvedValue(undefined)
  vi.mocked(deleteSampleData).mockReset().mockResolvedValue(undefined)
  reload.mockClear()
})
afterEach(() => { cleanup(); vi.useRealTimers() })

const flush = () => act(async () => { await Promise.resolve() })

describe('cat card', () => {
  it('shows automatic goal text when no override', () => {
    render(<Bowl data={base} />)
    expect(screen.getByText('ส้มโอ')).toBeInTheDocument()
    expect(screen.getByText('4.0 kg')).toBeInTheDocument()
    expect(screen.getByText('คำนวณจากน้ำหนัก ·')).toBeInTheDocument()
    expect(screen.getByText('200 ml')).toBeInTheDocument()
    expect(screen.queryByText('ตั้งเอง')).toBeNull()
  })

  it('shows the override with a tag', () => {
    render(<Bowl data={{ ...base, cat: { ...cat, daily_goal_ml: 180 } }} />)
    expect(screen.getByText('180 ml')).toBeInTheDocument()
    expect(screen.getByText('ตั้งเอง')).toBeInTheDocument()
    expect(screen.queryByText('คำนวณจากน้ำหนัก ·')).toBeNull()
  })

  it('recomputes the automatic goal live while editing the weight', () => {
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    fireEvent.change(screen.getByLabelText('น้ำหนักตัว (kg)'), { target: { value: '4.3' } })
    expect(screen.getByText('220 ml')).toBeInTheDocument()
  })

  it('saves name, weight and goal through updateCat', async () => {
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    fireEvent.change(screen.getByLabelText('ชื่อ'), { target: { value: 'มะลิ' } })
    fireEvent.change(screen.getByLabelText('น้ำหนักตัว (kg)'), { target: { value: '4.3' } })
    fireEvent.change(screen.getByLabelText('เป้าต่อวัน (ml)'), { target: { value: '250' } })
    fireEvent.click(screen.getByRole('button', { name: 'บันทึก' }))
    await flush()
    expect(updateCat).toHaveBeenCalledWith({ name: 'มะลิ', weight_kg: 4.3, daily_goal_ml: 250 })
  })

  it('empty goal saves null and invalid input blocks save', async () => {
    render(<Bowl data={{ ...base, cat: { ...cat, daily_goal_ml: 180 } }} />)
    fireEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    fireEvent.change(screen.getByLabelText('เป้าต่อวัน (ml)'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'บันทึก' }))
    await flush()
    expect(updateCat).toHaveBeenCalledWith({ name: 'ส้มโอ', weight_kg: 4, daily_goal_ml: null })
    cleanup()
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    fireEvent.change(screen.getByLabelText('น้ำหนักตัว (kg)'), { target: { value: '20' } })
    expect(screen.getByRole('button', { name: 'บันทึก' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('น้ำหนักตัว (kg)'), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText('ชื่อ'), { target: { value: '' } })
    expect(screen.getByRole('button', { name: 'บันทึก' })).toBeDisabled()
  })

  it('cancel restores the display', () => {
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    fireEvent.change(screen.getByLabelText('ชื่อ'), { target: { value: 'มะลิ' } })
    fireEvent.click(screen.getByRole('button', { name: 'ยกเลิก' }))
    expect(screen.getByText('ส้มโอ')).toBeInTheDocument()
    expect(updateCat).not.toHaveBeenCalled()
  })
})

describe('bowl card', () => {
  it('shows status, ssid and water in bowl', () => {
    render(<Bowl data={base} />)
    expect(screen.getByText('ออนไลน์')).toBeInTheDocument()
    expect(screen.getByText('ผ่าน Wi-Fi "Galaxy-A54"')).toBeInTheDocument()
    expect(screen.getByText('386 ml')).toBeInTheDocument()
    expect(screen.getByText('ทำตอนชามว่าง')).toBeInTheDocument()
    expect(screen.queryByText(/PIN/)).toBeNull()
  })

  it('shows 0 ml instead of a negative reading while the bowl is lifted', () => {
    render(<Bowl data={{ ...base, status: { ...online, weight_g: -151.6 } }} />)
    expect(screen.getByText('0 ml')).toBeInTheDocument()
  })

  it('buttons disabled offline', () => {
    const status = { ...online, updated_at: '2026-11-26T11:00:00Z' }
    render(<Bowl data={{ ...base, status }} />)
    expect(screen.getByText('ออฟไลน์')).toBeInTheDocument()
    for (const n of ['เรียกแมว', 'ตั้งศูนย์', 'ปรับเทียบ']) {
      expect(screen.getByRole('button', { name: n })).toBeDisabled()
    }
  })

  it('shows ส่งแล้ว then ชามทำแล้ว then resets after 3 s', async () => {
    vi.useFakeTimers()
    let resolve!: (v: 'done') => void
    vi.mocked(sendCommand).mockReturnValue(new Promise((r) => { resolve = r }))
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'ตั้งศูนย์' }))
    expect(sendCommand).toHaveBeenCalledWith('tare')
    expect(screen.getByRole('button', { name: 'ส่งแล้ว' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'เรียกแมว' })).toBeDisabled()
    await act(async () => { resolve('done') })
    expect(screen.getByRole('button', { name: 'ชามทำแล้ว' })).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(3000) })
    expect(screen.getByRole('button', { name: 'ตั้งศูนย์' })).toBeEnabled()
  })

  it('shows ชามไม่ตอบ on timeout and calls chirp', async () => {
    vi.mocked(sendCommand).mockResolvedValue('timeout')
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'เรียกแมว' }))
    await flush()
    expect(sendCommand).toHaveBeenCalledWith('chirp')
    expect(screen.getByRole('button', { name: 'ชามไม่ตอบ' })).toBeInTheDocument()
  })
})

describe('calibrate dialog', () => {
  const open = () => {
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'ปรับเทียบ' }))
  }

  it('is an accessible modal with focus inside and closes on Escape', () => {
    open()
    const dlg = screen.getByRole('dialog')
    expect(dlg).toHaveAttribute('aria-modal', 'true')
    expect(dlg).toContainElement(document.activeElement as HTMLElement)
    fireEvent.keyDown(dlg, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('rejects invalid grams', () => {
    open()
    const input = screen.getByLabelText('น้ำหนัก (กรัม)')
    for (const v of ['', '0', '-5', 'abc', '5001']) {
      fireEvent.change(input, { target: { value: v } })
      expect(screen.getByRole('button', { name: 'ยืนยัน' })).toBeDisabled()
    }
    expect(sendCommand).not.toHaveBeenCalled()
  })

  it('sends 500 g and closes', async () => {
    open()
    fireEvent.change(screen.getByLabelText('น้ำหนัก (กรัม)'), { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: 'ยืนยัน' }))
    await flush()
    expect(sendCommand).toHaveBeenCalledWith('calibrate', 500)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('cancel closes without sending', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'ยกเลิก' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sendCommand).not.toHaveBeenCalled()
  })
})

describe('fix round 1', () => {
  it('leaves no timer when unmounted while a command is in flight', async () => {
    vi.useFakeTimers()
    let resolve!: (v: 'done') => void
    vi.mocked(sendCommand).mockReturnValue(new Promise((r) => { resolve = r }))
    const { unmount } = render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'ตั้งศูนย์' }))
    unmount()
    await act(async () => { resolve('done') })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('returns focus to the trigger after cancel', () => {
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'ปรับเทียบ' }))
    fireEvent.click(screen.getByRole('button', { name: 'ยกเลิก' }))
    expect(screen.getByRole('button', { name: 'ปรับเทียบ' })).toHaveFocus()
  })

  it('keeps focus off body after confirm (trigger is busy)', async () => {
    vi.mocked(sendCommand).mockReturnValue(new Promise(() => {}))
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'ปรับเทียบ' }))
    fireEvent.change(screen.getByLabelText('น้ำหนัก (กรัม)'), { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: 'ยืนยัน' }))
    await flush()
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'ชาม' }))
  })

  it('shows a weight error for bad input and blocks save', () => {
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    const w = screen.getByLabelText('น้ำหนักตัว (kg)')
    Object.defineProperty(w, 'validity', { value: { badInput: true }, configurable: true })
    fireEvent.change(w, { target: { value: '' } })
    expect(screen.getByText('ใส่ตัวเลข เช่น 4.2')).toBeInTheDocument()
    expect(w).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: 'บันทึก' })).toBeDisabled()
    expect(screen.queryByText(/คำนวณจากน้ำหนัก ·/)).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('bad goal input does not save as automatic', () => {
    render(<Bowl data={{ ...base, cat: { ...cat, daily_goal_ml: 180 } }} />)
    fireEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    const g = screen.getByLabelText('เป้าต่อวัน (ml)')
    Object.defineProperty(g, 'validity', { value: { badInput: true }, configurable: true })
    fireEvent.change(g, { target: { value: '' } })
    expect(screen.getByText(/ใส่ตัวเลข 50–1000/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'บันทึก' })).toBeDisabled()
  })
})

describe('catInput', () => {
  it('distinguishes bad input from empty', async () => {
    const { parseGoal, parseWeight } = await import('../lib/catInput')
    expect(parseGoal('')).toBeNull()
    expect(parseGoal('', true)).toBeUndefined()
    expect(parseWeight('', true)).toBeNull()
    expect(parseWeight('4.25')).toBe(4.3)
  })
})

describe('sample data', () => {
  it('creates and deletes via the right functions with results, then reloads', async () => {
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'สร้างข้อมูลตัวอย่าง 30 วัน' }))
    await flush()
    expect(insertSampleData).toHaveBeenCalledTimes(1)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(screen.getByText('สร้างแล้ว')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'ลบข้อมูลตัวอย่าง' }))
    await flush()
    expect(deleteSampleData).toHaveBeenCalledTimes(1)
    expect(reload).toHaveBeenCalledTimes(2)
    expect(screen.getByText('ลบแล้ว')).toBeInTheDocument()
  })

  it('does not reload when creating sample data fails', async () => {
    vi.mocked(insertSampleData).mockRejectedValue(new Error('เชื่อมต่อไม่ได้'))
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'สร้างข้อมูลตัวอย่าง 30 วัน' }))
    await flush()
    expect(screen.getByText('เชื่อมต่อไม่ได้')).toBeInTheDocument()
    expect(reload).not.toHaveBeenCalled()
  })

  it('shows the error text and disables while running', async () => {
    let reject!: (e: Error) => void
    vi.mocked(insertSampleData).mockReturnValue(new Promise((_, r) => { reject = r }))
    render(<Bowl data={base} />)
    fireEvent.click(screen.getByRole('button', { name: 'สร้างข้อมูลตัวอย่าง 30 วัน' }))
    expect(screen.getByRole('button', { name: 'สร้างข้อมูลตัวอย่าง 30 วัน' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'ลบข้อมูลตัวอย่าง' })).toBeDisabled()
    await act(async () => { reject(new Error('เชื่อมต่อไม่ได้')) })
    expect(screen.getByText('เชื่อมต่อไม่ได้')).toBeInTheDocument()
  })
})
