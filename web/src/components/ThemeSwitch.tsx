import { useState } from 'react'
import { applyTheme, readThemePref, saveThemePref } from '../lib/theme'
import type { ThemePref } from '../lib/theme'

const OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'ตามระบบ' },
  { value: 'light', label: 'สว่าง' },
  { value: 'dark', label: 'มืด' },
]

export default function ThemeSwitch() {
  const [pref, setPref] = useState<ThemePref>(readThemePref)

  const choose = (next: ThemePref) => {
    setPref(next)
    saveThemePref(next)
    applyTheme(next)
  }

  return (
    <div className="seg seg-flush" role="group" aria-label="ธีมของแอป">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          className={pref === o.value ? 'on' : undefined}
          aria-pressed={pref === o.value}
          onClick={() => choose(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
