import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import History from './History'
import type { LiveData } from '../data/useLiveData'
import type { EventRow } from '../lib/types'
afterEach(cleanup)

const now = new Date('2026-11-26T12:10:00Z') // 19:10 Thu 26 Nov, Bangkok
const cat = { id: 1, name: 'ส้มโอ', weight_kg: 4, daily_goal_ml: null, updated_at: '' } // goal 200
let nextId = 1
const drink = (daysAgo: number, ml: number, sample = false, hourUtc = 5): EventRow => ({
  id: nextId++, client_id: `c${nextId}`, device_id: 'd', kind: 'drink', ml, bowl_ml: 300,
  at: new Date(Date.UTC(2026, 10, 26 - daysAgo, hourUtc)).toISOString(), is_sample: sample,
})
const base: LiveData = { cat, status: null, events: [], loading: false, error: null, now, reload: async () => {} }

/** 1 drink per day: today 50 ml, days 1..6 ago 190 ml, days 7..13 ago 180 ml */
function series(opts: { sample?: boolean; prev?: boolean } = {}): EventRow[] {
  const out = [drink(0, 50)]
  for (let i = 1; i <= 6; i++) out.push(drink(i, 190, opts.sample && i === 2))
  if (opts.prev !== false) for (let i = 7; i <= 13; i++) out.push(drink(i, 180))
  return out
}

it('switches between 7 and 30 day bars', () => {
  render(<History data={{ ...base, events: series() }} />)
  expect(screen.getAllByTestId('bar')).toHaveLength(7)
  fireEvent.click(screen.getByRole('button', { name: '30 วัน' }))
  expect(screen.getAllByTestId('bar')).toHaveLength(30)
  fireEvent.click(screen.getByRole('button', { name: '7 วัน' }))
  expect(screen.getAllByTestId('bar')).toHaveLength(7)
})

it('average excludes today and the comparison line uses the previous period', () => {
  render(<History data={{ ...base, events: series() }} />)
  expect(screen.getByTestId('avg')).toHaveTextContent('190')
  expect(screen.getByText('มากกว่าช่วงก่อน 10 ml')).toBeInTheDocument()
  expect(screen.getByText('20 – 26 พ.ย.')).toBeInTheDocument()
})

it('says less than / equal to the previous period', () => {
  const less = series().map((e) => (e.ml === 180 ? { ...e, ml: 200 } : e))
  const { unmount } = render(<History data={{ ...base, events: less }} />)
  expect(screen.getByText('น้อยกว่าช่วงก่อน 10 ml')).toBeInTheDocument()
  unmount()
  const same = series().map((e) => (e.ml === 180 ? { ...e, ml: 190 } : e))
  render(<History data={{ ...base, events: same }} />)
  expect(screen.getByText('เท่ากับช่วงก่อน')).toBeInTheDocument()
})

it('omits the comparison line when the previous period has no drinks', () => {
  render(<History data={{ ...base, events: series({ prev: false }) }} />)
  expect(screen.getByTestId('avg')).toHaveTextContent('190')
  expect(screen.queryByText(/ช่วงก่อน/)).toBeNull()
})

it('shows the sample banner and marks sample bars', () => {
  render(<History data={{ ...base, events: series({ sample: true }) }} />)
  expect(screen.getByText('ข้อมูลตัวอย่าง')).toBeInTheDocument()
  const bars = screen.getAllByTestId('bar')
  expect(bars.filter((b) => b.getAttribute('data-sample') === 'true')).toHaveLength(1)
  expect(bars.filter((b) => b.getAttribute('data-sample') === 'false')).toHaveLength(6)
  expect(screen.getAllByText('ตัวอย่าง')).toHaveLength(1)
})

it('shows no banner without sample days', () => {
  render(<History data={{ ...base, events: series() }} />)
  expect(screen.queryByText('ข้อมูลตัวอย่าง')).toBeNull()
  expect(screen.queryByText('ตัวอย่าง')).toBeNull()
  screen.getAllByTestId('bar').forEach((b) => expect(b).toHaveAttribute('data-sample', 'false'))
})

it('lists days newest first with today labelled', () => {
  render(<History data={{ ...base, events: series() }} />)
  const rows = screen.getAllByTestId('day-row')
  expect(rows).toHaveLength(7)
  expect(rows[0]).toHaveTextContent('วันนี้')
  expect(rows[1]).toHaveTextContent('พ. 25 พ.ย.')
  expect(rows[1]).toHaveTextContent('1 ครั้ง · 190 ml')
})

it('opens a day detail with that day dial and entries, then goes back', () => {
  render(<History data={{ ...base, events: series({ sample: true }) }} />)
  fireEvent.click(screen.getAllByTestId('day-row')[4]) // 22 Nov
  expect(screen.getByRole('img', { name: 'ดื่มแล้ว 190 จาก 200 ml' })).toBeInTheDocument()
  expect(screen.getByText('อาทิตย์ 22 พ.ย.')).toBeInTheDocument()
  expect(screen.getByText('190 ml')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'ประวัติ' }))
  expect(screen.getAllByTestId('bar')).toHaveLength(7)
})

it('shows the sample banner in the detail of a sample day', () => {
  render(<History data={{ ...base, events: series({ sample: true }) }} />)
  fireEvent.click(screen.getAllByTestId('day-row')[2]) // 24 Nov is the sample day
  expect(screen.getByText('ข้อมูลตัวอย่าง')).toBeInTheDocument()
})

it('rounds ml on screen without touching the stored values (15.1 + 15.2)', () => {
  const events = [drink(1, 15.1, false, 3), drink(1, 15.2, false, 4)]
  const { container } = render(<History data={{ ...base, events }} />)
  const rows = screen.getAllByTestId('day-row')
  expect(rows[1]).toHaveTextContent('2 ครั้ง · 30 ml')
  expect(container.textContent).not.toMatch(/\d\.\d/)
  fireEvent.click(rows[1])
  expect(screen.getAllByText('15 ml')).toHaveLength(2)
  expect(container.textContent).not.toMatch(/\d\.\d/)
  expect(events.map((e) => e.ml)).toEqual([15.1, 15.2])
})

it('compares contiguous windows: day -7 belongs to the previous period', () => {
  // current averaged days -6..-1 = 200; previous averaged days -12..-7 = (100 + 5 * 160) / 6 = 150.
  // Day -13 (400) is in neither; the old off-by-one window would have used it and said "equal".
  const events = [drink(0, 50)]
  for (let i = 1; i <= 6; i++) events.push(drink(i, 200))
  events.push(drink(7, 100))
  for (let i = 8; i <= 12; i++) events.push(drink(i, 160))
  events.push(drink(13, 400))
  render(<History data={{ ...base, events }} />)
  expect(screen.getByTestId('avg')).toHaveTextContent('200')
  expect(screen.getByText('มากกว่าช่วงก่อน 50 ml')).toBeInTheDocument()
})

it('30-day view of 30 sample days has no previous period to compare with', () => {
  const events: EventRow[] = []
  for (let i = 1; i <= 30; i++) events.push(drink(i, 190, true))
  render(<History data={{ ...base, events }} />)
  expect(screen.getByText('เท่ากับช่วงก่อน')).toBeInTheDocument() // 7-day view: days -12..-7 are full
  fireEvent.click(screen.getByRole('button', { name: '30 วัน' }))
  expect(screen.getByTestId('avg')).toHaveTextContent('190')
  expect(screen.queryByText(/ช่วงก่อน/)).toBeNull()
})

it('needs drinks on at least half of the previous days to compare', () => {
  const events = [drink(0, 50)]
  for (let i = 1; i <= 6; i++) events.push(drink(i, 190))
  const { unmount } = render(<History data={{ ...base, events: [...events, drink(7, 180), drink(8, 180)] }} />)
  expect(screen.queryByText(/ช่วงก่อน/)).toBeNull() // 2 of 6 previous days
  unmount()
  render(<History data={{ ...base, events: [...events, drink(7, 180), drink(8, 180), drink(9, 180)] }} />)
  expect(screen.getByText('มากกว่าช่วงก่อน 100 ml')).toBeInTheDocument() // 3 of 6: avg 540 / 6 = 90
})

it('shows the empty-day message on a day with only a refill', () => {
  const refill: EventRow = {
    id: nextId++, client_id: 'r1', device_id: 'd', kind: 'refill', ml: 250, bowl_ml: 400,
    at: new Date(Date.UTC(2026, 10, 24, 1)).toISOString(), is_sample: false,
  }
  render(<History data={{ ...base, events: [refill] }} />)
  fireEvent.click(screen.getAllByTestId('day-row')[2]) // 24 Nov
  expect(screen.getByText('ไม่มีรอยจิบในวันนั้น')).toBeInTheDocument()
  expect(screen.getByText('08:00 · เติมน้ำ +250 ml')).toBeInTheDocument()
})
