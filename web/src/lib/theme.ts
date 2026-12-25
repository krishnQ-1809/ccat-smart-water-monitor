// Light / dark theme. The user picks system, light or dark (saved in localStorage);
// <html data-theme> always holds the resolved value so the CSS needs one dark block.
// index.html runs the same logic inline before first paint to avoid a flash.

export type ThemePref = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'ccat-theme'
const BAR_COLOR: Record<Theme, string> = { light: '#f4f6f5', dark: '#0e1314' }
const DARK_QUERY = '(prefers-color-scheme: dark)'

export function readThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function saveThemePref(pref: ThemePref): void {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, pref)
  } catch {
    // private mode or storage disabled: the choice just won't persist
  }
}

export function systemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
}

export function resolveTheme(pref: ThemePref, prefersDark: boolean): Theme {
  if (pref === 'system') return prefersDark ? 'dark' : 'light'
  return pref
}

export function applyTheme(pref: ThemePref, prefersDark = systemPrefersDark()): Theme {
  const theme = resolveTheme(pref, prefersDark)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme])
  return theme
}

/** Re-apply when the OS switches light/dark while the choice is "system". */
export function watchSystemTheme(): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const mq = window.matchMedia(DARK_QUERY)
  const onChange = () => {
    if (readThemePref() === 'system') applyTheme('system', mq.matches)
  }
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
