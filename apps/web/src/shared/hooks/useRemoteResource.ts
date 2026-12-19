import { useCallback, useEffect, useMemo, useState } from 'react'

import { getApiError } from '@/shared/lib/api/errors'
import type { ApiFailure } from '@/shared/lib/api/errors'

export type RemoteResource<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; failure: ApiFailure }

// The key must include the resource scope (including user/company where relevant).
// Pass a stable loader, normally useCallback with all of its request dependencies.
export function useRemoteResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [revision, setRevision] = useState(0)
  const request = useMemo(() => ({ key, load, revision }), [key, load, revision])
  const [snapshot, setSnapshot] = useState<{
    request: typeof request
    resource: RemoteResource<T>
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve()
      .then(async () => {
        if (controller.signal.aborted) return
        const data = await request.load(controller.signal)
        if (!controller.signal.aborted)
          setSnapshot({ request, resource: { status: 'ready', data } })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setSnapshot({ request, resource: { status: 'error', failure: getApiError(error) } })
      })

    return () => controller.abort()
  }, [request])

  // Compare request identity, not just key equality: A -> B -> A must reload A.
  const resource: RemoteResource<T> =
    snapshot?.request === request ? snapshot.resource : { status: 'loading' }

  const reload = useCallback(() => setRevision((previous) => previous + 1), [])

  return { resource, reload }
}
