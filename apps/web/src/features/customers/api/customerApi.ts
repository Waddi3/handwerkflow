import type { Page } from '@/features/companies/types/companies'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  Customer,
  CustomerAddress,
  CustomerAddressInput,
  CustomerFilters,
  CustomerProfileInput,
  CustomerStatusFilter,
} from '../types/customers'

const id = encodeURIComponent

function collection(companyId: string): string {
  return `/companies/${id(companyId)}/customers`
}

function customer(companyId: string, customerId: string): string {
  return `${collection(companyId)}/${id(customerId)}`
}

function addresses(companyId: string, customerId: string): string {
  return `${customer(companyId, customerId)}/addresses`
}

function address(companyId: string, customerId: string, addressId: string): string {
  return `${addresses(companyId, customerId)}/${id(addressId)}`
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

async function post<T>(path: string, input?: object): Promise<T> {
  await initializeCsrf()
  const response = await apiClient.post<ApiSuccessResponse<T>>(path, input)
  return response.data.data
}

async function put<T>(path: string, input: object): Promise<T> {
  await initializeCsrf()
  const response = await apiClient.put<ApiSuccessResponse<T>>(path, input)
  return response.data.data
}

export const customerApi = {
  listCustomers(companyId: string, filters: CustomerFilters, page: number, signal?: AbortSignal) {
    const search = filters.search.trim()
    return get<Page<Customer>>(collection(companyId), signal, {
      page,
      status: filters.status,
      ...(search ? { search } : {}),
      ...(filters.type ? { type: filters.type } : {}),
    })
  },
  getCustomer(companyId: string, customerId: string, signal?: AbortSignal) {
    return get<Customer>(customer(companyId, customerId), signal)
  },
  createCustomer(companyId: string, input: CustomerProfileInput) {
    return post<Customer>(collection(companyId), input)
  },
  updateCustomer(companyId: string, customerId: string, input: CustomerProfileInput) {
    return put<Customer>(customer(companyId, customerId), input)
  },
  archiveCustomer(companyId: string, customerId: string) {
    return post<Customer>(`${customer(companyId, customerId)}/archive`)
  },
  restoreCustomer(companyId: string, customerId: string) {
    return post<Customer>(`${customer(companyId, customerId)}/restore`)
  },
  listAddresses(
    companyId: string,
    customerId: string,
    status: CustomerStatusFilter,
    page: number,
    signal?: AbortSignal,
  ) {
    return get<Page<CustomerAddress>>(addresses(companyId, customerId), signal, { page, status })
  },
  getAddress(companyId: string, customerId: string, addressId: string, signal?: AbortSignal) {
    return get<CustomerAddress>(address(companyId, customerId, addressId), signal)
  },
  createAddress(companyId: string, customerId: string, input: CustomerAddressInput) {
    return post<CustomerAddress>(addresses(companyId, customerId), input)
  },
  updateAddress(
    companyId: string,
    customerId: string,
    addressId: string,
    input: CustomerAddressInput,
  ) {
    return put<CustomerAddress>(address(companyId, customerId, addressId), input)
  },
  archiveAddress(companyId: string, customerId: string, addressId: string) {
    return post<CustomerAddress>(`${address(companyId, customerId, addressId)}/archive`)
  },
  restoreAddress(companyId: string, customerId: string, addressId: string) {
    return post<CustomerAddress>(`${address(companyId, customerId, addressId)}/restore`)
  },
}
