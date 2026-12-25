import { useEffect, useRef, useState } from 'react'

export function parseGrams(text: string): number | null {
  if (text.trim() === '') return null
  const n = Number(text)
  return Number.isFinite(n) && n > 0 && n <= 5000 ? n : null
}

export default function CalibrateDialog({
  onConfirm, onCancel,
}: { onConfirm: (grams: number) => void; onCancel: () => void }) {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const grams = parseGrams(text)

  useEffect(() => { inputRef.current?.focus() }, [])

  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel() }}>
      <div
        className="dialog" role="dialog" aria-modal="true" aria-labelledby="cal-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel()
          if (e.key === 'Tab') {
            const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('input, button:not(:disabled)'))
            const first = items[0]
            const last = items[items.length - 1]
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
          }
        }}
      >
        <h2 id="cal-title" className="dialog-title">ปรับเทียบ</h2>
        <p className="dialog-text">วางของที่รู้น้ำหนักบนชาม แล้วใส่น้ำหนักเป็นกรัม</p>
        <label className="field">
          <span className="lbl">น้ำหนัก (กรัม)</span>
          <input
            ref={inputRef} className="input mono" type="number" inputMode="decimal" min={1} max={5000}
            value={text} onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onCancel}>ยกเลิก</button>
          <button type="button" className="btn primary" disabled={grams === null} onClick={() => grams !== null && onConfirm(grams)}>
            ยืนยัน
          </button>
        </div>
      </div>
    </div>
  )
}
