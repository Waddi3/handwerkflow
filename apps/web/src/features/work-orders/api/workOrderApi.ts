import type { Page } from '@/features/companies/types/companies'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  AssignmentInput,
  Technician,
  WorkOrderAction,
  WorkOrderCreateInput,
  WorkOrderDetails,
  WorkOrderFilters,
  WorkOrderInput,
  WorkOrderSummary,
  WorkOrderTransitionInput,
} from '../types/workOrders'

function company(companyId: string) {
  return `/companies/${encodeURIComponent(companyId)}`
}

function collection(companyId: string) {
  return `${company(companyId)}/work-orders`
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

async function post<T>(path: string, data: object): Promise<T> {
  await initializeCsrf()
  const response = await apiClient.post<ApiSuccessResponse<T>>(path, data)
  return response.data.data
}

async function put<T>(path: string, data: object): Promise<T> {
  await initializeCsrf()
  const response = await apiClient.put<ApiSuccessResponse<T>>(path, data)
  return response.data.data
}

export const workOrderApi = {
  list(companyId: string, filters: WorkOrderFilters, page: number, signal?: AbortSignal) {
    const search = filters.search.trim()
    return get<Page<WorkOrderSummary>>(collection(companyId), signal, {
      page,
      scope: filters.scope,
      ...(search ? { search } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.requestId ? { service_request_id: filters.requestId } : {}),
    })
  },
  get(companyId: string, id: string, signal?: AbortSignal) {
    return get<WorkOrderDetails>(record(companyId, id), signal)
  },
  create(companyId: string, input: WorkOrderCreateInput) {
    return post<WorkOrderDetails>(collection(companyId), input)
  },
  update(companyId: string, id: string, input: WorkOrderInput) {
    return put<WorkOrderDetails>(record(companyId, id), input)
  },
  technicians(companyId: string, search: string, page: number, signal?: AbortSignal) {
    return get<Page<Technician>>(`${company(companyId)}/work-order-technicians`, signal, {
      page,
      ...(search.trim() ? { search: search.trim() } : {}),
    })
  },
  assign(companyId: string, id: string, input: AssignmentInput) {
    return put<WorkOrderDetails>(`${record(companyId, id)}/assignment`, input)
  },
  transition(
    companyId: string,
    id: string,
    action: WorkOrderAction,
    input: WorkOrderTransitionInput,
  ) {
    return post<WorkOrderDetails>(
      `${record(companyId, id)}/transitions/${encodeURIComponent(action)}`,
      input,
    )
  },
}
