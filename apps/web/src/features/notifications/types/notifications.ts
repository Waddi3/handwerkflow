import type { Page } from '@/features/companies/types/companies'
import { appointmentPath } from '@/features/scheduling/types/appointments'
import { requestPath } from '@/features/service-requests/types/serviceRequests'
import { workOrderPath } from '@/features/work-orders/types/workOrders'
import { reportPath } from '@/features/work-reports/types/workReports'

export type NotificationType =
  | 'request_received'
  | 'order_assigned'
  | 'order_cancelled'
  | 'appointment_scheduled'
  | 'appointment_rescheduled'
  | 'appointment_cancelled'
  | 'report_submitted'
  | 'report_changes_requested'
  | 'report_approved'
  | 'report_voided'

export type NotificationTarget = 'service_request' | 'work_order' | 'appointment' | 'work_report'
export type NotificationFilter = 'all' | 'unread'

export interface WorkspaceNotification {
  id: string
  type: NotificationType
  target_kind: NotificationTarget
  target_id: string
  created_at: string
  read_at: string | null
}

export interface NotificationCount {
  unread_count: number
}

export type NotificationPage = Page<WorkspaceNotification> & NotificationCount

export function notificationsPath(companyId: string): string {
  return `/app/workspaces/${encodeURIComponent(companyId)}/notifications`
}

export function notificationTargetPath(
  companyId: string,
  item: WorkspaceNotification,
): string | null {
  switch (item.target_kind) {
    case 'service_request':
      return requestPath(companyId, item.target_id)
    case 'work_order':
      return workOrderPath(companyId, item.target_id)
    case 'appointment':
      return appointmentPath(companyId, item.target_id)
    case 'work_report':
      return reportPath(companyId, item.target_id)
    default:
      return null
  }
}
