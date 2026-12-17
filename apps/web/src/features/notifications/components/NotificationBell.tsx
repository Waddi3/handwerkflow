import { Bell } from 'lucide-react'
import { useContext } from 'react'
import { NavLink } from 'react-router'

import { NotificationContext } from '../context/NotificationContext'
import { useNotificationCopy } from '../hooks/useNotificationCopy'
import { notificationsPath } from '../types/notifications'

export function NotificationBell({ companyId }: { companyId: string }) {
  const copy = useNotificationCopy()
  const { count } = useContext(NotificationContext)
  const label = count === null ? copy.title : `${copy.title} (${copy.unreadCount}: ${count})`

  return (
    <NavLink
      className="notification-bell"
      to={notificationsPath(companyId)}
      aria-label={label}
      title={label}
    >
      <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
      {count !== null && count > 0 && (
        <span className="notification-count" aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </NavLink>
  )
}
