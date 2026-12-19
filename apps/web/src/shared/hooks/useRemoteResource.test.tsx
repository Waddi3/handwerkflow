import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useRemoteResource } from './useRemoteResource'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('remote company resource', () => {
  it('does not show a stale response when the active company changes', async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const loadFirst = vi.fn(() => first.promise)
    const loadSecond = vi.fn(() => second.promise)

    const { result, rerender } = renderHook(
      ({ resourceKey, load }) => useRemoteResource(resourceKey, load),
      { initialProps: { resourceKey: 'company-one', load: loadFirst } },
    )

    await waitFor(() => expect(loadFirst).toHaveBeenCalledTimes(1))
    rerender({ resourceKey: 'company-two', load: loadSecond })
    expect(result.current.resource.status).toBe('loading')

    await act(async () => {
      first.resolve('old company')
    })
    expect(result.current.resource.status).toBe('loading')

    await act(async () => {
      second.resolve('new company')
    })
    await waitFor(() =>
      expect(result.current.resource).toEqual({ status: 'ready', data: 'new company' }),
    )
  })
})

describe('remote resource lifecycle', () => {
  it('does not resurrect a previous snapshot when returning to the same key', async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const third = deferred<string>()
    const loadA = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(third.promise)
    const loadB = vi.fn<(signal: AbortSignal) => Promise<string>>().mockReturnValue(second.promise)
    const { result, rerender } = renderHook(
      ({ resourceKey, load }) => useRemoteResource(resourceKey, load),
      { initialProps: { resourceKey: 'a', load: loadA } },
    )
    await act(async () => first.resolve('old A'))
    expect(result.current.resource).toEqual({ status: 'ready', data: 'old A' })

    rerender({ resourceKey: 'b', load: loadB })
    await waitFor(() => expect(loadB).toHaveBeenCalledTimes(1))
    const signal = loadB.mock.calls[0]?.[0]
    rerender({ resourceKey: 'a', load: loadA })
    expect(result.current.resource.status).toBe('loading')
    expect(signal?.aborted).toBe(true)
    await act(async () => second.resolve('late B'))
    expect(result.current.resource.status).toBe('loading')
    await act(async () => third.resolve('fresh A'))
    expect(result.current.resource).toEqual({ status: 'ready', data: 'fresh A' })
  })

  it('invalidates a snapshot when the loader changes under the same key', async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const loadFirst = () => first.promise
    const loadSecond = () => second.promise
    const { result, rerender } = renderHook(({ load }) => useRemoteResource('a', load), {
      initialProps: { load: loadFirst },
    })
    await act(async () => first.resolve('old'))
    expect(result.current.resource).toEqual({ status: 'ready', data: 'old' })
    rerender({ load: loadSecond })
    expect(result.current.resource.status).toBe('loading')
    await act(async () => second.resolve('new'))
    expect(result.current.resource).toEqual({ status: 'ready', data: 'new' })
  })

  it('handles synchronous loader errors and allows retry', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => {
        throw new Error('Invalid response')
      })
      .mockResolvedValueOnce('recovered')
    const { result } = renderHook(() => useRemoteResource('a', load))
    await waitFor(() =>
      expect(result.current.resource).toMatchObject({
        status: 'error',
        failure: { code: 'UNEXPECTED_ERROR' },
      }),
    )
    act(() => result.current.reload())
    expect(result.current.resource.status).toBe('loading')
    await waitFor(() =>
      expect(result.current.resource).toEqual({ status: 'ready', data: 'recovered' }),
    )
  })
})
