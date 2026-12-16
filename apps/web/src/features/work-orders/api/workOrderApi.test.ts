import { beforeEach, describe, expect, it, vi } from 'vitest'

import { workOrderApi } from './workOrderApi'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, put: mocks.put },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

beforeEach(() => {
  const response = { data: { success: true, message: null, data: { ok: true } } }
  mocks.get.mockReset().mockResolvedValue(response)
  mocks.post.mockReset().mockResolvedValue(response)
  mocks.put.mockReset().mockResolvedValue(response)
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})

describe('work order API contracts', () => {
  it('scopes list, request filters and detail to selected workspace', async () => {
    const signal = new AbortController().signal
    await workOrderApi.list(
      'company/1',
      { search: ' Heating ', status: 'assigned', scope: 'mine', requestId: 'request-1' },
      2,
      signal,
    )
    expect(mocks.get).toHaveBeenCalledWith('/companies/company%2F1/work-orders', {
      params: {
        page: 2,
        scope: 'mine',
        search: 'Heating',
        status: 'assigned',
        service_request_id: 'request-1',
      },
      signal,
    })
    await workOrderApi.get('c', 'order/1', signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c/work-orders/order%2F1', { signal })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('queries only the dedicated eligible-technician endpoint', async () => {
    const signal = new AbortController().signal
    await workOrderApi.technicians('c', ' Anna ', 3, signal)
    expect(mocks.get).toHaveBeenCalledWith('/companies/c/work-order-technicians', {
      params: { search: 'Anna', page: 3 },
      signal,
    })
  })

  it('initializes CSRF for create, update, assignment and workflow', async () => {
    const input = { title: 'Heating', description: 'Repair heating' }
    await workOrderApi.create('c', { ...input, service_request_id: 'r' })
    await workOrderApi.update('c', 'w', input)
    await workOrderApi.assign('c', 'w', { membership_id: 'm', reason: 'Shift change' })
    await workOrderApi.transition('c', 'w', 'hold', {
      reason: 'Parts',
      expected_resume_date: '2027-01-03',
    })
    expect(mocks.csrf).toHaveBeenCalledTimes(4)
    expect(mocks.post).toHaveBeenNthCalledWith(1, '/companies/c/work-orders', {
      ...input,
      service_request_id: 'r',
    })
    expect(mocks.put).toHaveBeenNthCalledWith(1, '/companies/c/work-orders/w', input)
    expect(mocks.put).toHaveBeenNthCalledWith(2, '/companies/c/work-orders/w/assignment', {
      membership_id: 'm',
      reason: 'Shift change',
    })
    expect(mocks.post).toHaveBeenNthCalledWith(2, '/companies/c/work-orders/w/transitions/hold', {
      reason: 'Parts',
      expected_resume_date: '2027-01-03',
    })
  })

  it('does not send a mutation when CSRF initialization fails', async () => {
    mocks.csrf.mockRejectedValueOnce(new Error('CSRF failed'))
    await expect(workOrderApi.transition('c', 'w', 'start', { reason: null })).rejects.toThrow(
      'CSRF failed',
    )
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
