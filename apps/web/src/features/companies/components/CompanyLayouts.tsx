import { sandbox } from '@/features/demo/visit'
import {
  Building2,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  Mail,
  UserRound,
  UsersRound,
  Wrench,
  CalendarDays,
  FileText,
  Settings,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Navigate, Outlet, useParams } from 'react-router'

import { useAuth } from '@/features/auth/hooks/useAuth'
import { useSettingsCopy } from '@/features/settings/hooks/useSettingsCopy'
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

import { companyApi } from '../api/companyApi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'
import type { Workspace } from '../types/companies'
import { RemotePanel } from './CompanyUi'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { NotificationProvider } from '@/features/notifications/context/NotificationProvider'
import { ManagementShell } from './ManagementShell'

export function PlatformLayout() {
  const copy = useCompanyCopy()
  const { session } = useAuth()
  if (session.status !== 'authenticated' || !session.user.is_super_admin)
    return <Navigate to="/app" replace />
  return (
    <ManagementShell
      context={copy.platform}
      nav={[
        { to: '/platform/dashboard', label: copy.overview, icon: LayoutDashboard, end: true },
        { to: '/platform/companies', label: copy.companies, icon: Building2 },
      ]}
    >
      <Outlet />
    </ManagementShell>
  )
}

export function WorkspaceLayout() {
  const copy = useCompanyCopy()
  const { session } = useAuth()
  const { companyId = '' } = useParams()
  const load = useCallback(
    (signal: AbortSignal) => companyApi.getWorkspace(companyId, signal),
    [companyId],
  )
  const { resource, reload } = useRemoteResource(`${session.user?.id ?? ''}:${companyId}`, load)

  if (resource.status !== 'ready') {
    return (
      <ManagementShell context={copy.workspaces} nav={[]}>
        <RemotePanel<Workspace> resource={resource} retry={reload}>
          {() => null}
        </RemotePanel>
      </ManagementShell>
    )
  }
  return (
    <AuthorizedWorkspaceLayout key={`${session.user?.id}:${companyId}`} workspace={resource.data} />
  )
}

function AuthorizedWorkspaceLayout({ workspace: initialWorkspace }: { workspace: Workspace }) {
  const { session } = useAuth()
  const settingsCopy = useSettingsCopy()
  const [companyName, setCompanyName] = useState(initialWorkspace.company.name)
  const workspace = useMemo(
    () => ({
      ...initialWorkspace,
      company: { ...initialWorkspace.company, name: companyName },
      onCompanyNameChanged: setCompanyName,
    }),
    [initialWorkspace, companyName],
  )
  const reportCopy = useReportCopy()
  const schedulingCopy = useSchedulingCopy()
  const technicianCopy = useTechnicianCopy()
  const workOrderCopy = useWorkOrderCopy()
  const requestCopy = useRequestCopy()
  const customerCopy = useCustomerCopy()
  const copy = useCompanyCopy()
  const base = `/app/workspaces/${encodeURIComponent(workspace.company.id)}`
  const nav = [
    { to: base, label: copy.overview, icon: LayoutDashboard, end: true },
    ...(canViewWorkOrders(workspace)
      ? [
          {
            to: workOrdersPath(workspace.company.id),
            label: canManageWorkOrders(workspace)
              ? workOrderCopy.workOrders
              : workOrderCopy.myOrders,
            icon: ClipboardCheck,
          },
        ]
      : []),
    ...(canViewWorkOrders(workspace)
      ? [
          {
            to: calendarPath(workspace.company.id),
            label: canManageWorkOrders(workspace)
              ? schedulingCopy.calendar
              : schedulingCopy.myCalendar,
            icon: CalendarDays,
          },
        ]
      : []),
    ...(canViewWorkOrders(workspace)
      ? [
          {
            to: reportsPath(workspace.company.id),
            label: canManageWorkOrders(workspace) ? reportCopy.reports : reportCopy.myReports,
            icon: FileText,
          },
        ]
      : []),
    ...(canViewTechnicians(workspace)
      ? [
          {
            to: techniciansPath(workspace.company.id),
            label: technicianCopy.technicians,
            icon: Wrench,
          },
        ]
      : []),
    ...(!canViewTechnicians(workspace) && canViewOwnProfile(workspace)
      ? [
          {
            to: techniciansPath(workspace.company.id) + '/me',
            label: technicianCopy.myProfile,
            icon: Wrench,
          },
        ]
      : []),
    ...(canManageRequests(workspace)
      ? [
          {
            to: requestsPath(workspace.company.id),
            label: requestCopy.requests,
            icon: ClipboardList,
          },
        ]
      : []),
    ...(canManageCustomers(workspace)
      ? [
          {
            to: customersPath(workspace.company.id),
            label: customerCopy.customers,
            icon: UserRound,
          },
        ]
      : []),
    ...(!sandbox && workspace.roles.includes('company_admin')
      ? [
          { to: `${base}/members`, label: copy.team, icon: UsersRound },
          { to: `${base}/invitations`, label: copy.invitations, icon: Mail, end: true },
          { to: `${base}/settings`, label: settingsCopy.companyTitle, icon: Settings },
        ]
      : []),
  ]
  if (!canViewWorkOrders(workspace)) {
    return (
      <ManagementShell context={workspace.company.name} nav={nav}>
        <Outlet context={workspace} />
      </ManagementShell>
    )
  }
  return (
    <NotificationProvider
      key={JSON.stringify([session.user?.id, workspace.company.id, workspace.membership_id])}
      companyId={workspace.company.id}
    >
      <ManagementShell
        context={workspace.company.name}
        nav={nav}
        headerAction={<NotificationBell companyId={workspace.company.id} />}
      >
        <Outlet context={workspace} />
      </ManagementShell>
    </NotificationProvider>
  )
}
