import type { Page } from '@/features/companies/types/companies'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'
import type {
  Appointment,
  AppointmentInput,
  CalendarFilters,
  CalendarResult,
} from '../types/appointments'

function collection(companyId: string) {
  return `/companies/${encodeURIComponent(companyId)}/appointments`
}
function record(companyId: string, id: string) {
  return `${collection(companyId)}/${encodeURIComponent(id)}`
}
async function get<T>(
  path: string,
  signal?: AbortSignal,
  params?: Record<string, string | number>,
): Promise<T> {
  const response = await apiClient.get<ApiSuccessResponse<T>>(path, {
    ...(signal ? { signal } : {}),
    ...(params ? { params } : {}),
  })
  return response.data.data
}
async function post(path: string, data: object): Promise<Appointment> {
  await initializeCsrf()
  const response = await apiClient.post<ApiSuccessResponse<Appointment>>(path, data)
  return response.data.data
}
function list(companyId: string, filters: CalendarFilters, page: number, signal?: AbortSignal) {
  return get<Page<Appointment>>(collection(companyId), signal, {
    page,
    from: filters.from,
    to: filters.to,
    timezone: filters.timezone,
    scope: filters.scope,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.workOrderId ? { work_order_id: filters.workOrderId } : {}),
    ...(filters.membershipId ? { membership_id: filters.membershipId } : {}),
  })
}

export const appointmentApi = {
  list,
  async calendar(
    companyId: string,
    filters: CalendarFilters,
    signal?: AbortSignal,
  ): Promise<CalendarResult> {
    const first = await list(companyId, filters, 1, signal)
    const byId = new Map(first.items.map((item) => [item.id, item]))
    // A calendar must not silently display only the first page of reservations.
    // Bound the load for large tenants and show an explicit partial-results warning.
    const limit = Math.min(first.pagination.last_page, 20)
    let total = first.pagination.total
    for (let page = 2; page <= limit; page += 1) {
      signal?.throwIfAborted()
      const next = await list(companyId, filters, page, signal)
      total = Math.max(total, next.pagination.total)
      for (const item of next.items) byId.set(item.id, item)
    }
    const items = [...byId.values()].sort(
      (a, b) => a.starts_at.localeCompare(b.starts_at) || a.id.localeCompare(b.id),
    )
    return { items, total, truncated: items.length < total || first.pagination.last_page > limit }
  },
  get(companyId: string, id: string, signal?: AbortSignal) {
    return get<Appointment>(record(companyId, id), signal)
  },
  create(companyId: string, input: AppointmentInput & { work_order_id: string }) {
    return post(collection(companyId), input)
  },
  reschedule(companyId: string, id: string, input: AppointmentInput & { reason: string }) {
    return post(`${record(companyId, id)}/reschedule`, input)
  },
  cancel(companyId: string, id: string, reason: string) {
    return post(`${record(companyId, id)}/cancel`, { reason })
  },
}
