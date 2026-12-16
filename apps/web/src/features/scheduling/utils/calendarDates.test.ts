import { describe, expect, it } from 'vitest'
import {
  addDays,
  belongsToDay,
  calendarRange,
  dateInZone,
  moveCalendar,
  rangeDays,
  validCalendarDate,
  validTimezone,
} from './calendarDates'
import { localIntervalValid } from './appointmentForm'

describe('calendar dates and local intervals', () => {
  it('uses a Monday-based week with exclusive end', () => {
    expect(calendarRange('2026-12-23', 'week')).toEqual({ from: '2026-12-21', to: '2026-12-28' })
    expect(rangeDays(calendarRange('2026-12-23', 'agenda'))).toHaveLength(7)
  })
  it('includes adjacent days for the month grid', () => {
    expect(calendarRange('2026-12-15', 'month')).toEqual({ from: '2026-11-30', to: '2027-01-04' })
  })
  it('navigates through year and DST boundaries using plain dates', () => {
    expect(moveCalendar('2026-12-31', 'month', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(moveCalendar('2026-12-31', 'week', 1)).toBe('2027-01-07')
  })
  it('groups UTC appointments in the selected calendar zone', () => {
    expect(dateInZone('2026-12-20T23:30:00Z', 'Europe/Berlin')).toBe('2026-12-21')
    const item = {
      status: 'scheduled' as const,
      starts_at: '2026-12-20T22:30:00Z',
      ends_at: '2026-12-20T23:00:00Z',
      timezone: 'Europe/Berlin',
    }
    expect(belongsToDay(item, '2026-12-20', 'Europe/Berlin')).toBe(true)
    expect(belongsToDay(item, '2026-12-21', 'Europe/Berlin')).toBe(false)
  })
  it('validates plain dates, time zone names and positive same-day intervals', () => {
    expect(validCalendarDate('2026-02-29')).toBe(false)
    expect(validCalendarDate('2028-02-29')).toBe(true)
    expect(validTimezone('Europe/Berlin')).toBe(true)
    expect(validTimezone('Not/AZone')).toBe(false)
    expect(localIntervalValid('2026-12-21T09:00', '2026-12-21T10:00')).toBe(true)
    expect(localIntervalValid('2026-12-21T09:00', '2026-12-22T10:00')).toBe(false)
    expect(localIntervalValid('2026-12-21T10:00', '2026-12-21T09:00')).toBe(false)
  })
})
