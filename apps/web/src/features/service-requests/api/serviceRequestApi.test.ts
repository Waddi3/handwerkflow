import { beforeEach, describe, expect, it, vi } from 'vitest'

import { serviceRequestApi } from './serviceRequestApi'
import type { PublicRequestInput, RequestInput } from '../types/serviceRequests'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), csrf: vi.fn() }))

vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, put: mocks.put },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

const input: RequestInput = {
  subject: 'Heizung',
  description: 'Heizung defekt',
  customer_id: 'customer',
  customer_address_id: 'location',
}
const publicInput: PublicRequestInput = {
  contact_name: 'Anna Beispiel',
  email: 'anna@example.test',
  phone: null,
  street: 'Musterstraße',
  house_number: '10',
  postal_code: '20095',
  city: 'Hamburg',
  country_code: 'DE',
  subject: input.subject,
  description: input.description,
  submission_key: 'a'.repeat(64),
}

beforeEach(() => {
  const response = { data: { success: true, message: null, data: { ok: true } } }
  mocks.get.mockReset().mockResolvedValue(response)
  mocks.post.mockReset().mockResolvedValue(response)
  mocks.put.mockReset().mockResolvedValue(response)
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})

describe('service request API contracts', () => {
  it('passes tenant scope, search, status, source, pagination and abort signal', async () => {
    const signal = new AbortController().signal
    await serviceRequestApi.list(
      'company/1',
      { search: ' Heizung ', status: 'new', source: 'public' },
      2,
      signal,
    )
    expect(mocks.get).toHaveBeenCalledWith('/companies/company%2F1/service-requests', {
      params: { page: 2, search: 'Heizung', status: 'new', source: 'public' },
      signal,
    })
    await serviceRequestApi.get('c', 'request/1', signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c/service-requests/request%2F1', {
      signal,
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('initializes CSRF for private create, update and transition', async () => {
    await serviceRequestApi.create('c', input)
    await serviceRequestApi.update('c', 'r', input)
    await serviceRequestApi.transition('c', 'r', 'hold', {
      reason: 'Waiting',
      expected_resume_date: '2027-01-01',
    })
    expect(mocks.csrf).toHaveBeenCalledTimes(3)
    expect(mocks.post).toHaveBeenNthCalledWith(1, '/companies/c/service-requests', input, {})
    expect(mocks.put).toHaveBeenCalledWith('/companies/c/service-requests/r', input)
    expect(mocks.post).toHaveBeenNthCalledWith(
      2,
      '/companies/c/service-requests/r/transitions/hold',
      {
        reason: 'Waiting',
        expected_resume_date: '2027-01-01',
      },
      {},
    )
  })

  it('resolves a company by slug and sends public intake with the unchanged idempotency key', async () => {
    await serviceRequestApi.getPublicCompany('nord/werk')
    await serviceRequestApi.submitPublic('nord/werk', publicInput)
    expect(mocks.get).toHaveBeenCalledWith('/public/companies/nord%2Fwerk/service-requests', {})
    expect(mocks.post).toHaveBeenCalledWith(
      '/public/companies/nord%2Fwerk/service-requests',
      publicInput,
      {},
    )
    expect(mocks.csrf).toHaveBeenCalledTimes(1)
  })

  it('tracks using a POST body and never includes the token in the URL', async () => {
    const token = 'b'.repeat(64)
    const signal = new AbortController().signal
    await serviceRequestApi.track(token, signal)
    expect(mocks.post).toHaveBeenCalledWith('/public/service-requests/track', { token }, { signal })
    expect(mocks.csrf).toHaveBeenCalledTimes(1)
    expect(mocks.get).not.toHaveBeenCalled()
  })

  it('does not send a tracking request after cancellation during CSRF initialization', async () => {
    const controller = new AbortController()
    mocks.csrf.mockImplementationOnce(async () => {
      controller.abort()
    })
    await expect(serviceRequestApi.track('b'.repeat(64), controller.signal)).rejects.toThrow()
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
