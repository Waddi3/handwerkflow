import { beforeEach, describe, expect, it, vi } from 'vitest'

import { teamApi } from './teamApi'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), csrf: vi.fn() }))

vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, put: mocks.put },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

beforeEach(() => {
  const response = { data: { success: true, message: null, data: { example: true } } }
  mocks.get.mockReset().mockResolvedValue(response)
  mocks.post.mockReset().mockResolvedValue(response)
  mocks.put.mockReset().mockResolvedValue(response)
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})

describe('team API contracts', () => {
  it('uses the company scope, filters, pagination and cancellation signal', async () => {
    const controller = new AbortController()
    await teamApi.listMembers(
      'company/1',
      { search: ' Max ', status: 'active', role: 'technician' },
      2,
      controller.signal,
    )
    expect(mocks.get).toHaveBeenCalledWith('/companies/company%2F1/members', {
      params: { page: 2, search: 'Max', status: 'active', role: 'technician' },
      signal: controller.signal,
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('omits empty filters', async () => {
    await teamApi.listMembers('company-1', { search: ' ', status: '', role: '' }, 1)
    expect(mocks.get).toHaveBeenCalledWith('/companies/company-1/members', { params: { page: 1 } })
  })

  it('loads one scoped membership', async () => {
    const controller = new AbortController()
    await teamApi.getMember('company-1', 'member/1', controller.signal)
    expect(mocks.get).toHaveBeenCalledWith('/companies/company-1/members/member%2F1', {
      signal: controller.signal,
    })
  })

  it('sends only the replacement company roles after CSRF initialization', async () => {
    await teamApi.updateRoles('company-1', 'member-1', ['dispatcher', 'technician'])
    expect(mocks.csrf.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      mocks.put.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.put).toHaveBeenCalledWith('/companies/company-1/members/member-1/roles', {
      roles: ['dispatcher', 'technician'],
    })
  })

  it('uses separate state-changing endpoints after CSRF initialization', async () => {
    await teamApi.deactivate('company-1', 'member-1')
    await teamApi.reactivate('company-1', 'member-1')
    expect(mocks.csrf).toHaveBeenCalledTimes(2)
    expect(mocks.csrf.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      mocks.post.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.csrf.mock.invocationCallOrder[1] ?? Infinity).toBeLessThan(
      mocks.post.mock.invocationCallOrder[1] ?? -Infinity,
    )
    expect(mocks.post).toHaveBeenNthCalledWith(
      1,
      '/companies/company-1/members/member-1/deactivate',
    )
    expect(mocks.post).toHaveBeenNthCalledWith(
      2,
      '/companies/company-1/members/member-1/reactivate',
    )
  })
})
