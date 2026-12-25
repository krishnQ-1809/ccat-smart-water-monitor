/** `bad` = the browser reported unparseable input (type=number gives value '' then). */
export function parseWeight(text: string, bad = false): number | null {
  if (bad || text.trim() === '') return null
  const n = Number(text)
  return Number.isFinite(n) && n >= 0.5 && n <= 15 ? Math.round(n * 10) / 10 : null
}

/** null = automatic (empty on purpose), undefined = invalid. */
export function parseGoal(text: string, bad = false): number | null | undefined {
  if (bad) return undefined
  if (text.trim() === '') return null
  const n = Number(text)
  return Number.isFinite(n) && n >= 50 && n <= 1000 ? Math.round(n) : undefined
}
