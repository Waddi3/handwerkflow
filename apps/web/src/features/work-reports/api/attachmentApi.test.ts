import { beforeEach, describe, expect, it, vi } from 'vitest'
import { attachmentApi } from './attachmentApi'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({
  apiClient: { get: mocks.get, post: mocks.post, delete: mocks.delete },
}))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

const listing = {
  items: [],
  report_version: 3,
  editable: true,
  max_files: 10,
  max_file_bytes: 10485760,
}
beforeEach(() => {
  for (const fn of [mocks.get, mocks.post, mocks.delete])
    fn.mockReset().mockResolvedValue({ data: { data: listing } })
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})

describe('private work report attachments API', () => {
  it('scopes reads to the company and report', async () => {
    const signal = new AbortController().signal
    expect(await attachmentApi.list('c/1', 'r/2', signal)).toEqual(listing)
    expect(mocks.get).toHaveBeenCalledWith('/companies/c%2F1/work-reports/r%2F2/attachments', {
      signal,
    })
    expect(mocks.csrf).not.toHaveBeenCalled()
  })
  it('uploads multipart data with the current report version', async () => {
    const file = new File(['image'], 'before.png', { type: 'image/png' })
    expect(await attachmentApi.upload('c', 'r', file, 'before', 2)).toEqual(listing)
    expect(mocks.csrf).toHaveBeenCalledTimes(1)
    expect(mocks.post).toHaveBeenCalledWith(
      '/companies/c/work-reports/r/attachments',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    const body = mocks.post.mock.calls[0]?.[1] as FormData
    expect(body.get('file')).toEqual(file)
    expect(body.get('category')).toBe('before')
    expect(body.get('version')).toBe('2')
  })
  it('sends the revision in the authenticated removal request', async () => {
    await attachmentApi.remove('c', 'r', 'a/1', 3)
    expect(mocks.csrf).toHaveBeenCalledTimes(1)
    expect(mocks.delete).toHaveBeenCalledWith('/companies/c/work-reports/r/attachments/a%2F1', {
      data: { version: 3 },
    })
  })
  it('downloads bytes rather than exposing a public storage URL', async () => {
    const blob = new Blob(['pdf'], { type: 'application/pdf' })
    mocks.get.mockResolvedValueOnce({ data: blob })
    expect(await attachmentApi.download('c', 'r', 'a')).toBe(blob)
    expect(mocks.get).toHaveBeenCalledWith('/companies/c/work-reports/r/attachments/a/download', {
      responseType: 'blob',
    })
  })
  it('does not upload if CSRF initialization fails', async () => {
    mocks.csrf.mockRejectedValueOnce(new Error('CSRF failed'))
    await expect(
      attachmentApi.upload('c', 'r', new File(['a'], 'a.png', { type: 'image/png' }), 'before', 2),
    ).rejects.toThrow('CSRF failed')
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
