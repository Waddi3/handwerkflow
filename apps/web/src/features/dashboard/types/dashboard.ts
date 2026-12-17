import type { CompanyStatus } from '@/features/companies/types/companies'
import type { RequestStatus } from '@/features/service-requests/types/serviceRequests'
import type { WorkOrderStatus } from '@/features/work-orders/types/workOrders'
import type { ReportStatus } from '@/features/work-reports/types/workReports'

export type DashboardScope = 'company' | 'mine'

export interface DashboardCompanyItem {
  id: string
  name: string
  status: CompanyStatus
}

export interface PlatformDashboard {
  generated_at: string
  companies: {
    total: number
    active: number
    suspended: number
    active_without_verified_admin: number
  }
  recent_companies: DashboardCompanyItem[]
}

export interface DashboardRequest {
  id: string
  subject: string
  status: RequestStatus
  created_at: string | null
}

export interface DashboardWorkOrder {
  id: string
  title: string
  status: WorkOrderStatus
  created_at: string | null
}

export interface DashboardReport {
  id: string
  work_order_id: string | null
  work_order_title: string | null
  technician_name: string
  status: ReportStatus
  updated_at: string | null
}

export interface DashboardAppointment {
  id: string
  work_order_id: string | null
  work_order_title: string | null
  technician_name: string
  starts_at: string
  ends_at: string
  timezone: string
}

interface DashboardSnapshot {
  generated_at: string
  appointment_window_ends_at: string
}

export interface CompanyDashboard extends DashboardSnapshot {
  scope: 'company'
  metrics: {
    customers_active: number
    requests_new: number
    requests_under_review: number
    requests_open: number
    requests_resolved: number
    work_orders_unassigned: number
    work_orders_active: number
    work_orders_on_hold: number
    work_orders_completed: number
    appointments_next_7_days: number
    reports_submitted: number
    reports_changes_requested: number
    technicians_assignable: number
  }
  queues: {
    requests_to_review: DashboardRequest[]
    requests_to_close: DashboardRequest[]
    unassigned_work_orders: DashboardWorkOrder[]
    submitted_reports: DashboardReport[]
    upcoming_appointments: DashboardAppointment[]
  }
  team?: {
    active_memberships: number
    inactive_memberships: number
    pending_invitations: number
  }
}

export interface PersonalDashboard extends DashboardSnapshot {
  scope: 'mine'
  metrics: {
    work_orders_assigned: number
    work_orders_in_progress: number
    work_orders_on_hold: number
    work_orders_completed: number
    appointments_next_7_days: number
    reports_draft: number
    reports_changes_requested: number
    reports_submitted: number
    reports_approved: number
  }
  queues: {
    active_work_orders: DashboardWorkOrder[]
    reports_to_edit: DashboardReport[]
    upcoming_appointments: DashboardAppointment[]
  }
}

export type WorkspaceDashboard = CompanyDashboard | PersonalDashboard
