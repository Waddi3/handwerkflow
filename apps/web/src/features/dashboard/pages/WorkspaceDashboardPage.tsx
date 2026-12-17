import { CalendarDays, ClipboardCheck, ClipboardList, FileText, RefreshCw } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useOutletContext } from 'react-router'

import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, RemotePanel, RoleBadges } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { newAppointmentPath } from '@/features/scheduling/types/appointments'
import { requestsPath } from '@/features/service-requests/types/serviceRequests'
import { canManageWorkOrders, newWorkOrderPath } from '@/features/work-orders/types/workOrders'
import { canWriteReports, newReportPath } from '@/features/work-reports/types/workReports'

import { dashboardApi } from '../api/dashboardApi'
import {
  CompanyDashboardContent,
  PersonalDashboardContent,
} from '../components/WorkspaceDashboardContent'
import { useDashboardCopy } from '../hooks/useDashboardCopy'
import type { DashboardScope } from '../types/dashboard'

export default function WorkspaceDashboardPage() {
  const workspace = useOutletContext<Workspace>()
  const copy = useDashboardCopy()
  const manager = canManageWorkOrders(workspace)
  const technician = canWriteReports(workspace)
  if (!manager && !technician) {
    return (
      <>
        <PageHeader title={workspace.company.name} />
        <RoleBadges roles={workspace.roles} />
        <AuthAlert tone="info">{copy.unavailable}</AuthAlert>
      </>
    )
  }
  return (
    <WorkspaceDashboard
      key={JSON.stringify([workspace.company.id, workspace.membership_id, manager, technician])}
      workspace={workspace}
      manager={manager}
      technician={technician}
    />
  )
}

function WorkspaceDashboard({
  workspace,
  manager,
  technician,
}: {
  workspace: Workspace
  manager: boolean
  technician: boolean
}) {
  const copy = useDashboardCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const [scope, setScope] = useState<DashboardScope>(manager ? 'company' : 'mine')
  const load = useCallback(
    (signal: AbortSignal) => dashboardApi.workspace(companyId, scope, signal),
    [companyId, scope],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, workspace.membership_id, scope]),
    load,
  )
  return (
    <>
      <PageHeader
        title={scope === 'company' ? copy.companyTitle : copy.personalTitle}
        description={workspace.company.name}
        actions={
          <AuthButton
            type="button"
            variant="secondary"
            disabled={resource.status === 'loading'}
            onClick={reload}
          >
            <RefreshCw size={17} aria-hidden="true" />
            {copy.refresh}
          </AuthButton>
        }
      />
      <div className="dashboard-toolbar">
        <RoleBadges roles={workspace.roles} />
        {manager && technician && (
          <div className="dashboard-scope" role="group" aria-label={copy.scopeLabel}>
            <button
              type="button"
              aria-pressed={scope === 'company'}
              onClick={() => setScope('company')}
            >
              {copy.companyScope}
            </button>
            <button type="button" aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}>
              {copy.personalScope}
            </button>
          </div>
        )}
      </div>
      <div
        className="management-actions dashboard-actions"
        aria-label={copy.quickActions}
        role="group"
      >
        {scope === 'company' ? (
          <>
            <Link
              className="auth-button auth-button--primary"
              to={requestsPath(companyId) + '/new'}
            >
              <ClipboardList size={18} aria-hidden="true" />
              {copy.createRequest}
            </Link>
            <Link className="auth-button auth-button--secondary" to={newWorkOrderPath(companyId)}>
              <ClipboardCheck size={18} aria-hidden="true" />
              {copy.createOrder}
            </Link>
            <Link className="auth-button auth-button--secondary" to={newAppointmentPath(companyId)}>
              <CalendarDays size={18} aria-hidden="true" />
              {copy.scheduleAppointment}
            </Link>
          </>
        ) : (
          <Link className="auth-button auth-button--primary" to={newReportPath(companyId)}>
            <FileText size={18} aria-hidden="true" />
            {copy.createReport}
          </Link>
        )}
      </div>
      <RemotePanel resource={resource} retry={reload}>
        {(data) =>
          data.scope !== scope ? (
            <AuthAlert>{copy.scopeMismatch}</AuthAlert>
          ) : data.scope === 'company' ? (
            <CompanyDashboardContent
              companyId={companyId}
              data={data}
              administrator={workspace.roles.includes('company_admin')}
            />
          ) : (
            <PersonalDashboardContent companyId={companyId} data={data} />
          )
        }
      </RemotePanel>
    </>
  )
}
