import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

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
    const loadFirst = () => first.promise
    const loadSecond = () => second.promise

    const { result, rerender } = renderHook(
      ({ resourceKey, load }) => useRemoteResource(resourceKey, load),
      { initialProps: { resourceKey: 'company-one', load: loadFirst } },
    )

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
