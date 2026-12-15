import { beforeEach, describe, expect, it, vi } from 'vitest'

import { customerApi } from './customerApi'
import type { CustomerAddressInput, CustomerProfileInput } from '../types/customers'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), csrf: vi.fn() }))

vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, put: mocks.put },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

const profile: CustomerProfileInput = {
  type: 'individual',
  first_name: 'Anna',
  last_name: 'Beispiel',
  business_name: null,
  email: null,
  phone: null,
}
const location: CustomerAddressInput = {
  label: null,
  street: 'Musterstraße',
  house_number: '10',
  postal_code: '20095',
  city: 'Hamburg',
  country_code: 'DE',
}

beforeEach(() => {
  const response = { data: { success: true, message: null, data: { example: true } } }
  mocks.get.mockReset().mockResolvedValue(response)
  mocks.post.mockReset().mockResolvedValue(response)
  mocks.put.mockReset().mockResolvedValue(response)
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})

describe('customer API contracts', () => {
  it('uses the scoped path and serializes the explicit directory filters', async () => {
    const controller = new AbortController()
    await customerApi.listCustomers(
      'company/1',
      { search: ' Anna ', status: 'all', type: 'individual' },
      2,
      controller.signal,
    )
    expect(mocks.get).toHaveBeenCalledWith('/companies/company%2F1/customers', {
      params: { page: 2, status: 'all', search: 'Anna', type: 'individual' },
      signal: controller.signal,
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('loads one scoped customer and the customer service locations', async () => {
    const controller = new AbortController()
    await customerApi.getCustomer('c', 'customer/1', controller.signal)
    await customerApi.listAddresses('c', 'customer/1', 'archived', 2, controller.signal)
    await customerApi.getAddress('c', 'customer/1', 'address/1', controller.signal)
    expect(mocks.get).toHaveBeenNthCalledWith(1, '/companies/c/customers/customer%2F1', {
      signal: controller.signal,
    })
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/companies/c/customers/customer%2F1/addresses', {
      params: { status: 'archived', page: 2 },
      signal: controller.signal,
    })
    expect(mocks.get).toHaveBeenNthCalledWith(
      3,
      '/companies/c/customers/customer%2F1/addresses/address%2F1',
      { signal: controller.signal },
    )
  })

  it('initializes CSRF for create/update customer and sends only the profile', async () => {
    await customerApi.createCustomer('c', profile)
    await customerApi.updateCustomer('c', 'customer-1', profile)
    expect(mocks.csrf).toHaveBeenCalledTimes(2)
    expect(mocks.csrf.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      mocks.post.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.csrf.mock.invocationCallOrder[1] ?? Infinity).toBeLessThan(
      mocks.put.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.post).toHaveBeenCalledWith('/companies/c/customers', profile)
    expect(mocks.put).toHaveBeenCalledWith('/companies/c/customers/customer-1', profile)
  })

  it('initializes CSRF for creating and editing a scoped service address', async () => {
    await customerApi.createAddress('c', 'customer-1', location)
    await customerApi.updateAddress('c', 'customer-1', 'address-1', location)
    expect(mocks.csrf).toHaveBeenCalledTimes(2)
    expect(mocks.post).toHaveBeenCalledWith('/companies/c/customers/customer-1/addresses', location)
    expect(mocks.put).toHaveBeenCalledWith(
      '/companies/c/customers/customer-1/addresses/address-1',
      location,
    )
  })

  it('uses separate CSRF-protected archive and restore operations', async () => {
    await customerApi.archiveCustomer('c', 'customer-1')
    await customerApi.restoreCustomer('c', 'customer-1')
    await customerApi.archiveAddress('c', 'customer-1', 'address-1')
    await customerApi.restoreAddress('c', 'customer-1', 'address-1')
    expect(mocks.csrf).toHaveBeenCalledTimes(4)
    expect(mocks.post).toHaveBeenNthCalledWith(
      1,
      '/companies/c/customers/customer-1/archive',
      undefined,
    )
    expect(mocks.post).toHaveBeenNthCalledWith(
      2,
      '/companies/c/customers/customer-1/restore',
      undefined,
    )
    expect(mocks.post).toHaveBeenNthCalledWith(
      3,
      '/companies/c/customers/customer-1/addresses/address-1/archive',
      undefined,
    )
    expect(mocks.post).toHaveBeenNthCalledWith(
      4,
      '/companies/c/customers/customer-1/addresses/address-1/restore',
      undefined,
    )
  })
})
