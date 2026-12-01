import type { IsoDate, Minutes, Weekday } from './types'

const DAY_MS = 24 * 60 * 60 * 1000

/** Parses an ISO date as a local-time Date (noon, to avoid DST edge cases). */
function parse(date: IsoDate): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12)
}

export function toIsoDate(date: Date): IsoDate {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return toIsoDate(new Date(parse(date).getTime() + days * DAY_MS))
}

/** Monday = 0 … Sunday = 6. */
export function weekdayOf(date: IsoDate): Weekday {
  return ((parse(date).getDay() + 6) % 7) as Weekday
}

export function startOfWeek(date: IsoDate): IsoDate {
  return addDays(date, -weekdayOf(date))
}

export function weekDates(date: IsoDate): IsoDate[] {
  const monday = startOfWeek(date)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** "HH:MM" for a minutes-since-midnight value. */
export function formatMinutes(minutes: Minutes): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return `${h}:${m}`
}

/** Shorthand for readable seed data: hm(8, 30) = 510. */
export function hm(hours: number, minutes = 0): Minutes {
  return hours * 60 + minutes
}
