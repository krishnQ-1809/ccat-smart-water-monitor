import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { THEME_KEY, applyTheme, readThemePref, resolveTheme, saveThemePref } from './theme'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.head.innerHTML = '<meta name="theme-color" content="#000000">'
})
afterEach(() => localStorage.clear())

describe('readThemePref', () => {
  it('defaults to system when nothing is stored', () => {
    expect(readThemePref()).toBe('system')
  })
  it('returns a stored light or dark choice', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    expect(readThemePref()).toBe('dark')
    localStorage.setItem(THEME_KEY, 'light')
    expect(readThemePref()).toBe('light')
  })
  it('ignores anything else that is stored', () => {
    localStorage.setItem(THEME_KEY, 'purple')
    expect(readThemePref()).toBe('system')
  })
})

describe('resolveTheme', () => {
  it('follows the system only when the choice is system', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('applyTheme', () => {
  it('sets data-theme on <html> and the browser bar colour', () => {
    applyTheme('dark', false)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', '#0e1314')
    applyTheme('system', false)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', '#f4f6f5')
  })
})

describe('saveThemePref', () => {
  it('stores light and dark, and clears the key for system', () => {
    saveThemePref('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    saveThemePref('system')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })
})
