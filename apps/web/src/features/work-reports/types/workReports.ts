import type { Workspace } from '@/features/companies/types/companies'
import type { WorkOrderStatus, WorkOrderSummary } from '@/features/work-orders/types/workOrders'
export const reportStatuses = [
  'draft',
  'submitted',
  'changes_requested',
  'approved',
  'voided',
] as const
export type ReportStatus = (typeof reportStatuses)[number]
export type ReportOutcome = 'progress' | 'completed'
export type TimeKind = 'labor' | 'travel'
export type ReportTransition = 'submit' | 'request_changes' | 'approve' | 'void'
export type ReportAction = 'update' | ReportTransition
export type ReportEventAction = 'create' | ReportAction
export interface ReportTimeEntry {
  date: string
  kind: TimeKind
  minutes: number
  description: string | null
}
export interface ReportMaterial {
  description: string
  quantity: string
  unit: string
}
export interface ReportInput {
  outcome: ReportOutcome
  summary: string
  notes: string | null
  time_entries: ReportTimeEntry[]
  materials: ReportMaterial[]
}
export interface ReportSnapshot extends ReportInput {
  version: number
  status: ReportStatus
  total_minutes: number
  submitted_at: string | null
  reviewed_at: string | null
  review_reason: string | null
}
export interface ReportEvent {
  action: ReportEventAction
  previous: ReportSnapshot | null
  current: ReportSnapshot
  reason: string | null
  actor_name: string | null
  created_at: string | null
}
export interface WorkReport extends ReportSnapshot {
  id: string
  work_order_id: string
  work_order_title: string
  work_order_status: WorkOrderStatus
  service_request_id: string
  membership_id: string
  technician_name: string
  reviewer_name: string | null
  created_at: string | null
  updated_at: string | null
  available_actions: ReportAction[]
  history?: ReportEvent[]
}
export interface ReportFilters {
  search: string
  status: ReportStatus | ''
  scope: 'all' | 'mine'
  workOrderId: string
}
export function canReviewReports(workspace: Workspace) {
  return workspace.roles.includes('company_admin') || workspace.roles.includes('dispatcher')
}
export function canWriteReports(workspace: Workspace) {
  return workspace.roles.includes('technician')
}
export function canViewReports(workspace: Workspace) {
  return canReviewReports(workspace) || canWriteReports(workspace)
}
export function canReportOrder(workspace: Workspace, order: WorkOrderSummary) {
  return (
    canWriteReports(workspace) &&
    order.assigned_technician?.id === workspace.membership_id &&
    order.status === 'in_progress' &&
    (order.service_request_status === 'accepted' || order.service_request_status === 'in_progress')
  )
}
export function reportOpen(status: ReportStatus) {
  return status === 'draft' || status === 'submitted' || status === 'changes_requested'
}
export function reportsPath(companyId: string) {
  return `/app/workspaces/${encodeURIComponent(companyId)}/work-reports`
}
export function reportPath(companyId: string, id: string) {
  return `${reportsPath(companyId)}/${encodeURIComponent(id)}`
}
export function orderReportsPath(companyId: string, orderId: string) {
  return `${reportsPath(companyId)}?order=${encodeURIComponent(orderId)}`
}
export function newReportPath(companyId: string, orderId = '') {
  return `${reportsPath(companyId)}/new${orderId ? '?order=' + encodeURIComponent(orderId) : ''}`
}
export function requiresReviewReason(action: ReportTransition) {
  return action === 'request_changes' || action === 'void'
}
