import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appointmentApi } from './appointmentApi'
import type { CalendarFilters } from '../types/appointments'
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({ apiClient: { get: mocks.get, post: mocks.post } }))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))
const filters: CalendarFilters = {
  from: '2026-12-21',
  to: '2026-12-28',
  timezone: 'Europe/Berlin',
  scope: 'mine',
  status: 'scheduled',
  workOrderId: '',
  membershipId: '',
}
beforeEach(() => {
  mocks.get.mockReset().mockResolvedValue({ data: { success: true, data: {} } })
  mocks.post.mockReset().mockResolvedValue({ data: { success: true, data: {} } })
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})
describe('appointment API', () => {
  it('scopes reads and preserves explicit range and timezone', async () => {
    const signal = new AbortController().signal
    await appointmentApi.list('c/1', filters, 2, signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c%2F1/appointments', {
      signal,
      params: {
        page: 2,
        from: filters.from,
        to: filters.to,
        timezone: filters.timezone,
        scope: 'mine',
        status: 'scheduled',
      },
    })
    await appointmentApi.get('c', 'a/1', signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c/appointments/a%2F1', { signal })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })
  it('loads all calendar pages and deduplicates results', async () => {
    const item = (id: string) => ({ id, starts_at: '2026-12-21T08:00:00Z' })
    const response = (items: ReturnType<typeof item>[], page: number) => ({
      data: {
        data: { items, pagination: { last_page: 2, current_page: page, total: 2, per_page: 50 } },
      },
    })
    mocks.get
      .mockResolvedValueOnce(response([item('1')], 1))
      .mockResolvedValueOnce(response([item('1'), item('2')], 2))
    expect(await appointmentApi.calendar('c', filters)).toEqual({
      items: [item('1'), item('2')],
      total: 2,
      truncated: false,
    })
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })
  it('marks excessive pagination as incomplete', async () => {
    mocks.get.mockResolvedValue({
      data: {
        data: {
          items: [],
          pagination: { last_page: 25, current_page: 1, total: 1201, per_page: 50 },
        },
      },
    })
    expect((await appointmentApi.calendar('c', filters)).truncated).toBe(true)
    expect(mocks.get).toHaveBeenCalledTimes(20)
  })
  it('sends local timestamps and initializes CSRF for each write', async () => {
    const input = {
      starts_at: '2026-12-21T09:00',
      ends_at: '2026-12-21T10:00',
      timezone: 'Europe/Berlin',
      shared_with_customer: false,
      notes: null,
    }
    await appointmentApi.create('c', { ...input, work_order_id: 'w' })
    await appointmentApi.reschedule('c', 'a', { ...input, reason: 'Change' })
    await appointmentApi.cancel('c', 'a', 'Cancelled')
    expect(mocks.csrf).toHaveBeenCalledTimes(3)
    expect(mocks.post).toHaveBeenNthCalledWith(1, '/companies/c/appointments', {
      ...input,
      work_order_id: 'w',
    })
    expect(mocks.post).toHaveBeenNthCalledWith(2, '/companies/c/appointments/a/reschedule', {
      ...input,
      reason: 'Change',
    })
    expect(mocks.post).toHaveBeenNthCalledWith(3, '/companies/c/appointments/a/cancel', {
      reason: 'Cancelled',
    })
  })
  it('does not send writes if CSRF fails', async () => {
    mocks.csrf.mockRejectedValueOnce(new Error('CSRF failed'))
    await expect(appointmentApi.cancel('c', 'a', 'Reason')).rejects.toThrow('CSRF failed')
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
