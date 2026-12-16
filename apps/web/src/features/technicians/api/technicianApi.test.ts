import { beforeEach, describe, expect, it, vi } from 'vitest'
import { technicianApi } from './technicianApi'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, put: mocks.put },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))
beforeEach(() => {
  const response = { data: { success: true, data: {} } }
  mocks.get.mockReset().mockResolvedValue(response)
  mocks.post.mockReset().mockResolvedValue(response)
  mocks.put.mockReset().mockResolvedValue(response)
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})
describe('technician API contracts', () => {
  it('scopes profile reads, list and eligible members to the workspace', async () => {
    const signal = new AbortController().signal
    await technicianApi.list('c/1', { search: ' Heating ', status: 'active' }, 2, signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c%2F1/technicians', {
      signal,
      params: { page: 2, search: 'Heating', status: 'active' },
    })
    await technicianApi.get('c', 'p/1', signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c/technicians/p%2F1', { signal })
    await technicianApi.me('c', signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c/technicians/me', { signal })
    await technicianApi.eligibleMembers('c', ' Thomas ', 1, signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c/technicians/eligible-members', {
      signal,
      params: { page: 1, search: 'Thomas' },
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })
  it('initializes CSRF for every mutation and preserves local time values', async () => {
    const input = {
      specialization: 'Heating',
      skills: ['Repair'],
      work_phone: null,
      timezone: 'Europe/Berlin',
    }
    const hours = [{ weekday: 1, starts_at: '08:00', ends_at: '12:00' }]
    const period = {
      kind: 'leave' as const,
      starts_at: '2026-12-24T00:00',
      ends_at: '2026-12-28T00:00',
      reason: null,
    }
    await technicianApi.create('c', { ...input, membership_id: 'm' })
    await technicianApi.update('c', 'p', input)
    await technicianApi.updateHours('c', 'p', hours)
    await technicianApi.createPeriod('c', 'p', period)
    await technicianApi.updatePeriod('c', 'p', 'period/1', period)
    await technicianApi.cancelPeriod('c', 'p', 'period/1')
    await technicianApi.deactivate('c', 'p', 'Inactive')
    await technicianApi.reactivate('c', 'p')
    expect(mocks.csrf).toHaveBeenCalledTimes(8)
    expect(mocks.post).toHaveBeenNthCalledWith(1, '/companies/c/technicians', {
      ...input,
      membership_id: 'm',
    })
    expect(mocks.put).toHaveBeenNthCalledWith(1, '/companies/c/technicians/p', input)
    expect(mocks.put).toHaveBeenNthCalledWith(2, '/companies/c/technicians/p/working-hours', {
      working_hours: hours,
    })
    expect(mocks.post).toHaveBeenNthCalledWith(
      2,
      '/companies/c/technicians/p/unavailability',
      period,
    )
    expect(mocks.put).toHaveBeenNthCalledWith(
      3,
      '/companies/c/technicians/p/unavailability/period%2F1',
      period,
    )
    expect(mocks.post).toHaveBeenNthCalledWith(
      3,
      '/companies/c/technicians/p/unavailability/period%2F1/cancel',
      {},
    )
    expect(mocks.post).toHaveBeenNthCalledWith(4, '/companies/c/technicians/p/deactivate', {
      reason: 'Inactive',
    })
    expect(mocks.post).toHaveBeenNthCalledWith(5, '/companies/c/technicians/p/reactivate', {})
  })
  it('preserves date filters and omits empty filters', async () => {
    await technicianApi.availability('c', 'p', { from: '2026-12-24', to: '', status: 'active' }, 3)
    expect(mocks.get).toHaveBeenCalledWith('/companies/c/technicians/p/availability', {
      params: { page: 3, from: '2026-12-24', status: 'active' },
    })
  })
  it('does not send writes if CSRF fails', async () => {
    mocks.csrf.mockRejectedValueOnce(new Error('CSRF failed'))
    await expect(technicianApi.reactivate('c', 'p')).rejects.toThrow('CSRF failed')
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
