import { beforeEach, describe, expect, it, vi } from 'vitest'

import { notificationApi } from './notificationApi'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({ apiClient: { get: mocks.get, post: mocks.post } }))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.get.mockResolvedValue({ data: { data: { unread_count: 2 } } })
  mocks.post.mockResolvedValue({ data: { data: { unread_count: 0 } } })
  mocks.csrf.mockResolvedValue(undefined)
})

describe('notification API', () => {
  it('scopes list, encodes the company identifier and passes the filter, page and cancellation signal', async () => {
    const signal = new AbortController().signal
    const response = {
      items: [],
      unread_count: 2,
      pagination: { current_page: 2, last_page: 2, per_page: 20, total: 21 },
    }
    mocks.get.mockResolvedValueOnce({ data: { data: response } })
    expect(await notificationApi.list('company/1', 'unread', 2, signal)).toEqual(response)
    expect(mocks.get).toHaveBeenCalledWith('/companies/company%2F1/notifications', {
      params: { status: 'unread', page: 2 },
      signal,
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('reads the scoped unread count without CSRF initialization', async () => {
    const signal = new AbortController().signal
    expect(await notificationApi.unreadCount('c', signal)).toEqual({ unread_count: 2 })
    expect(mocks.get).toHaveBeenCalledWith('/companies/c/notifications/unread-count', { signal })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })

  it('initializes CSRF for each read action and encodes the notification identifier', async () => {
    expect(await notificationApi.read('c', 'n/1')).toEqual({ unread_count: 0 })
    expect(mocks.post).toHaveBeenCalledWith('/companies/c/notifications/n%2F1/read')
    expect(await notificationApi.readAll('c')).toEqual({ unread_count: 0 })
    expect(mocks.post).toHaveBeenCalledWith('/companies/c/notifications/read-all')
    expect(mocks.csrf).toHaveBeenCalledTimes(2)
    expect(mocks.csrf.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.post.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it('does not send a mutation when CSRF initialization fails', async () => {
    mocks.csrf.mockRejectedValueOnce(new Error('CSRF failed'))
    await expect(notificationApi.readAll('c')).rejects.toThrow('CSRF failed')
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
