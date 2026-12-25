import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
afterEach(cleanup)

vi.mock('./data/useLiveData', () => ({
  useLiveData: () => ({
    cat: null, status: null, events: [], loading: false, error: null, now: new Date('2026-11-26T05:00:00Z'),
    reload: async () => {},
  }),
}))

it('shows the three tabs and starts on Today', () => {
  render(<App />)
  expect(screen.getByRole('button', { name: 'วันนี้' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'ประวัติ' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'ชามและแมว' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'แมวของฉัน ดื่มวันนี้' })).toBeInTheDocument()
})

it('switches page when a tab is clicked', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'ประวัติ' }))
  expect(screen.getByRole('heading', { level: 1, name: 'ประวัติการดื่ม' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'ชามและแมว' }))
  expect(screen.getByRole('heading', { level: 1, name: 'ชามและแมว' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'วันนี้' }))
  expect(screen.getByRole('heading', { level: 1, name: 'แมวของฉัน ดื่มวันนี้' })).toBeInTheDocument()
})
