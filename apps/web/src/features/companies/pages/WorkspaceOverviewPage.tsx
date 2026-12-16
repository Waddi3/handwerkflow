import {
  Building2,
  ClipboardCheck,
  ClipboardList,
  UserRound,
  UsersRound,
  Wrench,
  CalendarDays,
  FileText,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router'

import { useCustomerCopy } from '@/features/customers/hooks/useCustomerCopy'
import { canManageCustomers, customersPath } from '@/features/customers/types/customers'
import { useRequestCopy } from '@/features/service-requests/hooks/useRequestCopy'
import { canManageRequests, requestsPath } from '@/features/service-requests/types/serviceRequests'
import { useWorkOrderCopy } from '@/features/work-orders/hooks/useWorkOrderCopy'
import {
  canManageWorkOrders,
  canViewWorkOrders,
  workOrdersPath,
} from '@/features/work-orders/types/workOrders'

import { useTechnicianCopy } from '@/features/technicians/hooks/useTechnicianCopy'
import {
  canViewTechnicians,
  canViewOwnProfile,
  techniciansPath,
} from '@/features/technicians/types/technicians'

import { useSchedulingCopy } from '@/features/scheduling/hooks/useSchedulingCopy'
import { calendarPath } from '@/features/scheduling/types/appointments'

import { useReportCopy } from '@/features/work-reports/hooks/useReportCopy'
import { reportsPath } from '@/features/work-reports/types/workReports'

import { PageHeader, RoleBadges } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import type { Workspace } from '../types/companies'

export default function WorkspaceOverviewPage() {
  const reportCopy = useReportCopy()
  const schedulingCopy = useSchedulingCopy()
  const technicianCopy = useTechnicianCopy()
  const workOrderCopy = useWorkOrderCopy()
  const requestCopy = useRequestCopy()
  const customerCopy = useCustomerCopy()
  const copy = useCompanyCopy()
  const workspace = useOutletContext<Workspace>()
  return (
    <>
      <PageHeader title={workspace.company.name} description={copy.workspaceOverviewDescription} />
      <section className="management-surface workspace-summary">
        <span className="management-company-icon">
          <Building2 size={28} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div>
          <h2>{workspace.company.name}</h2>
          <RoleBadges roles={workspace.roles} />
        </div>
        {canViewWorkOrders(workspace) && (
          <Link
            className="auth-button auth-button--primary"
            to={workOrdersPath(workspace.company.id)}
          >
            <ClipboardCheck aria-hidden="true" size={18} />
            {canManageWorkOrders(workspace) ? workOrderCopy.workOrders : workOrderCopy.myOrders}
          </Link>
        )}
        {canViewWorkOrders(workspace) && (
          <Link
            className="auth-button auth-button--secondary"
            to={calendarPath(workspace.company.id)}
          >
            <CalendarDays aria-hidden="true" size={18} />
            {canManageWorkOrders(workspace) ? schedulingCopy.calendar : schedulingCopy.myCalendar}
          </Link>
        )}
        {canViewWorkOrders(workspace) && (
          <Link
            className="auth-button auth-button--secondary"
            to={reportsPath(workspace.company.id)}
          >
            <FileText aria-hidden="true" size={18} />
            {canManageWorkOrders(workspace) ? reportCopy.reports : reportCopy.myReports}
          </Link>
        )}
        {canViewTechnicians(workspace) && (
          <Link
            className="auth-button auth-button--secondary"
            to={techniciansPath(workspace.company.id)}
          >
            <Wrench aria-hidden="true" size={18} />
            {technicianCopy.technicians}
          </Link>
        )}
        {canViewOwnProfile(workspace) && (
          <Link
            className="auth-button auth-button--secondary"
            to={techniciansPath(workspace.company.id) + '/me'}
          >
            <Wrench aria-hidden="true" size={18} />
            {technicianCopy.myProfile}
          </Link>
        )}
        {canManageRequests(workspace) && (
          <Link
            className="auth-button auth-button--secondary"
            to={requestsPath(workspace.company.id)}
          >
            <ClipboardList aria-hidden="true" size={18} />
            {requestCopy.requests}
          </Link>
        )}
        {canManageCustomers(workspace) && (
          <Link
            className="auth-button auth-button--secondary"
            to={customersPath(workspace.company.id)}
          >
            <UserRound aria-hidden="true" size={18} />
            {customerCopy.customers}
          </Link>
        )}
        {workspace.roles.includes('company_admin') && (
          <Link
            className="auth-button auth-button--secondary"
            to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}/members`}
          >
            <UsersRound aria-hidden="true" size={18} />
            {copy.team}
          </Link>
        )}
      </section>
    </>
  )
}
