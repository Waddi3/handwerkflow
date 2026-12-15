import { useEffect, useState } from 'react'

import { getApiError } from '@/shared/lib/api/errors'
import type { ApiFailure } from '@/shared/lib/api/errors'

export type RemoteResource<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; failure: ApiFailure }

interface Snapshot<T> {
  key: string
  revision: number
  resource: RemoteResource<T>
}

export function useRemoteResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [revision, setRevision] = useState(0)
  const [snapshot, setSnapshot] = useState<Snapshot<T> | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted)
          setSnapshot({ key, revision, resource: { status: 'ready', data } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setSnapshot({
            key,
            revision,
            resource: { status: 'error', failure: getApiError(error) },
          })
      },
    )

    return () => controller.abort()
  }, [key, revision, load])

  const resource: RemoteResource<T> =
    snapshot?.key === key && snapshot.revision === revision
      ? snapshot.resource
      : { status: 'loading' }

  function reload() {
    setRevision((previous) => previous + 1)
  }

  return { resource, reload }
}
