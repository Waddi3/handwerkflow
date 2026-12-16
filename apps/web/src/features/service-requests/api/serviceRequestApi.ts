import type { Page } from '@/features/companies/types/companies'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  PublicCompany,
  PublicReceipt,
  PublicRequestInput,
  PublicTracking,
  RequestAction,
  RequestDetails,
  RequestFilters,
  RequestInput,
  RequestSummary,
  TransitionInput,
} from '../types/serviceRequests'

function collection(companyId: string) {
  return `/companies/${encodeURIComponent(companyId)}/service-requests`
}

function record(companyId: string, requestId: string) {
  return `${collection(companyId)}/${encodeURIComponent(requestId)}`
}

function publicCompany(slug: string) {
  return `/public/companies/${encodeURIComponent(slug)}/service-requests`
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

async function post<T>(path: string, data: object, signal?: AbortSignal): Promise<T> {
  await initializeCsrf()
  signal?.throwIfAborted()
  const response = await apiClient.post<ApiSuccessResponse<T>>(path, data, signal ? { signal } : {})
  return response.data.data
}

async function put<T>(path: string, data: object): Promise<T> {
  await initializeCsrf()
  const response = await apiClient.put<ApiSuccessResponse<T>>(path, data)
  return response.data.data
}

export const serviceRequestApi = {
  list(companyId: string, filters: RequestFilters, page: number, signal?: AbortSignal) {
    const search = filters.search.trim()
    return get<Page<RequestSummary>>(collection(companyId), signal, {
      page,
      ...(search ? { search } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.source ? { source: filters.source } : {}),
    })
  },
  get(companyId: string, requestId: string, signal?: AbortSignal) {
    return get<RequestDetails>(record(companyId, requestId), signal)
  },
  create(companyId: string, input: RequestInput) {
    return post<RequestDetails>(collection(companyId), input)
  },
  update(companyId: string, requestId: string, input: RequestInput) {
    return put<RequestDetails>(record(companyId, requestId), input)
  },
  transition(companyId: string, requestId: string, action: RequestAction, input: TransitionInput) {
    return post<RequestDetails>(
      `${record(companyId, requestId)}/transitions/${encodeURIComponent(action)}`,
      input,
    )
  },
  getPublicCompany(slug: string, signal?: AbortSignal) {
    return get<PublicCompany>(publicCompany(slug), signal)
  },
  submitPublic(slug: string, input: PublicRequestInput) {
    return post<PublicReceipt>(publicCompany(slug), input)
  },
  track(token: string, signal?: AbortSignal) {
    return post<PublicTracking>('/public/service-requests/track', { token }, signal)
  },
}
