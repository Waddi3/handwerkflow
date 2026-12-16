import type { Page } from '@/features/companies/types/companies'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'
import type { ReportFilters, ReportInput, ReportTransition, WorkReport } from '../types/workReports'

function collection(companyId: string) {
  return `/companies/${encodeURIComponent(companyId)}/work-reports`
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
async function mutate(method: 'post' | 'put', path: string, input: object): Promise<WorkReport> {
  await initializeCsrf()
  const response = await apiClient[method]<ApiSuccessResponse<WorkReport>>(path, input)
  return response.data.data
}
export const reportApi = {
  list(companyId: string, filters: ReportFilters, page: number, signal?: AbortSignal) {
    const search = filters.search.trim()
    return get<Page<WorkReport>>(collection(companyId), signal, {
      page,
      scope: filters.scope,
      ...(search ? { search } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.workOrderId ? { work_order_id: filters.workOrderId } : {}),
    })
  },
  get(companyId: string, id: string, signal?: AbortSignal) {
    return get<WorkReport>(record(companyId, id), signal)
  },
  create(companyId: string, input: ReportInput & { work_order_id: string }) {
    return mutate('post', collection(companyId), input)
  },
  update(companyId: string, id: string, input: ReportInput & { version: number }) {
    return mutate('put', record(companyId, id), input)
  },
  transition(
    companyId: string,
    id: string,
    action: ReportTransition,
    input: { version: number; reason: string | null },
  ) {
    return mutate('post', `${record(companyId, id)}/transitions/${action}`, input)
  },
}
