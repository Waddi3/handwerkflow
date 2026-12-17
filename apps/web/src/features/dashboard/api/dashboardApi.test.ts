import { beforeEach, describe, expect, it, vi } from 'vitest'

import { dashboardApi } from './dashboardApi'

const mocks = vi.hoisted(() => ({ get: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({ apiClient: { get: mocks.get } }))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

beforeEach(() => {
  mocks.get.mockReset().mockResolvedValue({ data: { success: true, data: {} } })
  mocks.csrf.mockReset()
})

describe('dashboard API', () => {
  it('uses the read-only platform route and unwraps the response', async () => {
    const signal = new AbortController().signal
    const response = { companies: { total: 3 } }
    mocks.get.mockResolvedValueOnce({ data: { data: response } })
    expect(await dashboardApi.platform(signal)).toEqual(response)
    expect(mocks.get).toHaveBeenCalledWith('/platform/dashboard', { signal })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('scopes the workspace request, encodes the company identifier and passes its signal', async () => {
    const signal = new AbortController().signal
    await dashboardApi.workspace('company/1', 'mine', signal)
    expect(mocks.get).toHaveBeenCalledWith('/companies/company%2F1/dashboard', {
      params: { scope: 'mine' },
      signal,
    })
    await dashboardApi.workspace('c', 'company')
    expect(mocks.get).toHaveBeenCalledWith('/companies/c/dashboard', {
      params: { scope: 'company' },
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('propagates read failures for the shared remote error state', async () => {
    mocks.get.mockRejectedValueOnce(new Error('Network failed'))
    await expect(dashboardApi.workspace('c', 'mine')).rejects.toThrow('Network failed')
  })
})
