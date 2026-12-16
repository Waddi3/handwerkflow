import { field } from '@/features/service-requests/utils/requestForm'
import type { ApiFailure } from '@/shared/lib/api/errors'
import type { ReportInput, ReportMaterial, ReportTimeEntry, TimeKind } from '../types/workReports'
export interface TimeRow {
  key: number
  date: string
  kind: TimeKind
  minutes: string
  description: string
}
export interface MaterialRow {
  key: number
  description: string
  quantity: string
  unit: string
}
export function reportFieldError(
  failure: ApiFailure | null,
  name: string,
  message: string,
): string | undefined {
  return failure?.fieldErrors[name]?.length ? message : undefined
}
export function totalMinutes(rows: TimeRow[]) {
  return rows.reduce((total, row) => {
    const value = Number(row.minutes)
    return total + (Number.isInteger(value) && value >= 1 && value <= 1440 ? value : 0)
  }, 0)
}
export function validTimeRows(rows: TimeRow[], today: string) {
  const byDate = new Map<string, number>()
  for (const row of rows) {
    const value = Number(row.minutes)
    const date = new Date(row.date + 'T00:00:00Z')
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== row.date ||
      row.date > today ||
      !/^\d+$/.test(row.minutes) ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > 1440
    )
      return false
    const sum = (byDate.get(row.date) ?? 0) + value
    if (sum > 1440) return false
    byDate.set(row.date, sum)
  }
  return true
}
export function normalizeQuantity(value: string) {
  return value.trim().replace(',', '.')
}
export function validMaterials(rows: MaterialRow[]) {
  return rows.every((row) => {
    const quantity = normalizeQuantity(row.quantity)
    return (
      !!row.description.trim() &&
      !!row.unit.trim() &&
      /^(?:0|[1-9][0-9]{0,5})(?:\.[0-9]{1,3})?$/.test(quantity) &&
      Number(quantity) >= 0.001
    )
  })
}
export function reportInput(
  form: FormData,
  times: TimeRow[],
  materials: MaterialRow[],
): ReportInput {
  const time_entries: ReportTimeEntry[] = times.map((row) => ({
    date: row.date,
    kind: row.kind,
    minutes: Number(row.minutes),
    description: row.description.trim() || null,
  }))
  const material_entries: ReportMaterial[] = materials.map((row) => ({
    description: row.description.trim(),
    quantity: normalizeQuantity(row.quantity),
    unit: row.unit.trim(),
  }))
  return {
    outcome: field(form, 'outcome') === 'completed' ? 'completed' : 'progress',
    summary: field(form, 'summary'),
    notes: field(form, 'notes') || null,
    time_entries,
    materials: material_entries,
  }
}
export function formatDuration(minutes: number, hoursUnit: string, minutesUnit: string) {
  const hours = Math.floor(minutes / 60),
    rest = minutes % 60
  return hours ? `${hours} ${hoursUnit} ${rest} ${minutesUnit}` : `${rest} ${minutesUnit}`
}
