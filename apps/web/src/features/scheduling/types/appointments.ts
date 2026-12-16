import type { Workspace } from '@/features/companies/types/companies'
import type { WorkOrderStatus, WorkOrderSummary } from '@/features/work-orders/types/workOrders'

export const calendarViews = ['day', 'week', 'month', 'agenda'] as const
export type CalendarView = (typeof calendarViews)[number]
export type AppointmentStatus = 'scheduled' | 'cancelled'
export interface PublicAppointment {
  status: AppointmentStatus
  starts_at: string
  ends_at: string
  timezone: string
}
export interface AppointmentSnapshot extends PublicAppointment {
  local_starts_at: string
  local_ends_at: string
  shared_with_customer: boolean
  notes: string | null
}
export interface AppointmentEvent {
  action: 'create' | 'reschedule' | 'cancel'
  previous: AppointmentSnapshot | null
  current: AppointmentSnapshot
  reason: string | null
  actor_id: string | null
  created_at: string | null
}
export interface Appointment extends AppointmentSnapshot {
  id: string
  work_order_id: string
  service_request_id: string
  work_order_title: string
  work_order_status: WorkOrderStatus
  technician_id: string
  membership_id: string
  technician_name: string
  contact_name: string
  street: string
  house_number: string | null
  postal_code: string
  city: string
  country_code: string
  created_at: string | null
  updated_at: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  can_cancel: boolean
  can_reschedule: boolean
  history?: AppointmentEvent[]
}
export interface AppointmentInput {
  starts_at: string
  ends_at: string
  timezone: string
  shared_with_customer: boolean
  notes: string | null
}
export interface CalendarRange {
  from: string
  to: string
}
export interface CalendarFilters extends CalendarRange {
  timezone: string
  scope: 'all' | 'mine'
  status: AppointmentStatus | ''
  workOrderId: string
  membershipId: string
}
export interface CalendarResult {
  items: Appointment[]
  total: number
  truncated: boolean
}
export function canManageAppointments(workspace: Workspace) {
  return workspace.roles.includes('company_admin') || workspace.roles.includes('dispatcher')
}
export function canViewAppointments(workspace: Workspace) {
  return canManageAppointments(workspace) || workspace.roles.includes('technician')
}
export function schedulingReady(order: WorkOrderSummary) {
  return Boolean(
    order.assigned_technician &&
    (order.status === 'assigned' || order.status === 'in_progress') &&
    (order.service_request_status === 'accepted' || order.service_request_status === 'in_progress'),
  )
}
export function calendarPath(companyId: string) {
  return `/app/workspaces/${encodeURIComponent(companyId)}/calendar`
}
export function appointmentPath(companyId: string, id: string) {
  return `${calendarPath(companyId)}/${encodeURIComponent(id)}`
}
export function newAppointmentPath(companyId: string, orderId = '', date = '') {
  const params = new URLSearchParams()
  if (orderId) params.set('order', orderId)
  if (date) params.set('date', date)
  const query = params.toString()
  return `${calendarPath(companyId)}/new${query ? '?' + query : ''}`
}
export function orderCalendarPath(companyId: string, orderId: string) {
  return `${calendarPath(companyId)}?order=${encodeURIComponent(orderId)}`
}
