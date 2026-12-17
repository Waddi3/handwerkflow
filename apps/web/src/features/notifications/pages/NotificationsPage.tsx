import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ClipboardCheck,
  ClipboardList,
  FileText,
  RefreshCw,
} from 'lucide-react'
import { useCallback, useContext, useState } from 'react'
import { Link, Navigate, useOutletContext } from 'react-router'

import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import {
  Badge,
  LocalDate,
  PageHeader,
  Pagination,
  RemotePanel,
} from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { companyErrorMessage } from '@/features/companies/utils/companyErrors'
import { canViewWorkOrders } from '@/features/work-orders/types/workOrders'

import { notificationApi } from '../api/notificationApi'
import { NotificationContext } from '../context/NotificationContext'
import { useNotificationCopy } from '../hooks/useNotificationCopy'
import type { NotificationFilter, NotificationTarget } from '../types/notifications'
import { notificationTargetPath } from '../types/notifications'

const icons = {
  service_request: ClipboardList,
  work_order: ClipboardCheck,
  appointment: CalendarDays,
  work_report: FileText,
} satisfies Record<NotificationTarget, typeof Bell>

export default function NotificationsPage() {
  const workspace = useOutletContext<Workspace>()
  const { session } = useAuth()
  if (!canViewWorkOrders(workspace)) {
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  }
  return (
    <NotificationInbox
      key={JSON.stringify([session.user?.id, workspace.company.id, workspace.membership_id])}
      workspace={workspace}
    />
  )
}

function NotificationInbox({ workspace }: { workspace: Workspace }) {
  const copy = useNotificationCopy()
  const companyCopy = useCompanyCopy()
  const { refresh } = useContext(NotificationContext)
  const companyId = workspace.company.id
  const [status, setStatus] = useState<NotificationFilter>('all')
  const [page, setPage] = useState(1)
  const { pending, failure, run } = useAuthAction()
  const load = useCallback(
    (signal: AbortSignal) => notificationApi.list(companyId, status, page, signal),
    [companyId, status, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([companyId, workspace.membership_id, status, page]),
    load,
  )

  function refreshInbox() {
    reload()
    refresh()
  }

  function changeFilter(filter: NotificationFilter) {
    setStatus(filter)
    setPage(1)
  }

  function markRead(id?: string) {
    void run(async () => {
      if (id === undefined) await notificationApi.readAll(companyId)
      else await notificationApi.read(companyId, id)
      if (status === 'unread') setPage(1)
      refreshInbox()
    })
  }

  return (
    <>
      <PageHeader
        title={copy.title}
        description={workspace.company.name}
        actions={
          <AuthButton type="button" variant="secondary" disabled={pending} onClick={refreshInbox}>
            <RefreshCw size={17} aria-hidden="true" />
            {copy.refresh}
          </AuthButton>
        }
      />
      {failure && <AuthAlert>{companyErrorMessage(failure, companyCopy)}</AuthAlert>}
      <section className="management-surface notification-inbox" aria-label={copy.title}>
        <div className="notification-toolbar">
          <div className="notification-filters">
            <button
              type="button"
              aria-pressed={status === 'all'}
              disabled={pending}
              onClick={() => changeFilter('all')}
            >
              {copy.all}
            </button>
            <button
              type="button"
              aria-pressed={status === 'unread'}
              disabled={pending}
              onClick={() => changeFilter('unread')}
            >
              {copy.unread}
            </button>
          </div>
          <div className="notification-toolbar-actions">
            {resource.status === 'ready' && (
              <span className="notification-unread-label" role="status">
                {copy.unreadCount}: {resource.data.unread_count}
              </span>
            )}
            <AuthButton
              type="button"
              variant="secondary"
              pending={pending}
              disabled={resource.status !== 'ready' || resource.data.unread_count === 0}
              onClick={() => markRead()}
            >
              <CheckCheck size={18} aria-hidden="true" />
              {copy.readAll}
            </AuthButton>
          </div>
        </div>
        <RemotePanel resource={resource} retry={refreshInbox}>
          {({ items, pagination }) => (
            <>
              {items.length > 0 ? (
                <ul className="notification-list">
                  {items.map((item) => {
                    const Icon = icons[item.target_kind] ?? Bell
                    const unread = item.read_at === null
                    const target = notificationTargetPath(companyId, item)
                    return (
                      <li
                        key={item.id}
                        className={
                          unread ? 'notification-row notification-row--unread' : 'notification-row'
                        }
                      >
                        <span className="notification-item-icon">
                          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="notification-item-body">
                          <div className="notification-item-heading">
                            <strong>{copy.types[item.type] ?? copy.unknown}</strong>
                            <Badge tone={unread ? 'success' : 'neutral'}>
                              {unread ? copy.unread : copy.read}
                            </Badge>
                          </div>
                          <LocalDate value={item.created_at} />
                        </div>
                        <div className="notification-item-actions">
                          {target && (
                            <Link className="auth-button auth-button--secondary" to={target}>
                              {copy.open}
                              <ArrowUpRight size={16} aria-hidden="true" />
                            </Link>
                          )}
                          {unread && (
                            <AuthButton
                              type="button"
                              variant="secondary"
                              disabled={pending}
                              onClick={() => markRead(item.id)}
                            >
                              <Check size={17} aria-hidden="true" />
                              {copy.readOne}
                            </AuthButton>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div className="management-empty">
                  <Bell size={32} strokeWidth={1.5} aria-hidden="true" />
                  <p>{status === 'unread' ? copy.emptyUnread : copy.empty}</p>
                </div>
              )}
              <Pagination metadata={pagination} setPage={setPage} />
            </>
          )}
        </RemotePanel>
      </section>
    </>
  )
}
