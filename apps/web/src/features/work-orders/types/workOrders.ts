import type { Workspace } from '@/features/companies/types/companies'
import type {
  ContactSnapshot,
  RequestStatus,
} from '@/features/service-requests/types/serviceRequests'

export const workOrderStatuses = [
  'unassigned',
  'assigned',
  'in_progress',
  'on_hold',
  'completed',
  'cancelled',
] as const
export type WorkOrderStatus = (typeof workOrderStatuses)[number]
export type WorkOrderAction = 'start' | 'hold' | 'resume' | 'cancel'
export type WorkOrderEventAction = 'create' | 'assign' | 'reassign' | WorkOrderAction | 'complete'

export interface Technician {
  id: string
  name: string
}

export interface WorkOrderInput {
  title: string
  description: string
}

export interface WorkOrderCreateInput extends WorkOrderInput {
  service_request_id: string
}

export interface AssignmentInput {
  membership_id: string
  reason: string | null
}

export interface WorkOrderTransitionInput {
  reason: string | null
  expected_resume_date?: string | null
}

export interface WorkOrderSummary extends ContactSnapshot, WorkOrderInput {
  id: string
  reference: string
  service_request_id: string
  service_request_status: RequestStatus
  status: WorkOrderStatus
  held_from_status: WorkOrderStatus | null
  assigned_technician: Technician | null
  created_at: string | null
  updated_at: string | null
  editable: boolean
  can_assign: boolean
  available_actions: WorkOrderAction[]
}

export interface WorkOrderEvent {
  action: WorkOrderEventAction
  from_status: WorkOrderStatus | null
  to_status: WorkOrderStatus
  reason: string | null
  actor_id: string | null
  previous_membership_id: string | null
  assigned_membership_id: string | null
  expected_resume_date: string | null
  created_at: string | null
}

export interface WorkOrderDetails extends WorkOrderSummary {
  history: WorkOrderEvent[]
}

export interface WorkOrderFilters {
  search: string
  status: WorkOrderStatus | ''
  scope: 'all' | 'mine'
  requestId: string
}

export function canManageWorkOrders(workspace: Workspace): boolean {
  return workspace.roles.includes('company_admin') || workspace.roles.includes('dispatcher')
}

export function canViewWorkOrders(workspace: Workspace): boolean {
  return canManageWorkOrders(workspace) || workspace.roles.includes('technician')
}

export function eligibleParent(status: RequestStatus): boolean {
  return status === 'accepted' || status === 'in_progress'
}

export function workOrdersPath(companyId: string): string {
  return `/app/workspaces/${encodeURIComponent(companyId)}/work-orders`
}

export function workOrderPath(companyId: string, id: string): string {
  return `${workOrdersPath(companyId)}/${encodeURIComponent(id)}`
}

export function requestWorkOrdersPath(companyId: string, requestId: string): string {
  return `${workOrdersPath(companyId)}?request=${encodeURIComponent(requestId)}`
}

export function newWorkOrderPath(companyId: string, requestId?: string): string {
  const path = `${workOrdersPath(companyId)}/new`
  return requestId ? `${path}?request=${encodeURIComponent(requestId)}` : path
}

export function requiresReason(action: WorkOrderAction): boolean {
  return action === 'hold' || action === 'cancel'
}
