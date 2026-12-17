import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { notificationApi } from '../api/notificationApi'
import { NotificationContext } from './NotificationContext'

const pollInterval = 30_000

export function NotificationProvider({
  companyId,
  children,
}: {
  companyId: string
  children: ReactNode
}) {
  // A snapshot stays bound to its company even if this component is reused.
  const [snapshot, setSnapshot] = useState<{ companyId: string; count: number | null } | null>(null)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    let controller: AbortController | null = null
    let stopped = false

    function load() {
      if (stopped) return
      controller?.abort()
      const current = new AbortController()
      controller = current
      void notificationApi.unreadCount(companyId, current.signal).then(
        ({ unread_count }) => {
          if (!stopped && !current.signal.aborted) setSnapshot({ companyId, count: unread_count })
        },
        () => {
          if (!stopped && !current.signal.aborted) setSnapshot({ companyId, count: null })
        },
      )
    }

    function visibleRefresh() {
      if (document.visibilityState === 'visible') load()
    }

    load()
    const timer = window.setInterval(visibleRefresh, pollInterval)
    document.addEventListener('visibilitychange', visibleRefresh)
    return () => {
      stopped = true
      controller?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', visibleRefresh)
    }
  }, [companyId, revision])

  return (
    <NotificationContext.Provider
      value={{
        count: snapshot?.companyId === companyId ? snapshot.count : null,
        refresh,
      }}
    >
      {children}
    </NotificationContext.Provider>
  )
}
