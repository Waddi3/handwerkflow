import { field } from '@/features/service-requests/utils/requestForm'
import type { WorkingHour, TechnicianInput } from '../types/technicians'

export function profileInput(form: FormData): TechnicianInput {
  return {
    specialization: field(form, 'specialization') || null,
    skills: field(form, 'skills')
      .split(/\r?\n/)
      .map((skill) => skill.trim())
      .filter(Boolean),
    work_phone: field(form, 'work_phone') || null,
    timezone: field(form, 'timezone'),
  }
}
export function validSkills(skills: string[]): boolean {
  return (
    skills.length <= 20 &&
    skills.every((skill) => skill.length <= 80) &&
    new Set(skills.map((skill) => skill.toLocaleLowerCase())).size === skills.length
  )
}
export function validHours(hours: WorkingHour[]): boolean {
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/
  if (
    hours.length > 28 ||
    hours.some(
      (row) =>
        !Number.isInteger(row.weekday) ||
        row.weekday < 1 ||
        row.weekday > 7 ||
        !time.test(row.starts_at) ||
        !time.test(row.ends_at) ||
        row.starts_at >= row.ends_at,
    )
  )
    return false
  const sorted = [...hours].sort(
    (a, b) => a.weekday - b.weekday || a.starts_at.localeCompare(b.starts_at),
  )
  return sorted.every((row, i) => {
    const previous = sorted[i - 1]
    return !previous || previous.weekday !== row.weekday || previous.ends_at <= row.starts_at
  })
}
export function localTimestamp(value: string): string {
  return value.replace('T', ' ')
}
