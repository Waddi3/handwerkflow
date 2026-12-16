import { field } from '@/features/service-requests/utils/requestForm'
import type { ApiFailure } from '@/shared/lib/api/errors'
import type { AppointmentInput } from '../types/appointments'
import { validCalendarDate } from './calendarDates'

export function appointmentInput(form: FormData, timezone: string): AppointmentInput {
  return {
    starts_at: field(form, 'starts_at'),
    ends_at: field(form, 'ends_at'),
    timezone,
    notes: field(form, 'notes') || null,
    shared_with_customer: form.get('shared_with_customer') === 'on',
  }
}
export function localIntervalValid(start: string, end: string) {
  const pattern = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/
  return (
    pattern.test(start) &&
    pattern.test(end) &&
    validCalendarDate(start.slice(0, 10)) &&
    start.slice(0, 10) === end.slice(0, 10) &&
    start < end
  )
}
export function appointmentFieldError(
  failure: ApiFailure | null,
  name: string,
  message: string,
): string | undefined {
  return failure?.fieldErrors[name]?.length ? message : undefined
}
