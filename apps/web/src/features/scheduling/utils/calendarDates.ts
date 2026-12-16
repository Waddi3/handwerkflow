import type { CalendarRange, CalendarView, PublicAppointment } from '../types/appointments'

export const defaultCalendarTimezone = 'Europe/Berlin'

export function validCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
export function validTimezone(value: string) {
  if (!value || value.length > 64 || !/^[A-Za-z][A-Za-z0-9_+/-]*$/.test(value)) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}
function utcDate(value: string) {
  return new Date(`${value}T00:00:00Z`)
}
function dayString(value: Date) {
  return value.toISOString().slice(0, 10)
}
export function dateInZone(value: string | Date, timezone: string) {
  const date = typeof value === 'string' ? new Date(value) : value
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: 'year' | 'month' | 'day') =>
    parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}
export function addDays(value: string, days: number) {
  const date = utcDate(value)
  date.setUTCDate(date.getUTCDate() + days)
  return dayString(date)
}
function monday(value: string) {
  return addDays(value, -((utcDate(value).getUTCDay() + 6) % 7))
}
export function calendarRange(anchor: string, view: CalendarView): CalendarRange {
  if (view === 'day') return { from: anchor, to: addDays(anchor, 1) }
  if (view === 'week' || view === 'agenda') {
    const from = monday(anchor)
    return { from, to: addDays(from, 7) }
  }
  const first = anchor.slice(0, 7) + '-01'
  const next = utcDate(first)
  next.setUTCMonth(next.getUTCMonth() + 1)
  const firstNext = dayString(next)
  const to = addDays(monday(addDays(firstNext, -1)), 7)
  return { from: monday(first), to }
}
export function moveCalendar(anchor: string, view: CalendarView, direction: -1 | 1) {
  if (view === 'month') {
    const date = utcDate(anchor.slice(0, 7) + '-01')
    date.setUTCMonth(date.getUTCMonth() + direction)
    return dayString(date)
  }
  return addDays(anchor, direction * (view === 'day' ? 1 : 7))
}
export function rangeDays(range: CalendarRange) {
  const days: string[] = []
  for (let day = range.from; day < range.to; day = addDays(day, 1)) days.push(day)
  return days
}
export function belongsToDay(appointment: PublicAppointment, date: string, timezone: string) {
  const first = dateInZone(appointment.starts_at, timezone)
  const last = dateInZone(new Date(new Date(appointment.ends_at).getTime() - 1), timezone)
  return first <= date && date <= last
}
export function displayDate(date: string, locale: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(utcDate(date))
}
export function timeLabel(
  appointment: PublicAppointment,
  locale: string,
  timezone: string,
  full = false,
) {
  const differentDay =
    dateInZone(appointment.starts_at, timezone) !== dateInZone(appointment.ends_at, timezone)
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    ...(full || differentDay ? { year: 'numeric', month: 'short', day: 'numeric' } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  return `${formatter.format(new Date(appointment.starts_at))} – ${formatter.format(new Date(appointment.ends_at))}`
}
