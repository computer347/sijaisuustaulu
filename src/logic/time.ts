export const DAY_START = 7 * 60
export const DAY_END = 18 * 60

/** Finnish convention: 9.00, 13.45 */
export function fmtTime(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}.${String(m).padStart(2, '0')}`
}

export function parseTime(s: string): number {
  const [h, m] = s.split(/[:.]/).map(Number)
  return h * 60 + m
}

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

/** 1.5 -> "1,5" */
export function fmtHours(h: number): string {
  return (Math.round(h * 10) / 10).toString().replace('.', ',')
}

const WEEKDAYS = ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la']

export function fmtDate(iso: string, withWeekday = true): string {
  const d = new Date(`${iso}T12:00:00`)
  const s = `${d.getDate()}.${d.getMonth() + 1}.`
  return withWeekday ? `${WEEKDAYS[d.getDay()]} ${s}` : s
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd
}
