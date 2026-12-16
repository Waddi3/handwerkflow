import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reportApi } from './reportApi'
import type { ReportFilters, ReportInput } from '../types/workReports'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, put: mocks.put },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))
const filters: ReportFilters = {
  search: ' repair ',
  status: 'draft',
  scope: 'mine',
  workOrderId: 'w',
}
const input: ReportInput = {
  outcome: 'progress',
  summary: 'Inspected heating',
  notes: null,
  time_entries: [],
  materials: [],
}
beforeEach(() => {
  for (const fn of [mocks.get, mocks.post, mocks.put])
    fn.mockReset().mockResolvedValue({ data: { data: {} } })
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})
describe('work report API', () => {
  it('scopes reads to the company and encodes identifiers', async () => {
    const signal = new AbortController().signal
    await reportApi.list('c/1', filters, 2, signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c%2F1/work-reports', {
      signal,
      params: { search: 'repair', status: 'draft', scope: 'mine', work_order_id: 'w', page: 2 },
    })
    await reportApi.get('c', 'r/1', signal)
    expect(mocks.get).toHaveBeenLastCalledWith('/companies/c/work-reports/r%2F1', { signal })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })
  it('omits blank filters', async () => {
    await reportApi.list('c', { search: '', status: '', scope: 'all', workOrderId: '' }, 1)
    expect(mocks.get).toHaveBeenCalledWith('/companies/c/work-reports', {
      params: { page: 1, scope: 'all' },
    })
  })
  it('includes revisions and initializes CSRF for all mutations', async () => {
    await reportApi.create('c', { ...input, work_order_id: 'w' })
    await reportApi.update('c', 'r', { ...input, version: 2 })
    await reportApi.transition('c', 'r', 'approve', { version: 3, reason: null })
    expect(mocks.csrf).toHaveBeenCalledTimes(3)
    expect(mocks.post).toHaveBeenNthCalledWith(1, '/companies/c/work-reports', {
      ...input,
      work_order_id: 'w',
    })
    expect(mocks.put).toHaveBeenCalledWith('/companies/c/work-reports/r', { ...input, version: 2 })
    expect(mocks.post).toHaveBeenNthCalledWith(
      2,
      '/companies/c/work-reports/r/transitions/approve',
      { version: 3, reason: null },
    )
  })
  it('prevents writes if CSRF fails', async () => {
    mocks.csrf.mockRejectedValueOnce(new Error('CSRF failed'))
    await expect(reportApi.create('c', { ...input, work_order_id: 'w' })).rejects.toThrow(
      'CSRF failed',
    )
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
