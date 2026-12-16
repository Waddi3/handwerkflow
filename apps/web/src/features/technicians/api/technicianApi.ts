import type { Page } from '@/features/companies/types/companies'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  Availability,
  AvailabilityFilters,
  EligibleMember,
  PeriodInput,
  TechnicianFilters,
  TechnicianInput,
  TechnicianProfile,
  UnavailabilityPeriod,
  WeeklySchedule,
  WorkingHour,
} from '../types/technicians'

function collection(companyId: string) {
  return `/companies/${encodeURIComponent(companyId)}/technicians`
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
async function mutate<T>(method: 'post' | 'put', path: string, data: object): Promise<T> {
  await initializeCsrf()
  const response = await apiClient[method]<ApiSuccessResponse<T>>(path, data)
  return response.data.data
}
export const technicianApi = {
  list(companyId: string, filters: TechnicianFilters, page: number, signal?: AbortSignal) {
    return get<Page<TechnicianProfile>>(collection(companyId), signal, {
      page,
      ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    })
  },
  eligibleMembers(companyId: string, search: string, page: number, signal?: AbortSignal) {
    return get<Page<EligibleMember>>(`${collection(companyId)}/eligible-members`, signal, {
      page,
      ...(search.trim() ? { search: search.trim() } : {}),
    })
  },
  me(companyId: string, signal?: AbortSignal) {
    return get<TechnicianProfile>(`${collection(companyId)}/me`, signal)
  },
  get(companyId: string, id: string, signal?: AbortSignal) {
    return get<TechnicianProfile>(record(companyId, id), signal)
  },
  create(companyId: string, input: TechnicianInput & { membership_id: string }) {
    return mutate<TechnicianProfile>('post', collection(companyId), input)
  },
  update(companyId: string, id: string, input: TechnicianInput) {
    return mutate<TechnicianProfile>('put', record(companyId, id), input)
  },
  deactivate(companyId: string, id: string, reason: string) {
    return mutate<TechnicianProfile>('post', `${record(companyId, id)}/deactivate`, { reason })
  },
  reactivate(companyId: string, id: string) {
    return mutate<TechnicianProfile>('post', `${record(companyId, id)}/reactivate`, {})
  },
  availability(
    companyId: string,
    id: string,
    filters: AvailabilityFilters,
    page: number,
    signal?: AbortSignal,
  ) {
    return get<Availability>(`${record(companyId, id)}/availability`, signal, {
      page,
      ...(filters.from ? { from: filters.from } : {}),
      ...(filters.to ? { to: filters.to } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    })
  },
  updateHours(companyId: string, id: string, hours: WorkingHour[]) {
    return mutate<WeeklySchedule>('put', `${record(companyId, id)}/working-hours`, {
      working_hours: hours,
    })
  },
  createPeriod(companyId: string, id: string, input: PeriodInput) {
    return mutate<UnavailabilityPeriod>('post', `${record(companyId, id)}/unavailability`, input)
  },
  updatePeriod(companyId: string, id: string, period: string, input: PeriodInput) {
    return mutate<UnavailabilityPeriod>(
      'put',
      `${record(companyId, id)}/unavailability/${encodeURIComponent(period)}`,
      input,
    )
  },
  cancelPeriod(companyId: string, id: string, period: string) {
    return mutate<UnavailabilityPeriod>(
      'post',
      `${record(companyId, id)}/unavailability/${encodeURIComponent(period)}/cancel`,
      {},
    )
  },
}
