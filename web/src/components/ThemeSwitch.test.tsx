import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import ThemeSwitch from './ThemeSwitch'
import { THEME_KEY } from '../lib/theme'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})
afterEach(cleanup)

it('starts on the saved choice and marks it pressed', () => {
  localStorage.setItem(THEME_KEY, 'dark')
  render(<ThemeSwitch />)
  expect(screen.getByRole('button', { name: 'มืด' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'ตามระบบ' })).toHaveAttribute('aria-pressed', 'false')
})

it('switches the page theme and remembers it', () => {
  render(<ThemeSwitch />)
  expect(screen.getByRole('button', { name: 'ตามระบบ' })).toHaveAttribute('aria-pressed', 'true')

  fireEvent.click(screen.getByRole('button', { name: 'มืด' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem(THEME_KEY)).toBe('dark')

  fireEvent.click(screen.getByRole('button', { name: 'สว่าง' }))
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem(THEME_KEY)).toBe('light')

  fireEvent.click(screen.getByRole('button', { name: 'ตามระบบ' }))
  expect(localStorage.getItem(THEME_KEY)).toBeNull()
})
