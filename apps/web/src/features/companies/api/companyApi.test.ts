import { beforeEach, describe, expect, it, vi } from 'vitest'

import { companyApi } from './companyApi'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  csrf: vi.fn(),
}))

vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, put: mocks.put },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

const profile = {
  name: 'Test',
  email: 'office@example.com',
  phone: null,
  street: 'Teststraße',
  house_number: '1',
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

describe('company API contracts', () => {
  it('loads accessible workspaces with pagination and a cancellation signal', async () => {
    const controller = new AbortController()
    await expect(companyApi.listWorkspaces(2, controller.signal)).resolves.toEqual({
      example: true,
    })
    expect(mocks.get).toHaveBeenCalledWith('/workspaces', {
      params: { page: 2 },
      signal: controller.signal,
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('creates a company using a stateful CSRF-protected request', async () => {
    const input = { ...profile, slug: 'test', initial_admin_email: 'admin@example.com' }
    await companyApi.createCompany(input)
    expect(mocks.csrf.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      mocks.post.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.post).toHaveBeenCalledWith('/platform/companies', input)
  })

  it('updates the company profile without a mutable slug', async () => {
    await companyApi.updateCompany('company-1', profile)
    expect(mocks.csrf.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      mocks.put.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.put).toHaveBeenCalledWith('/platform/companies/company-1', profile)
  })

  it('uses the scoped path for internal invitations', async () => {
    const input = { email: 'worker@example.com', roles: ['technician' as const] }
    await companyApi.invite('company', 'company-1', input)
    expect(mocks.post).toHaveBeenCalledWith('/companies/company-1/invitations', input)
  })

  it('uses the platform path for replacement initial invitations', async () => {
    await companyApi.resend('platform', 'company-1', 'invitation-1')
    expect(mocks.post).toHaveBeenCalledWith(
      '/platform/companies/company-1/invitations/invitation-1/resend',
      undefined,
    )
  })

  it('sends the invitation token in the request body, not in the URL', async () => {
    const token = 'a'.repeat(64)
    await companyApi.acceptInvitation(token)
    expect(mocks.csrf.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      mocks.post.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.post).toHaveBeenCalledWith('/invitations/accept', { token })
  })
})
