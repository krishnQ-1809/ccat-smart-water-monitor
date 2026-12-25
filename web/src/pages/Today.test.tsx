import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import Today from './Today'
import type { LiveData } from '../data/useLiveData'
import type { EventRow } from '../lib/types'
afterEach(cleanup)

const now = new Date('2026-11-26T12:10:00Z') // 19:10 Bangkok
const cat = { id: 1, name: 'ส้มโอ', weight_kg: 4, daily_goal_ml: null, updated_at: '' }
const ev = (id: number, kind: 'drink' | 'refill', ml: number, at: string): EventRow => ({
  id, client_id: `c${id}`, device_id: 'd', kind, ml, bowl_ml: 300, at, is_sample: false,
})
const base: LiveData = {
  cat, status: { device_id: 'd', weight_g: 386.4, ssid: null, rssi: null, updated_at: '2026-11-26T12:09:57Z' },
  events: [], loading: false, error: null, now, reload: async () => {},
}

it('shows the header with name, Thai date and online status', () => {
  render(<Today data={base} />)
  expect(screen.getByText('ส้มโอ ดื่มวันนี้')).toBeInTheDocument()
  expect(screen.getByText('พฤหัสบดี 26 พ.ย.')).toBeInTheDocument()
  expect(screen.getByText('ชามออนไลน์ · อัปเดต 3 วินาทีก่อน')).toBeInTheDocument()
  expect(screen.getByText('386')).toBeInTheDocument()
})

it('shows the empty line and 0 when nothing was drunk today', () => {
  render(<Today data={{ ...base, events: [ev(1, 'drink', 30, '2026-11-25T12:00:00Z')] }} />)
  expect(screen.getByText('ยังไม่มีรอยจิบวันนี้')).toBeInTheDocument()
  expect(screen.getByText('0')).toBeInTheDocument()
})

it('lists today newest first, with muted refill rows and last sip', () => {
  const events = [
    ev(1, 'drink', 24, '2026-11-26T12:03:00Z'),
    ev(2, 'refill', 250, '2026-11-26T11:00:00Z'),
    ev(3, 'drink', 22, '2026-11-26T10:00:00Z'),
  ]
  render(<Today data={{ ...base, events }} />)
  expect(screen.getByText('18:00 · เติมน้ำ +250 ml')).toBeInTheDocument()
  expect(screen.getByText('24 ml')).toBeInTheDocument()
  expect(screen.getAllByText('19:03').length).toBeGreaterThanOrEqual(2) // last-sip card + row
  expect(screen.getByText('46')).toBeInTheDocument()
  expect(screen.getAllByTestId('sip-tick')).toHaveLength(2)
})

it('shows offline with the last seen time', () => {
  const status = { ...base.status!, updated_at: '2026-11-26T11:00:00Z' }
  render(<Today data={{ ...base, status }} />)
  expect(screen.getByText('ออฟไลน์ · เห็นล่าสุด 18:00')).toBeInTheDocument()
})

it('explains first setup when there is no device status at all', () => {
  render(<Today data={{ ...base, status: null }} />)
  expect(screen.getByText('ยังไม่เคยเห็นชาม')).toBeInTheDocument()
  expect(screen.getByText(/CCat-Setup/)).toBeInTheDocument()
  expect(screen.getAllByText('—')).toHaveLength(2)
})

it('shows loading and error quietly', () => {
  const { rerender } = render(<Today data={{ ...base, loading: true }} />)
  expect(screen.getByText('กำลังโหลด')).toBeInTheDocument()
  rerender(<Today data={{ ...base, error: 'พัง' }} />)
  expect(screen.getByText('พัง')).toBeInTheDocument()
})

it('rounds the total and rows, and never shows a negative bowl', () => {
  const events = [ev(1, 'drink', 15.1, '2026-11-26T10:00:00Z'), ev(2, 'drink', 15.2, '2026-11-26T11:00:00Z')]
  const status = { ...base.status!, weight_g: -152.3 }
  const { container } = render(<Today data={{ ...base, status, events }} />)
  expect(screen.getByText('30')).toBeInTheDocument()
  expect(screen.getAllByText('15 ml')).toHaveLength(2)
  expect(container.textContent).not.toMatch(/\d\.\d/)
  expect(container.textContent).not.toMatch(/-\d/)
  expect(screen.getByText('0')).toBeInTheDocument() // bowl card clamped while lifted
})
