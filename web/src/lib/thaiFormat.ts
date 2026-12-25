const timeFmt = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const longFmt = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok', weekday: 'long', day: 'numeric', month: 'short',
})
const monthFmt = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', month: 'short' })

const SHORT_WEEKDAY = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']

export const hhmm = (iso: string | Date) => timeFmt.format(typeof iso === 'string' ? new Date(iso) : iso)

/** "พฤหัสบดี 26 พ.ย." */
export function thaiDate(d: Date): string {
  const p = Object.fromEntries(longFmt.formatToParts(d).map((x) => [x.type, x.value]))
  return `${String(p.weekday).replace(/^วัน/, '')} ${p.day} ${p.month}`
}

/** A Bangkok day key 'YYYY-MM-DD' to a Date at noon Bangkok time. */
export const dayKeyDate = (key: string) => new Date(`${key}T12:00:00+07:00`)

export const shortWeekday = (key: string) => SHORT_WEEKDAY[dayKeyDate(key).getUTCDay()]

/** "พ. 25 พ.ย." */
export function shortThaiDate(key: string): string {
  const d = dayKeyDate(key)
  return `${shortWeekday(key)} ${Number(key.slice(8))} ${monthFmt.format(d)}`
}

/** "20 พ.ย." for a range header */
export const dayMonth = (key: string) => `${Number(key.slice(8))} ${monthFmt.format(dayKeyDate(key))}`
