import { sandbox } from '@/features/demo/visit'
import {
  CalendarDays,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  Mail,
  Pause,
  UserRound,
  UsersRound,
  Wrench,
} from 'lucide-react'
import { Link } from 'react-router'

import { useDashboardCopy } from '../hooks/useDashboardCopy'
import type { CompanyDashboard, PersonalDashboard } from '../types/dashboard'
import { AppointmentQueue, ReportQueue, RequestQueue, WorkOrderQueue } from './DashboardQueues'
import { DashboardTimestamp, MetricGrid } from './DashboardUi'

export function CompanyDashboardContent({
  companyId,
  data,
  administrator,
}: {
  companyId: string
  data: CompanyDashboard
  administrator: boolean
}) {
  const copy = useDashboardCopy()
  const metrics = data.metrics
  const queue = data.queues
  const reviewCount = metrics.requests_new + metrics.requests_under_review
  return (
    <>
      <MetricGrid
        title={copy.actionRequired}
        metrics={[
          {
            label: copy.intake,
            value: reviewCount,
            icon: ClipboardList,
            tone: reviewCount ? 'warning' : 'neutral',
          },
          {
            label: copy.unassigned,
            value: metrics.work_orders_unassigned,
            icon: ClipboardCheck,
            tone: metrics.work_orders_unassigned ? 'warning' : 'neutral',
          },
          {
            label: copy.submittedReports,
            value: metrics.reports_submitted,
            icon: FileText,
            tone: metrics.reports_submitted ? 'warning' : 'neutral',
          },
          {
            label: copy.readyToClose,
            value: metrics.requests_resolved,
            icon: CircleCheck,
            tone: metrics.requests_resolved ? 'accent' : 'neutral',
          },
        ]}
      />
      <div className="dashboard-queue-grid">
        <RequestQueue
          companyId={companyId}
          title={copy.requestQueue}
          hint={copy.reviewHint}
          items={queue.requests_to_review}
          count={reviewCount}
        />
        <AppointmentQueue
          companyId={companyId}
          items={queue.upcoming_appointments}
          count={metrics.appointments_next_7_days}
          showTechnician
        />
        <WorkOrderQueue
          companyId={companyId}
          title={copy.assignmentQueue}
          items={queue.unassigned_work_orders}
          count={metrics.work_orders_unassigned}
        />
        <ReportQueue
          companyId={companyId}
          title={copy.reviewQueue}
          items={queue.submitted_reports}
          count={metrics.reports_submitted}
        />
        <RequestQueue
          companyId={companyId}
          title={copy.closureQueue}
          hint={copy.closeHint}
          items={queue.requests_to_close}
          count={metrics.requests_resolved}
        />
      </div>
      <MetricGrid
        title={copy.operations}
        compact
        metrics={[
          {
            label: copy.activeRequests,
            value: metrics.requests_open,
            icon: ClipboardList,
            tone: 'accent',
          },
          {
            label: copy.activeOrders,
            value: metrics.work_orders_active,
            icon: ClipboardCheck,
            tone: 'accent',
          },
          {
            label: copy.onHoldOrders,
            value: metrics.work_orders_on_hold,
            icon: Pause,
            tone: metrics.work_orders_on_hold ? 'warning' : 'neutral',
          },
          {
            label: copy.completedOrders,
            value: metrics.work_orders_completed,
            icon: CircleCheck,
            tone: 'success',
          },
          { label: copy.activeCustomers, value: metrics.customers_active, icon: UserRound },
          {
            label: copy.assignableTechnicians,
            value: metrics.technicians_assignable,
            icon: Wrench,
          },
          {
            label: copy.appointmentCount,
            value: metrics.appointments_next_7_days,
            icon: CalendarDays,
          },
          {
            label: copy.changesRequested,
            value: metrics.reports_changes_requested,
            icon: FileText,
            tone: metrics.reports_changes_requested ? 'warning' : 'neutral',
          },
        ]}
      />
      {!sandbox && administrator && data.team && (
        <div className="dashboard-team">
          <MetricGrid
            title={copy.teamTitle}
            compact
            metrics={[
              {
                label: copy.activeMembers,
                value: data.team.active_memberships,
                icon: UsersRound,
                tone: 'success',
              },
              {
                label: copy.inactiveMembers,
                value: data.team.inactive_memberships,
                icon: UserRound,
              },
              {
                label: copy.pendingInvitations,
                value: data.team.pending_invitations,
                icon: Mail,
                tone: data.team.pending_invitations ? 'warning' : 'neutral',
              },
            ]}
          />
          <div className="management-actions">
            <Link
              className="auth-button auth-button--secondary"
              to={`/app/workspaces/${encodeURIComponent(companyId)}/members`}
            >
              <UsersRound size={17} aria-hidden="true" />
              {copy.viewTeam}
            </Link>
            <Link
              className="auth-button auth-button--secondary"
              to={`/app/workspaces/${encodeURIComponent(companyId)}/invitations`}
            >
              <Mail size={17} aria-hidden="true" />
              {copy.viewInvitations}
            </Link>
          </div>
        </div>
      )}
      <DashboardTimestamp generatedAt={data.generated_at} />
    </>
  )
}

export function PersonalDashboardContent({
  companyId,
  data,
}: {
  companyId: string
  data: PersonalDashboard
}) {
  const copy = useDashboardCopy()
  const metrics = data.metrics
  const queue = data.queues
  return (
    <>
      <MetricGrid
        title={copy.actionRequired}
        metrics={[
          {
            label: copy.assignedOrders,
            value: metrics.work_orders_assigned,
            icon: ClipboardCheck,
            tone: 'accent',
          },
          {
            label: copy.inProgressOrders,
            value: metrics.work_orders_in_progress,
            icon: Clock,
            tone: 'accent',
          },
          {
            label: copy.appointmentCount,
            value: metrics.appointments_next_7_days,
            icon: CalendarDays,
          },
          {
            label: copy.changesRequested,
            value: metrics.reports_changes_requested,
            icon: FileText,
            tone: metrics.reports_changes_requested ? 'warning' : 'neutral',
          },
        ]}
      />
      <div className="dashboard-queue-grid">
        <WorkOrderQueue
          companyId={companyId}
          title={copy.personalOrderQueue}
          items={queue.active_work_orders}
          count={
            metrics.work_orders_assigned +
            metrics.work_orders_in_progress +
            metrics.work_orders_on_hold
          }
        />
        <AppointmentQueue
          companyId={companyId}
          items={queue.upcoming_appointments}
          count={metrics.appointments_next_7_days}
          showTechnician={false}
        />
        <ReportQueue
          companyId={companyId}
          title={copy.personalReportQueue}
          items={queue.reports_to_edit}
          count={metrics.reports_draft + metrics.reports_changes_requested}
        />
      </div>
      <MetricGrid
        title={copy.operations}
        compact
        metrics={[
          {
            label: copy.onHoldOrders,
            value: metrics.work_orders_on_hold,
            icon: Pause,
            tone: metrics.work_orders_on_hold ? 'warning' : 'neutral',
          },
          {
            label: copy.completedOrders,
            value: metrics.work_orders_completed,
            icon: CircleCheck,
            tone: 'success',
          },
          { label: copy.draftReports, value: metrics.reports_draft, icon: FileText },
          {
            label: copy.submittedReports,
            value: metrics.reports_submitted,
            icon: FileText,
            tone: 'accent',
          },
          {
            label: copy.approvedReports,
            value: metrics.reports_approved,
            icon: CircleCheck,
            tone: 'success',
          },
        ]}
      />
      <DashboardTimestamp generatedAt={data.generated_at} />
    </>
  )
}
